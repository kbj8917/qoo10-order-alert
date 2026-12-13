#!/usr/bin/env python3
"""무신사·올리브영 → 큐텐(재팬) 재고·가격 자동연동 공통 코어.

외부 라이브러리 없이 파이썬 3.8+ 표준 라이브러리만 씁니다.
같은 파일이 `desktop_oy_sync/sync_core.py` 에 그대로 복사되어 쓰입니다
(두 파일이 다르면 `tests/test_sync_core_copy.py` 가 실패합니다).

역할
- 구글 시트 `마진 리스팅` 읽기/쓰기 (Apps Script 웹훅 경유)
- Qoo10 QAPI 조회(GetItemDetailInfo) / 가격·재고 수정(SetGoodsPriceQty)
- 시트 N열 수식과 같은 마진 계산, 최소 마진을 넘기는 ~98엔 목표가 산출
- 페이지 갈이(상품 불일치)·매입가 급등 같은 안전장치
- 텔레그램 요약 발송

안전 원칙 (항상 지킨다)
1. 시트 상품명과 큐텐 실제 상품명 유사도가 기준(기본 0.35) 미만이면 절대 수정하지 않는다.
2. 매입가가 직전의 2배 이상이거나 0원/파싱 실패면 수정을 보류하고 경고로 남긴다.
3. 가격은 인상만 한다. 인하는 하지 않는다(ALLOW_PRICE_DOWN=1 로만 허용).
4. 상품명·이미지·옵션·상세설명은 건드리지 않는다. 가격과 재고(수량)만 보낸다.
"""
from __future__ import annotations

import argparse
import difflib
import html
import json
import math
import os
import random
import re
import socket
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

USER_AGENT = "qoo10-stock-sync/1.0 (+https://github.com/kbj8917/qoo10-order-alert)"

# ---------------------------------------------------------------- 설정

DEFAULTS = {
    "MIN_MARGIN_KRW": "4000",        # 시트 N열(환급 전 마진) 최소 허용액
    "PRICE_STEP_JPY": "100",         # 목표가 올림 단위 (…98엔으로 끝나게 -2)
    "PRICE_END_OFFSET": "2",
    "NAME_SIM_MIN": "0.35",          # 페이지 갈이 판정 임계값
    "BUY_JUMP_RATIO": "2.0",         # 매입가 2배 이상 급등 → 보류
    "BUY_DROP_RATIO": "0.5",         # 절반 이하 급락 → 오파싱 의심, 보류
    "ALLOW_PRICE_DOWN": "0",
    "FETCH_DELAY": "3.0",            # 매입처 조회 간격(초) — 차단 방지
    "FETCH_JITTER": "1.0",
    "FETCH_TIMEOUT": "20",
    "FETCH_RETRY": "2",
    "QAPI_TIMEOUT": "30",
    "MAX_ITEMS": "0",                # 0 = 제한 없음
    "MAX_QAPI_CALLS": "1200",        # 실행 1회 Qoo10 호출 상한(일일 한도 보호)
    "DRY_RUN": "0",
    "REQUEST_PAUSE_MS": "250",       # Qoo10 연속 호출 간격
}


def env(name, default=""):
    v = os.environ.get(name)
    if v is None or str(v).strip() == "":
        return DEFAULTS.get(name, default)
    return str(v).strip()


def env_num(name, cast=float):
    try:
        return cast(env(name))
    except (TypeError, ValueError):
        return cast(DEFAULTS[name])


def env_flag(name):
    return str(env(name)).lower() in ("1", "true", "yes", "y", "on")


def load_dotenv(path=".env"):
    """같은 폴더의 .env 를 읽어 환경변수로 (PC 실행용)."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def load_actions_secrets():
    """GitHub Actions: `S` 환경변수(JSON)에 담긴 Secrets 를 환경변수로 푼다.

    워크플로가 `S: ${{ toJSON(secrets) }}` 로 넘기므로 새 시크릿을 등록하지 않아도
    기존 QOO10_*/SHEET_WEBHOOK_URL/TELEGRAM_* 값을 그대로 쓴다.
    """
    raw = os.environ.get("S")
    if not raw:
        return
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return
    for k, v in data.items():
        if isinstance(v, str):
            os.environ.setdefault(k, v)


def log(msg):
    print(msg, flush=True)


def warn(msg):
    print(f"⚠️ {msg}", flush=True)


# ---------------------------------------------------------------- 숫자·이름 유틸

def to_num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return float(v)
    s = str(v)
    s = s.replace(",", "").replace("원", "").replace("엔", "").replace("¥", "").replace("￥", "")
    s = s.replace("%", "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def to_int(v):
    n = to_num(v)
    return int(round(n)) if n is not None else None


_TOKEN_SPLIT = re.compile(r"[^0-9a-z가-힣ぁ-んァ-ヶ一-龥]+")


def norm_name(s):
    """상품명 정규화 — 전각/반각 통일, 소문자, 구두점 제거."""
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    return _TOKEN_SPLIT.sub(" ", s).strip()


def _tokens(s):
    """공백 토큰 + CJK 2-gram (일본어/한국어는 띄어쓰기가 없어 글자 단위 비교가 필요)."""
    out = set()
    for w in s.split():
        if len(w) >= 2:
            out.add(w)
        if len(w) >= 2:
            for i in range(len(w) - 1):
                out.add(w[i:i + 2])
    return out


def name_similarity(a, b):
    """0~1. difflib 비율과 토큰 Jaccard 중 큰 값 (2026-12-13 페이지 갈이 판정과 같은 방식)."""
    na, nb = norm_name(a), norm_name(b)
    if not na or not nb:
        return 1.0 if na == nb else 0.0
    if na == nb:
        return 1.0
    ratio = difflib.SequenceMatcher(None, na, nb).ratio()
    ta, tb = _tokens(na), _tokens(nb)
    jac = (len(ta & tb) / len(ta | tb)) if (ta and tb) else 0.0
    return max(ratio, jac)


# ---------------------------------------------------------------- 마진 / 목표가

def margin_before_refund(m_jpy, e_jpy, c_fee, d_fee, rate_x100, buy_krw, ship_krw):
    """시트 `마진 리스팅` N열과 같은 식.

    N = ((M + E) * (1 - C - D) * (B / 100)) - J - K
    M 판매가(엔) / E 고객 결제 배송비(엔) / C 기본 수수료 / D 행사 추가 수수료
    B 현재 환율(원/엔 × 100) / J 물건 매입가(원) / K 예상 해외배송비(원)
    """
    m = to_num(m_jpy) or 0.0
    e = to_num(e_jpy) or 0.0
    c = to_num(c_fee) or 0.0
    d = to_num(d_fee) or 0.0
    rate = (to_num(rate_x100) or 0.0) / 100.0
    buy = to_num(buy_krw) or 0.0
    ship = to_num(ship_krw) or 0.0
    return (m + e) * (1.0 - c - d) * rate - buy - ship


def target_sale_price(buy_krw, ship_krw, e_jpy, c_fee, d_fee, rate_x100,
                      min_margin_krw, step=100, end_offset=2):
    """최소 마진을 확보하는 판매가(엔)를 step 단위로 올림한 뒤 end_offset 만큼 뺀 값.

    예) 필요가 3,530.9엔 → 3,600 - 2 = 3,598엔 (2026-12-13 큐텐 인상 작업과 같은 관행값)
    """
    c = to_num(c_fee) or 0.0
    d = to_num(d_fee) or 0.0
    rate = (to_num(rate_x100) or 0.0) / 100.0
    buy = to_num(buy_krw) or 0.0
    ship = to_num(ship_krw) or 0.0
    e = to_num(e_jpy) or 0.0
    denom = (1.0 - c - d) * rate
    if denom <= 0:
        return None
    need = (buy + ship + to_num(min_margin_krw)) / denom - e
    if need <= 0:
        return None
    step = int(step or 100)
    end_offset = int(end_offset or 0)
    price = int(math.ceil(need / step) * step) - end_offset
    # 올림 뒤에도 마진이 목표에 못 미치면(반올림 경계) 한 단 올린다
    guard = 0
    while margin_before_refund(price, e, c, d, rate_x100, buy, ship) < to_num(min_margin_krw) and guard < 10:
        price += step
        guard += 1
    return price


# ---------------------------------------------------------------- HTTP

def http_get(url, timeout=20, headers=None, retries=2, backoff=2.0):
    hdrs = {"User-Agent": USER_AGENT, "Accept-Language": "ko-KR,ko;q=0.9,ja;q=0.8"}
    if headers:
        hdrs.update(headers)
    last = None
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace"), r.getcode()
        except urllib.error.HTTPError as e:
            last = e
            if e.code not in (403, 418, 429, 500, 502, 503, 504) or attempt >= retries:
                raise
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError) as e:
            last = e
            if attempt >= retries:
                raise
        time.sleep(backoff * (attempt + 1) + random.uniform(0, 0.8))
    if last:
        raise last
    raise RuntimeError("GET 실패")


def http_post_json(url, payload, timeout=60, retries=2):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, data=body, headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": USER_AGENT,
        })
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or attempt >= retries:
                raise
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError):
            if attempt >= retries:
                raise
        time.sleep(2.0 * (attempt + 1))
    raise RuntimeError("POST 실패")


# ---------------------------------------------------------------- Qoo10 QAPI

QAPI_BASE = "https://api.qoo10.jp/GMKT.INC.Front.QAPIService/ebayjapan.qapi"
QAPI_VERSIONS = {
    "ItemsLookup.GetItemDetailInfo": "1.2",
    "ItemsOrder.SetGoodsPriceQty": "1.1",
}


class Qoo10Error(RuntimeError):
    pass


class Qoo10:
    """QAPI 클라이언트 — 조회와 '가격·재고' 수정만 지원한다.

    상품명·이미지·옵션·상세설명을 바꾸는 메서드(UpdateGoods/EditGoodsContents/
    EditGoodsImage/EditGoodsMultiImage/EditGoodsInventory)는 의도적으로 넣지 않았다.
    """

    def __init__(self, sak=None, api_key=None, user_id=None, password=None,
                 timeout=30, pause_ms=250, max_calls=1200, base_url=None):
        self.base_url = (base_url or QAPI_BASE).rstrip("?&")
        self.sak = (sak or "").strip()
        self.api_key = (api_key or "").strip()
        self.user_id = (user_id or "").strip()
        self.password = (password or "").strip()
        self.timeout = timeout
        self.pause_ms = max(0, int(pause_ms))
        self.max_calls = int(max_calls or 0)
        self.calls = 0
        self._last = 0.0
        self._cache = {}

    # -- 인증
    def ensure_key(self):
        if self.sak:
            return self.sak
        if not (self.api_key and self.user_id and self.password):
            raise Qoo10Error(
                "Qoo10 인증 정보가 없습니다. QOO10_SAK 또는 "
                "(QOO10_API_KEY + QOO10_USER_ID + QOO10_PASSWORD)를 설정하세요."
            )
        data = self.call("CertificationAPI.CreateCertificationKey",
                         key=self.api_key, user_id=self.user_id, pwd=self.password)
        sak = data.get("ResultObject")
        if isinstance(sak, dict):
            sak = next(iter(sak.values()), None)
        if not sak:
            raise Qoo10Error(f"판매자 인증키 발급 실패: {data.get('ResultMsg')}")
        self.sak = str(sak)
        return self.sak

    # -- 호출
    def _throttle(self):
        if self.pause_ms <= 0:
            return
        wait = (self.pause_ms / 1000.0) - (time.monotonic() - self._last)
        if wait > 0:
            time.sleep(wait)
        self._last = time.monotonic()

    def call(self, method, key=None, **params):
        if self.max_calls and self.calls >= self.max_calls:
            raise Qoo10Error(f"이번 실행의 Qoo10 호출 상한({self.max_calls})에 도달했습니다.")
        secret = key or self.sak or self.ensure_key()
        query = {"v": "1.0", "returnType": "json", "method": method, "key": secret}
        query.update({k: v for k, v in params.items() if v is not None})
        url = f"{self.base_url}?{urllib.parse.urlencode(query)}"
        version = QAPI_VERSIONS.get(method, "1.0")
        headers = {
            "GiosisCertificationKey": secret,
            "QAPIVersion": version,
            "User-Agent": USER_AGENT,
        }
        last = None
        for attempt in range(3):
            self._throttle()
            req = urllib.request.Request(url, headers=headers)
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as r:
                    body = r.read().decode("utf-8-sig")
                break
            except urllib.error.HTTPError as e:
                last = e
                if e.code not in (500, 502, 503, 504) or attempt >= 2:
                    raise Qoo10Error(f"Qoo10 HTTP {e.code} [{method}]") from e
            except (urllib.error.URLError, TimeoutError, socket.timeout, OSError) as e:
                last = e
                if attempt >= 2:
                    raise Qoo10Error(f"Qoo10 연결 실패 [{method}]: {e}") from e
            time.sleep(1.5 * (attempt + 1))
        else:
            raise Qoo10Error(f"Qoo10 호출 실패 [{method}]: {last}")
        self.calls += 1
        try:
            data = json.loads(body)
        except json.JSONDecodeError as e:
            raise Qoo10Error(f"Qoo10 응답 해석 실패 [{method}]: {body[:200]}") from e
        code = str(data.get("ResultCode", data.get("resultCode", "0")))
        if code not in ("0", "-10001"):
            raise Qoo10Error(f"Qoo10 API 오류 [{method}] code={code} msg={data.get('ResultMsg')}")
        return data

    # -- 조회
    def item(self, item_code):
        code = str(item_code or "").strip()
        if code in self._cache:
            return self._cache[code]
        data = self.call("ItemsLookup.GetItemDetailInfo", ItemCode=code)
        rows = data.get("ResultObject")
        row = None
        if isinstance(rows, list):
            row = next((r for r in rows if isinstance(r, dict)), None)
        elif isinstance(rows, dict):
            row = rows
        if not row:
            raise Qoo10Error(f"큐텐 상품 정보 없음: {code}")
        self._cache[code] = row
        return row

    # -- 수정 (가격·재고만)
    def set_price_qty(self, item_code, price=None, qty=None, expire_date=None):
        params = {"ItemCode": str(item_code)}
        if price not in (None, ""):
            params["Price"] = str(int(price))
        if qty is not None:
            params["Qty"] = str(qty) if str(qty).lower() == "unchanged" else str(int(qty))
        if expire_date:
            params["ExpireDate"] = str(expire_date)
        return self.call("ItemsOrder.SetGoodsPriceQty", **params)


def item_field(item, *names, default=""):
    for n in names:
        if n in item and item[n] not in (None, ""):
            return item[n]
        low = {k.lower(): k for k in item}
        k = low.get(n.lower())
        if k is not None and item[k] not in (None, ""):
            return item[k]
    return default


def item_summary(item):
    return {
        "title": str(item_field(item, "ItemTitle", "itemTitle", default="") or "").strip(),
        "price": to_int(item_field(item, "ItemPrice", "itemPrice", default=None)),
        "qty": to_int(item_field(item, "ItemQty", "itemQty", default=None)),
        "status": str(item_field(item, "ItemStatus", "itemStatus", default="") or "").strip(),
        "expire": str(item_field(item, "ExpireDate", "expireDate", default="") or "").strip(),
        "seller_code": str(item_field(item, "SellerCode", "sellerCode", default="") or "").strip(),
    }


# ---------------------------------------------------------------- 구글 시트 (웹훅)

SHEET_COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L",
              "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "AA"]


class SheetError(RuntimeError):
    pass


class Sheet:
    """Apps Script 웹훅 클라이언트.

    GET  ?action=rows&mall=musinsa&status=판매중,판매중 (품절)  → 행 목록
    POST {action:"sync", updates:[{row, set:{I,M,R,AA,W}, ensure_j:true}]}
    """

    def __init__(self, url, timeout=90):
        self.url = (url or "").strip()
        self.timeout = timeout

    def _require(self):
        if not self.url:
            raise SheetError(
                "SHEET_SYNC_WEBHOOK_URL 이 없습니다. docs/google_apps_script_sync_webhook.gs 를 "
                "새 Apps Script 프로젝트로 배포하고 웹 앱 URL을 설정하세요."
            )

    def rows(self, mall, statuses, retries=2):
        self._require()
        params = {"action": "rows", "mall": mall, "status": ",".join(statuses)}
        url = f"{self.url}{'&' if '?' in self.url else '?'}{urllib.parse.urlencode(params)}"
        last = None
        for attempt in range(retries + 1):
            try:
                body, _ = http_get(url, timeout=self.timeout, retries=1)
                data = json.loads(body)
                break
            except Exception as e:  # Apps Script 콜드스타트·일시 오류
                last = e
                if attempt >= retries:
                    raise SheetError(f"시트 읽기 실패: {e}") from e
                time.sleep(4.0 * (attempt + 1))
        if not isinstance(data, dict) or not data.get("ok"):
            msg = data.get("error") if isinstance(data, dict) else body[:200]
            raise SheetError(f"시트 읽기 오류: {msg}")
        if data.get("unsupported"):
            raise SheetError(
                "Apps Script 웹훅이 아직 새 버전이 아닙니다(rows 액션 없음). "
                "docs/google_apps_script_webhook.gs 를 붙여 '새 버전'으로 재배포해야 합니다."
            )
        if "rows" not in data:
            raise SheetError(
                "이 웹훅은 자동연동용이 아닙니다. SHEET_SYNC_WEBHOOK_URL 시크릿(자동연동 전용 "
                "Apps Script 웹앱 URL)을 확인해 주세요 — docs/google_apps_script_sync_webhook.gs"
            )
        return data.get("rows") or []

    def apply(self, updates, retries=2):
        self._require()
        if not updates:
            return {"ok": True, "updated": 0}
        payload = {"action": "sync", "updates": updates}
        last = None
        for attempt in range(retries + 1):
            try:
                body = http_post_json(self.url, payload, timeout=self.timeout, retries=1)
                data = json.loads(body)
                break
            except Exception as e:
                last = e
                if attempt >= retries:
                    raise SheetError(f"시트 쓰기 실패: {e}") from e
                time.sleep(4.0 * (attempt + 1))
        if not isinstance(data, dict) or not data.get("ok"):
            msg = data.get("error") if isinstance(data, dict) else body[:200]
            raise SheetError(f"시트 쓰기 오류: {msg}")
        return data


def row_mall(row):
    """행의 매입처 URL(상품URL/Q/비교URL)에서 몰 이름을 뽑는다."""
    urls = " ".join(str(row.get(k) or "") for k in ("H", "Q", "Y")).lower()
    if "musinsa" in urls:
        return "musinsa"
    if "oliveyoung" in urls:
        return "olive_young"
    return ""


def row_urls(row):
    out = []
    for k in ("Q", "H", "Y"):
        cell = str(row.get(k) or "")
        for u in re.split(r"[\s,;]+", cell):
            u = u.strip()
            if u.startswith("http") and u not in out:
                out.append(u)
    return out


# ---------------------------------------------------------------- 텔레그램

def split_text(text, limit=4000):
    text = str(text or "")
    if len(text) <= limit:
        return [text]
    chunks, cur, cur_len = [], [], 0
    for line in text.split("\n"):
        if len(line) > limit:
            if cur:
                chunks.append("\n".join(cur))
                cur, cur_len = [], 0
            for i in range(0, len(line), limit):
                chunks.append(line[i:i + limit])
            continue
        add = len(line) + (1 if cur else 0)
        if cur_len + add > limit and cur:
            chunks.append("\n".join(cur))
            cur, cur_len = [line], len(line)
        else:
            cur.append(line)
            cur_len += add
    if cur:
        chunks.append("\n".join(cur))
    return chunks


def send_telegram(text, token=None, chat=None, dry_run=False):
    token = token if token is not None else env("TELEGRAM_BOT_TOKEN")
    chat = chat if chat is not None else env("TELEGRAM_CHAT_ID")
    if not token or not chat:
        warn("텔레그램 토큰/chat_id 가 없어 요약을 보내지 않고 콘솔에만 남깁니다.")
        return False
    if dry_run:
        log("[드라이런] 텔레그램 전송 생략:\n" + str(text)[:800])
        return False
    ok = True
    for chunk in split_text(text):
        payload = urllib.parse.urlencode({
            "chat_id": chat, "text": chunk, "parse_mode": "HTML",
            "disable_web_page_preview": "true",
        }).encode()
        for attempt in range(3):
            try:
                req = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage",
                                             data=payload,
                                             headers={"Content-Type": "application/x-www-form-urlencoded"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    r.read()
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < 2:
                    try:
                        wait = float(e.headers.get("Retry-After") or 3)
                    except (TypeError, ValueError):
                        wait = 3.0
                    time.sleep(min(max(wait, 1.0), 20.0))
                    continue
                ok = False
                warn(f"텔레그램 전송 실패: HTTP {e.code}")
                break
            except Exception as e:
                if attempt < 2:
                    time.sleep(2.0 * (attempt + 1))
                    continue
                ok = False
                warn(f"텔레그램 전송 실패: {e}")
                break
    return ok


def esc(v):
    return html.escape(str(v if v is not None else ""), quote=False)


# ---------------------------------------------------------------- 동기화 본체

class SyncConfig:
    def __init__(self, dry_run=None, soldout_mode=None):
        self.min_margin = env_num("MIN_MARGIN_KRW")
        self.step = int(env_num("PRICE_STEP_JPY", int))
        self.end_offset = int(env_num("PRICE_END_OFFSET", int))
        self.name_sim_min = env_num("NAME_SIM_MIN")
        self.buy_jump = env_num("BUY_JUMP_RATIO")
        self.buy_drop = env_num("BUY_DROP_RATIO")
        self.allow_down = env_flag("ALLOW_PRICE_DOWN")
        self.fetch_delay = env_num("FETCH_DELAY")
        self.fetch_jitter = env_num("FETCH_JITTER")
        self.fetch_timeout = env_num("FETCH_TIMEOUT")
        self.fetch_retry = int(env_num("FETCH_RETRY", int))
        self.max_items = int(env_num("MAX_ITEMS", int))
        self.max_qapi = int(env_num("MAX_QAPI_CALLS", int))
        self.dry_run = env_flag("DRY_RUN") if dry_run is None else bool(dry_run)
        # stock0: 매입처 품절 → 큐텐 재고 0 (무신사)
        # notify: 매입처 품절/404 → 큐텐은 그대로 두고 알림·시트 참고만 (올리브영)
        self.soldout_mode = (soldout_mode or env("SOLDOUT_MODE") or "stock0").strip()
        self.pause_ms = int(env_num("REQUEST_PAUSE_MS", int))

    def as_dict(self):
        return {k: v for k, v in vars(self).items()}


def _sleep_between_fetches(cfg):
    time.sleep(max(0.0, cfg.fetch_delay + random.uniform(0, max(0.0, cfg.fetch_jitter))))


def plan_row(row, qitem, market, cfg):
    """한 행의 처리 계획을 만든다.

    market = {"ok":bool, "price":int|None, "soldout":bool, "reason":str, "title":str}
    반환: dict(action=..., qoo10={...}, sheet={...}, reason=...)
    """
    code = str(row.get("A") or "").strip()
    item_code = str(row.get("T") or "").strip()
    sheet_name = str(row.get("G") or "").strip() or str(row.get("F") or "").strip()
    q_title = qitem["title"]

    sim = name_similarity(sheet_name, q_title)
    if sim < cfg.name_sim_min:
        return {"action": "warn", "code": code,
                "reason": f"페이지 갈이 의심(유사도 {sim:.2f}) — 시트 '{sheet_name[:28]}' / 큐텐 '{q_title[:28]}'",
                "sim": sim}

    gone = bool(market.get("gone"))          # 404·판매종료(올리브영)
    if not market.get("ok") and not (gone and cfg.soldout_mode == "notify"):
        return {"action": "warn", "code": code,
                "reason": f"매입처 조회 실패 — {market.get('reason') or '원인 미상'}"}

    price = to_int(market.get("price"))
    prev_buy = to_int(row.get("R")) or to_int(row.get("J")) or 0
    price_ok = bool(price and price > 0)
    price_sane = price_ok and not (
        (prev_buy > 0 and price > prev_buy * cfg.buy_jump)
        or (prev_buy > 0 and price < prev_buy * cfg.buy_drop)
    )

    def _sheet_buy_set(p):
        if market.get("kind") == "olive_young":
            want = {"I": p, "R": int(round(p * 0.9))}
        else:
            want = {"R": p}
        return {k: v for k, v in want.items() if to_int(row.get(k)) != v}

    # ---- 품절/판매종료 (가격과 무관하게 처리한다)
    sold_out = bool(market.get("soldout"))
    if sold_out or (gone and cfg.soldout_mode == "notify"):
        if cfg.soldout_mode == "notify":
            # 올리브영: 온라인 품절이어도 매장 재고·재입고가 있어 큐텐을 내리지 않는다
            note = (f"참고:올영{'404' if gone and not sold_out else '품절'} "
                    f"{time.strftime('%Y-%m-%d')}")
            sheet_set = _sheet_buy_set(price) if price_sane else {}
            if not str(row.get("AA") or "").startswith("참고:"):
                sheet_set["AA"] = note
            return {"action": "soldout_hold", "code": code, "item_code": item_code,
                    "sheet": sheet_set,
                    "reason": ("올영 품절" if sold_out else "올영 404/판매종료")
                              + " — 큐텐 재고·판매상태 유지(수동 판단 필요)"}
        sheet_set = _sheet_buy_set(price) if price_sane else {}
        if qitem["qty"] is not None and qitem["qty"] > 0:
            sheet_set["AA"] = f"자동:품절 {time.strftime('%Y-%m-%d')} (이전재고 {qitem['qty']})"
            return {"action": "soldout", "code": code, "item_code": item_code,
                    "qoo10": {"qty": 0}, "sheet": sheet_set,
                    "reason": "매입처 품절" + (f" ({market.get('reason')})" if market.get("reason") else ""),
                    "prev_qty": qitem["qty"]}
        return {"action": "soldout_none", "code": code, "item_code": item_code,
                "sheet": sheet_set, "reason": "매입처 품절(큐텐 재고 이미 0)"}

    if gone:
        return {"action": "warn", "code": code,
                "reason": "매입처 상품 삭제/판매종료 — 수정 보류"}

    if not price_ok:
        return {"action": "warn", "code": code, "reason": "매입가 파싱 실패(0원/값 없음)"}

    # ---- 판매 재개 (우리가 0으로 내렸던 건) — 가격과 무관하게 재고를 되돌린다
    aa = str(row.get("AA") or "")
    if qitem["qty"] == 0 and aa.startswith("자동:품절"):
        m = re.search(r"이전재고\s*(\d+)", aa)
        restore = int(m.group(1)) if m else None
        if restore and restore > 0:
            return {"action": "restock", "code": code, "item_code": item_code,
                    "qoo10": {"qty": restore},
                    "sheet": {**_sheet_buy_set(price), "AA": f"자동:재개 {time.strftime('%Y-%m-%d')}"},
                    "reason": f"매입처 재입고 → 재고 {restore}로 복구"}

    if prev_buy > 0 and price > prev_buy * cfg.buy_jump:
        return {"action": "warn", "code": code,
                "reason": f"매입가 급등 {prev_buy:,}→{price:,}원 ({(price / prev_buy):.1f}배) — 자동 수정 보류"}
    if prev_buy > 0 and price < prev_buy * cfg.buy_drop:
        return {"action": "warn", "code": code,
                "reason": f"매입가 급락 {prev_buy:,}→{price:,}원 — 오파싱 의심으로 보류"}

    # 시트에 기록할 매입가 (무신사: R / 올리브영: I=정가, R=정가×0.9)
    sheet_set = _sheet_buy_set(price)
    if market.get("kind") == "olive_young":
        buy_for_margin = int(round(price * 0.9))
    else:
        buy_for_margin = price

    # ---- 마진
    m_now = to_int(qitem["price"]) or to_int(row.get("M")) or 0
    n_now = margin_before_refund(m_now, row.get("E"), row.get("C"), row.get("D"),
                                 row.get("B"), buy_for_margin, row.get("K"))
    if to_int(row.get("M")) != m_now:
        sheet_set["M"] = m_now          # 시트 판매가가 큐텐 실제가와 다르면 맞춘다
    if n_now >= cfg.min_margin:
        if sheet_set:
            return {"action": "sheet_sync", "code": code, "item_code": item_code,
                    "sheet": sheet_set, "margin_before": n_now, "margin_after": n_now,
                    "reason": "가격 유지(마진 충족) · 시트 값 동기화"}
        return {"action": "none", "code": code, "item_code": item_code,
                "margin_before": n_now, "margin_after": n_now, "reason": "가격 유지(마진 충족)"}

    target = target_sale_price(buy_for_margin, row.get("K"), row.get("E"),
                               row.get("C"), row.get("D"), row.get("B"),
                               cfg.min_margin, cfg.step, cfg.end_offset)
    if not target:
        return {"action": "warn", "code": code, "reason": "목표가 계산 불가(환율·수수료 값 확인)"}
    if target <= m_now:
        if not cfg.allow_down:
            return {"action": "warn", "code": code,
                    "reason": f"목표가 {target:,}엔 ≤ 현재가 {m_now:,}엔 — 인하 금지 규칙으로 보류"}
        if target == m_now:
            if sheet_set:
                return {"action": "sheet_sync", "code": code, "item_code": item_code,
                        "sheet": sheet_set, "reason": "가격 유지 · 시트 값 동기화"}
            return {"action": "none", "code": code, "item_code": item_code, "reason": "가격 유지"}
    n_after = margin_before_refund(target, row.get("E"), row.get("C"), row.get("D"),
                                   row.get("B"), buy_for_margin, row.get("K"))
    sheet_set["M"] = target
    return {"action": "price_up", "code": code, "item_code": item_code,
            "qoo10": {"price": target}, "sheet": sheet_set,
            "old_price": m_now, "new_price": target,
            "margin_before": n_now, "margin_after": n_after,
            "reason": f"마진 {n_now:,.0f}원 → {n_after:,.0f}원"}


def run_sync(title, mall, statuses, fetch_one, qoo, sheet, cfg, now_label=""):
    """전체 파이프라인.

    fetch_one(code_or_url) -> {"ok","price","soldout","reason","kind","title"}
    """
    got_qapi = getattr(qoo, "calls", 0)
    rows = sheet.rows(mall, statuses)
    log(f"[{title}] 시트 행 {len(rows)}건 (상태: {', '.join(statuses)})")
    targets = []
    skipped = []
    for row in rows:
        item_code = str(row.get("T") or "").strip()
        if not re.fullmatch(r"\d{8,12}", item_code):
            skipped.append((row, "큐텐 상품번호 없음/형식 오류"))
            continue
        targets.append(row)

    # 마진이 나쁜 순서로 처리 → 호출 상한에 걸려도 급한 건이 먼저 처리된다
    def _key(r):
        c = to_num(r.get("C")) or 0.0
        d = to_num(r.get("D")) or 0.0
        rate = (to_num(r.get("B")) or 0.0) / 100.0
        m = to_num(r.get("M")) or 0.0
        e = to_num(r.get("E")) or 0.0
        j = to_num(r.get("J")) or 0.0
        k = to_num(r.get("K")) or 0.0
        return (m + e) * (1 - c - d) * rate - j - k

    targets.sort(key=_key)
    if cfg.max_items:
        targets = targets[:cfg.max_items]

    results = []
    changes = []
    n = 0
    for row in targets:
        n += 1
        code = str(row.get("A") or "").strip()
        item_code = str(row.get("T") or "").strip()
        if n % 25 == 0 or n == len(targets):
            log(f"  … {n}/{len(targets)}")
        try:
            qitem = item_summary(qoo.item(item_code))
        except Exception as e:
            results.append({"action": "warn", "code": code, "reason": f"큐텐 조회 실패: {e}"})
            continue
        try:
            market = fetch_one(row)
        except Exception as e:
            market = {"ok": False, "reason": f"{type(e).__name__}: {e}"}
        plan = plan_row(row, qitem, market, cfg)
        plan["row"] = row.get("row")
        plan["qty"] = qitem["qty"]
        results.append(plan)

        if plan["action"] in ("soldout", "soldout_hold", "restock", "price_up"):
            changes.append(plan)

    # ---- 실제 반영 (Qoo10 → 시트 순서)
    applied = {"qoo10": 0, "qoo10_fail": 0, "sheet": 0, "sheet_fail": 0}
    sheet_updates = []
    for plan in changes:
        ok_q = True
        if plan.get("qoo10") and not cfg.dry_run:
            try:
                expire = None
                if plan["action"] in ("price_up", "soldout"):
                    expire = None  # 판매종료일은 건드리지 않는다
                qoo.set_price_qty(plan["item_code"], price=plan["qoo10"].get("price"),
                                  qty=plan["qoo10"].get("qty"), expire_date=expire)
                applied["qoo10"] += 1
            except Exception as e:
                ok_q = False
                applied["qoo10_fail"] += 1
                plan["action"] = "warn"
                plan["reason"] = f"큐텐 반영 실패: {e}"
        if not ok_q:
            continue
        upd = {"row": plan["row"], "set": dict(plan.get("sheet") or {}), "ensure_j": True}
        if upd["set"]:
            sheet_updates.append(upd)

    # 마진만 맞추는 시트 동기화(가격 변동 없음) 도 시트에 반영한다
    for plan in results:
        if plan.get("action") == "sheet_sync" and plan.get("sheet"):
            sheet_updates.append({"row": plan["row"], "set": dict(plan["sheet"]), "ensure_j": True})

    if sheet_updates and not cfg.dry_run:
        try:
            res = sheet.apply(sheet_updates)
            applied["sheet"] = int(res.get("updated") or 0)
            applied["sheet_fail"] = int(res.get("failed") or 0)
        except Exception as e:
            applied["sheet_fail"] = len(sheet_updates)
            warn(f"시트 반영 실패: {e}")

    summary = summarize(title, results, skipped, applied, cfg, qoo.calls - got_qapi)
    summary["now"] = now_label or time.strftime("%Y-%m-%d %H:%M")
    summary["results"] = results
    return summary


def _count(results, action):
    return sum(1 for r in results if r.get("action") == action)


def summarize(title, results, skipped, applied, cfg, qapi_calls):
    checked = len(results) + len(skipped)
    out = {
        "title": title,
        "checked": checked,
        "soldout": _count(results, "soldout"),
        "soldout_hold": _count(results, "soldout_hold"),
        "restock": _count(results, "restock"),
        "price_up": _count(results, "price_up"),
        "sheet_sync": _count(results, "sheet_sync"),
        "warn": _count(results, "warn"),
        "no_item_code": len(skipped),
        "soldout_already": _count(results, "soldout_none"),
        "qapi_calls": qapi_calls,
        "dry_run": cfg.dry_run,
        "soldout_mode": cfg.soldout_mode,
        "applied": applied,
        "min_margin": cfg.min_margin,
    }
    return out


def format_telegram(summary, warn_limit=8):
    tag = "🧪 드라이런(반영 안 함) · " if summary.get("dry_run") else ""
    lines = [
        f"<b>[{esc(summary['title'])}]</b> {esc(summary.get('now', ''))}",
        tag + f"점검 {summary['checked']}건 · 품절처리 {summary['soldout']}건 · "
        f"가격인상 {summary['price_up']}건 · 경고(보류) {summary['warn']}건",
    ]
    extra = []
    if summary.get("soldout_hold"):
        extra.append(f"올영 품절·404 {summary['soldout_hold']}건")
    if summary.get("restock"):
        extra.append(f"재고복구 {summary['restock']}건")
    if summary.get("sheet_sync"):
        extra.append(f"시트동기화 {summary['sheet_sync']}건")
    if summary.get("soldout_already"):
        extra.append(f"품절유지 {summary['soldout_already']}건")
    if summary.get("no_item_code"):
        extra.append(f"큐텐 상품번호 없음 {summary['no_item_code']}건")
    if extra:
        lines.append(" · ".join(extra))
    ap = summary.get("applied") or {}
    if not summary.get("dry_run"):
        lines.append(f"반영: 큐텐 {ap.get('qoo10', 0)}건 / 시트 {ap.get('sheet', 0)}건"
                     + (f"， 실패 큐텐 {ap['qoo10_fail']}·시트 {ap['sheet_fail']}건"
                        if (ap.get("qoo10_fail") or ap.get("sheet_fail")) else ""))
    ups = [r for r in summary.get("results", []) if r.get("action") == "price_up"]
    if ups:
        ups = sorted(ups, key=lambda r: r.get("margin_before") or 0)[:5]
        lines.append("<b>가격인상</b>")
        for r in ups:
            lines.append(f"· {esc(r['code'])} {r.get('old_price'):,}→{r.get('new_price'):,}엔 "
                         f"({r.get('margin_before', 0):,.0f}→{r.get('margin_after', 0):,.0f}원)")
    sds = [r for r in summary.get("results", []) if r.get("action") == "soldout"][:5]
    if sds:
        lines.append("<b>품절처리(재고 0)</b>")
        for r in sds:
            lines.append(f"· {esc(r['code'])} 재고 {r.get('prev_qty')}→0")
    holds = [r for r in summary.get("results", []) if r.get("action") == "soldout_hold"]
    if holds:
        lines.append(f"⚠️ <b>올영 품절·404 감지 {len(holds)}건</b> — 오프라인 사입 또는 수동 중지 판단 필요")
        for r in holds[:8]:
            lines.append(f"· {esc(r['code'])} {esc(str(r.get('reason'))[:48])}")
        if len(holds) > 8:
            lines.append(f"· …외 {len(holds) - 8}건")
    warns = [r for r in summary.get("results", []) if r.get("action") == "warn"]
    if warns:
        lines.append(f"<b>경고(보류)</b> {len(warns)}건")
        for r in warns[:warn_limit]:
            lines.append(f"· {esc(r['code'])} {esc(str(r.get('reason'))[:90])}")
        if len(warns) > warn_limit:
            lines.append(f"· …외 {len(warns) - warn_limit}건")
    return "\n".join(lines)


def build_qoo10():
    return Qoo10(
        sak=env("QOO10_SAK"),
        api_key=env("QOO10_API_KEY"),
        user_id=env("QOO10_USER_ID"),
        password=env("QOO10_PASSWORD"),
        timeout=int(env_num("QAPI_TIMEOUT", int)),
        pause_ms=int(env_num("REQUEST_PAUSE_MS", int)),
        max_calls=int(env_num("MAX_QAPI_CALLS", int)),
        base_url=os.environ.get("QAPI_BASE_OVERRIDE") or QAPI_BASE,
    )


def build_sheet():
    """자동연동 전용 웹훅(SHEET_SYNC_WEBHOOK_URL)을 우선 쓰고, 없으면 기존 웹훅으로 시도한다."""
    return Sheet(env("SHEET_SYNC_WEBHOOK_URL") or env("SHEET_WEBHOOK_URL"))


def add_common_args(ap):
    ap.add_argument("--dry-run", action="store_true", help="조회·계획만 하고 실제 반영은 하지 않음")
    ap.add_argument("--limit", type=int, default=0, help="이번 실행에서 볼 최대 행 수")
    ap.add_argument("--min-margin", type=float, default=None, help="최소 마진(원, 기본 4000)")
    ap.add_argument("--no-telegram", action="store_true", help="텔레그램 요약을 보내지 않음")
    ap.add_argument("--out", default="", help="결과 JSON 저장 경로")
    ap.add_argument("--verbose", action="store_true", help="처리 내역을 모두 출력")
    return ap


def finalize(summary, args, extra_note=""):
    text = format_telegram(summary)
    if extra_note:
        text += "\n" + extra_note
    log("")
    log(text.replace("<b>", "").replace("</b>", ""))
    if not getattr(args, "no_telegram", False):
        send_telegram(text, dry_run=summary.get("dry_run"))
    if getattr(args, "out", ""):
        path = args.out
        with open(path, "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=1)
        log(f"결과 저장: {path}")
    return 0 if summary.get("applied", {}).get("qoo10_fail", 0) == 0 else 1
