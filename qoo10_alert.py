#!/usr/bin/env python3
"""Qoo10 Japan 신규 주문 알림 (텔레그램 / 디스코드)

외부 라이브러리 없이 파이썬 3.8+ 표준 라이브러리만 사용합니다.

사용법:
  python qoo10_alert.py            # 한 번 확인 (GitHub Actions용)
  python qoo10_alert.py --loop     # 계속 실행 (PC용, 기본 3분 간격)
  python qoo10_alert.py --test     # API 연결 테스트 (주문 원본 데이터 출력)
  python qoo10_alert.py --chat-id  # 텔레그램 chat_id 확인
"""
import argparse
import base64
import hashlib
import hmac
import html
import json
import os
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

API_BASE = "https://api.qoo10.jp/GMKT.INC.Front.QAPIService/ebayjapan.qapi"
JST = timezone(timedelta(hours=9))
# .env 와 상태 파일을 찾을 기준 폴더. 작업 스케줄러·바로가기가 다른 작업 폴더에서
# 실행해도 이 스크립트가 있는 폴더의 설정·상태를 쓰게 한다(PC 실행).
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ShippingStat: 1=배송대기(入金待ち/配送待ち) 2=배송요청(신규 결제완료) 3=발송확인 4=배송중 5=배송완료
STATUS_NAMES = {"1": "배송대기", "2": "배송요청(신규)", "3": "발송확인", "4": "배송중", "5": "배송완료"}
# ClaimStatus: 1=취소요청 2=취소중 3=취소완료 4=반품요청 5=반품중 6=반품완료
CLAIM_STATUS_NAMES = {"1": "취소요청", "2": "취소중", "3": "취소완료", "4": "반품요청", "5": "반품중", "6": "반품완료"}
CLAIM_METHODS = ("ShippingBasic.GetClaimInfo_v2", "ShippingBasic.GetClaimInfo_V3")
CAPTION_LIMIT = 1024          # 텔레그램 sendPhoto 캡션 상한
DEFAULT_FEE_RATE = 0.125      # 큐텐 이용료(기본 12.5%, QSM 실측 12.0~13.5% 평균) — 시트/환경변수로 덮어쓴다
DEFAULT_INTL_SHIP_KRW = 0.0   # 국제배송비 기본값(시트에 없으면 0 = '미포함' 표기)
DEFAULT_JPY_KRW = 9.0         # 환율 조회 실패 시 폴백
FIRST_RUN_MINUTES = 15        # 캐시가 없을 때 신규로 인정하는 최근 주문 구간
MAX_LISTING_URLS = 2          # 매입처 URL 은 1~2개까지 비교한다
MAX_ACCOUNTS = 3              # 큐텐 계정 수 상한 (QOO10_* + QOO10_2_* · QOO10_3_*)
LIVE_PRICE_TIMEOUT = 4.0      # 매입처 실시간 가격 조회 타임아웃(초)
TRANSIENT_BACKOFF = (2.0, 4.0)  # Qoo10 일시 오류(code=-2, HTTP 5xx, 네트워크) 재시도 대기(초)
NAVER_SHOP_API = "https://openapi.naver.com/v1/search/shop.json"
NAVER_SHOP_JSON = "https://search.shopping.naver.com/api/search/all"


def env(name, default=""):
    return os.environ.get(name, default).strip()


def load_dotenv(path=None):
    """같은 폴더의 .env 파일을 읽어 환경변수로 설정 (PC 실행용).

    경로를 주지 않으면 이 스크립트가 있는 폴더의 .env 를 읽는다 — 실행 작업 폴더가
    어디든 설정이 잡히도록. 이미 있는 환경변수가 우선한다(setdefault).
    """
    if path is None:
        path = os.path.join(BASE_DIR, ".env")
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


# ---------------------------------------------------------------- 큐텐 계정(다중)
def account_env_names(index):
    """계정 index 가 쓰는 환경변수 이름.

    1번은 예전 이름 그대로(`QOO10_API_KEY`·`QOO10_USER_ID`·`QOO10_PASSWORD`·`QOO10_SAK`,
    선택 `QOO10_LABEL`)이고, 2번부터는 `QOO10_2_API_KEY` 처럼 번호가 붙는다.
    """
    suffix = "" if index == 1 else f"_{index}"
    return {
        "label": f"QOO10{suffix}_LABEL",
        "api_key": f"QOO10{suffix}_API_KEY",
        "user_id": f"QOO10{suffix}_USER_ID",
        "password": f"QOO10{suffix}_PASSWORD",
        "sak": f"QOO10{suffix}_SAK",
    }


def _account_key(user_id, label, index, used=None):
    """seen_orders.json 안에서 계정을 구분하는 키 (user_id 우선, 없으면 라벨)."""
    base = str(user_id or label or f"account{index}").strip()
    key = re.sub(r"[^0-9A-Za-z_.@-]+", "-", base).strip("-") or f"account{index}"
    if used is not None:
        candidate, n = key, 2
        while candidate in used:
            candidate, n = f"{key}-{n}", n + 1
        key = candidate
    return key


def load_accounts():
    """환경변수에서 큐텐 계정 목록을 읽는다(1번 계정이 없으면 빈 목록).

    계정 1  : QOO10_LABEL(선택) · QOO10_API_KEY · QOO10_USER_ID · QOO10_PASSWORD (또는 QOO10_SAK)
    계정 2~ : QOO10_2_LABEL(선택) · QOO10_2_API_KEY · QOO10_2_USER_ID · QOO10_2_PASSWORD (또는 QOO10_2_SAK)
    자격 증명(SAK 또는 API키+아이디+비밀번호)이 없는 번호는 건너뛴다 — 기존 단일 계정 설정은 그대로 1개로 잡힌다.
    """
    accounts, used = [], set()
    for index in range(1, MAX_ACCOUNTS + 1):
        names = account_env_names(index)
        api_key = env(names["api_key"])
        user_id = env(names["user_id"])
        password = env(names["password"])
        sak = env(names["sak"])
        label = env(names["label"])
        if not (sak or (api_key and user_id and password)):
            continue
        key = _account_key(user_id, label, index, used)
        used.add(key)
        accounts.append({
            "index": index,
            "names": names,
            "key": key,
            "label": label or user_id or f"계정{index}",
            "label_explicit": bool(label),
            "tag": label or f"계정{index}",
            "user_id": user_id,
            "api_key": api_key,
            "password": password,
            "sak": sak,
        })
    return accounts


def default_account():
    """계정 인자를 주지 않은 호출(기존 check_once('SAK') 등)이 쓰는 1번 계정 정보."""
    names = account_env_names(1)
    user_id = env(names["user_id"])
    label = env(names["label"])
    return {
        "index": 1,
        "names": names,
        "key": _account_key(user_id, label, 1),
        "label": label or user_id or "계정1",
        "label_explicit": bool(label),
        "tag": label or "계정1",
        "user_id": user_id,
        "api_key": env(names["api_key"]),
        "password": env(names["password"]),
        "sak": env(names["sak"]),
    }


def account_message_label(account, multi=False):
    """알림에 붙일 계정 표기. 여러 계정을 돌리거나 라벨을 직접 정했을 때만 붙인다."""
    if account is None:
        return ""
    if multi or account.get("label_explicit"):
        return str(account.get("label") or "")
    return ""


# ---------------------------------------------------------------- 텍스트 유틸
def esc(v):
    """텔레그램 HTML 모드용 이스케이프 (&, <, >)."""
    return html.escape(str(v if v is not None else ""), quote=False)


def esc_attr(v):
    return html.escape(str(v or ""), quote=True)


def html_to_plain(s):
    """HTML 태그를 벗긴 평문 (디스코드/콘솔/폴백 전송용)."""
    return html.unescape(re.sub(r"<[^>]+>", "", s or ""))


def truncate(s, n):
    s = str(s or "")
    if n is None or len(s) <= n:
        return s
    if n <= 1:
        return "…" if s else ""
    return s[: n - 1] + "…"


# ---------------------------------------------------------------- Qoo10 API
def qapi(method, key, **params):
    query = {"v": "1.0", "returnType": "json", "method": method, "key": key}
    query.update({k: v for k, v in params.items() if v is not None})
    url = f"{API_BASE}?{urllib.parse.urlencode(query)}"
    qver = "1.2" if method == "ItemsLookup.GetItemDetailInfo" else "1.0"
    last_err = None
    for attempt in range(3):
        req = urllib.request.Request(url, headers={
            "GiosisCertificationKey": key,
            "QAPIVersion": qver,
            "User-Agent": "qoo10-order-alert/1.1",
        })
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read().decode("utf-8-sig")
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code not in (500, 502, 503, 504) or attempt >= 2:
                raise
            time.sleep(TRANSIENT_BACKOFF[attempt])
            continue
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError) as e:
            last_err = e
            if attempt >= 2:
                raise
            time.sleep(TRANSIENT_BACKOFF[attempt])
            continue
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            raise RuntimeError(f"Qoo10 응답을 해석할 수 없습니다: {body[:300]}")
        code = str(data.get("ResultCode", data.get("resultCode", "0")))
        if code == "-2" and attempt < 2:
            # システムエラー(큐텐 일시 서버 오류) — HTTP 5xx와 같게 2초·4초 쉬고 다시 부른다
            last_err = RuntimeError(f"Qoo10 API 오류 [{method}] code={code} msg={data.get('ResultMsg')}")
            time.sleep(TRANSIENT_BACKOFF[attempt])
            continue
        if code not in ("0", "-10001"):  # -10001: 조회 결과 없음
            raise RuntimeError(f"Qoo10 API 오류 [{method}] code={code} msg={data.get('ResultMsg')}")
        return data
    raise last_err or RuntimeError(f"Qoo10 API 오류 [{method}] code=-2 msg=システムエラー")


def _account_creds(account=None):
    """(API Key, USER_ID, PASSWORD) — 계정 정보가 없으면 기존 환경변수에서."""
    if account:
        return account.get("api_key", ""), account.get("user_id", ""), account.get("password", "")
    return env("QOO10_API_KEY"), env("QOO10_USER_ID"), env("QOO10_PASSWORD")


def _account_sak_from_env(account=None):
    if account:
        return str(account.get("sak") or "")
    return env("QOO10_SAK")


def _missing_creds_message(account=None):
    if not account or account.get("index") == 1:
        return "설정 오류: QOO10_SAK 또는 (QOO10_API_KEY + QOO10_USER_ID + QOO10_PASSWORD)가 필요합니다."
    n = account["names"]
    return (f"설정 오류: {n['sak']} 또는 ({n['api_key']} + {n['user_id']} + {n['password']})"
            "가 필요합니다.")


def get_seller_key(path=None, account=None, multi=False):
    """판매자키. 우선순위: 환경변수(QOO10_SAK / QOO10_2_SAK) → 상태 파일의 계정별 캐시 → 새로 발급."""
    sak = _account_sak_from_env(account)
    if sak:
        return sak
    path = path or _state_path()
    cached, ts = _cached_sak(path, account, multi)
    if cached:
        diag(f"[키] 저장된 판매자키 재사용 (발급 {ts or '시각 미상'})")
        return cached
    return reissue_seller_key(path, account, multi)


def reissue_seller_key(path=None, account=None, multi=False):
    """CreateCertificationKey로 새 판매자키를 발급받아 상태 파일(계정 칸)에 저장한다."""
    api_key, uid, pwd = _account_creds(account)
    if not (api_key and uid and pwd):
        if account and account.get("index") != 1:
            # 한 계정의 설정 오류로 다른 계정 알림까지 멈추지 않게 예외로 던진다.
            raise RuntimeError(_missing_creds_message(account))
        sys.exit(_missing_creds_message(account))
    data = qapi("CertificationAPI.CreateCertificationKey", api_key, user_id=uid, pwd=pwd)
    sak = data.get("ResultObject")
    if not sak or not isinstance(sak, str):
        raise RuntimeError(f"판매자 인증키 발급 실패: {data}")
    _store_sak(path or _state_path(), sak, account, multi)
    diag("[키] 판매자키 새로 발급")
    return sak


def field(o, *names, default=""):
    """응답 필드명 대소문자 차이를 흡수."""
    low = {k.lower(): v for k, v in o.items()}
    for n in names:
        v = low.get(n.lower())
        if v not in (None, ""):
            return v
    return default


def lookback_days():
    try:
        return max(1, int(env("LOOKBACK_DAYS", "3") or 3))
    except ValueError:
        return 3


def fetch_orders(sak):
    days = lookback_days()
    statuses = [s.strip() for s in env("QOO10_STATUSES", "1,2,3,4,5").split(",") if s.strip()]
    now = datetime.now(JST)
    sdate, edate = (now - timedelta(days=days)).strftime("%Y%m%d"), now.strftime("%Y%m%d")
    orders = {}
    errors = []
    for st in statuses:
        try:
            data = qapi("ShippingBasic.GetShippingInfo_v2", sak, ShippingStat=st,
                        search_Sdate=sdate, search_Edate=edate, search_condition="1")
        except Exception as e:
            # 상태 하나가 실패해도 나머지 상태로 계속 진행 (3~5 조회 실패가 전체 알림을 막지 않게)
            errors.append(f"{st}: {e}")
            log(f"[주문] 상태 {st} 조회 실패: {e}")
            continue
        for o in data.get("ResultObject") or []:
            no = str(field(o, "orderNo", "OrderNo"))
            if no:
                o["_status"] = st
                orders[no] = o
    if errors and len(errors) == len(statuses):
        raise RuntimeError("주문 조회 실패: " + " | ".join(errors))
    return orders


def fetch_claims(sak, days=None):
    """취소/반품/교환 클레임 목록 → ({orderNo: {"status":..,"reason":..}}, 사용가능여부).

    API가 없거나 오류면 (빈 dict, False)를 돌려주고, 호출부는 판정을 건너뛴다.
    """
    days = days or lookback_days()
    now = datetime.now(JST)
    sdate, edate = (now - timedelta(days=days)).strftime("%Y%m%d"), now.strftime("%Y%m%d")
    for method in CLAIM_METHODS:
        out = {}
        readable = False
        for cs in ("1", "2", "3", "4", "5", "6"):
            try:
                data = qapi(method, sak, ClaimStatus=cs,
                            search_Sdate=sdate, search_Edate=edate, search_condition="1")
            except Exception as e:
                log(f"[클레임] {method} ClaimStatus={cs} 조회 실패: {e}")
                break
            readable = True
            for o in data.get("ResultObject") or []:
                no = str(field(o, "orderNo", "OrderNo") or "").strip()
                if no:
                    # 응답에 클레임 상태가 실려 오면 그 값을, 없으면 요청한 ClaimStatus를 쓴다.
                    cstat = str(field(o, "claimStatus", "ClaimStatus", "claimStatusCode",
                                      "ClaimStatusCode") or "").strip()
                    if cstat not in CLAIM_STATUS_NAMES:
                        cstat = cs
                    reason = str(field(o, "reason", "claimReason", "cancelReason",
                                       "claimReasonText", "cancelReasonText", "ReasonText",
                                       "ClaimReason", "CancelReason") or "").strip()
                    out[no] = {"status": cstat, "reason": reason, "order": o}
        if readable:
            return out, True
    return {}, False


# ---------------------------------------------------------------- 알림 본문
def translate_ja_to_ko(text):
    """일본어 상품명/옵션을 한국어로 번역 (실패 시 빈 문자열 반환, 알림 누락 방지)."""
    s = (text or "").strip()
    if not s:
        return ""
    # 1) Google Translate gtx
    try:
        q = urllib.parse.urlencode({"client": "gtx", "sl": "ja", "tl": "ko", "dt": "t", "q": s})
        req = urllib.request.Request(
            f"https://translate.googleapis.com/translate_a/single?{q}",
            headers={"User-Agent": "Mozilla/5.0"},
        )
        with urllib.request.urlopen(req, timeout=8) as r:
            data = json.loads(r.read().decode("utf-8"))
        out = "".join(seg[0] for seg in (data[0] or []) if seg and seg[0]).strip()
        if out and out != s:
            return out
    except Exception:
        pass
    # 2) MyMemory 폴백
    try:
        q = urllib.parse.urlencode({"q": s[:450], "langpair": "ja|ko"})
        req = urllib.request.Request(
            f"https://api.mymemory.translated.net/get?{q}",
            headers={"User-Agent": "Mozilla/5.0"},
        )
        with urllib.request.urlopen(req, timeout=8) as r:
            data = json.loads(r.read().decode("utf-8"))
        out = ((data.get("responseData") or {}).get("translatedText") or "").strip()
        if out and out != s:
            return out
    except Exception:
        pass
    return ""


def _bundle_key(o):
    pack = str(field(o, "packNo", "PackNo") or "").strip()
    if pack and pack != "0":
        return f"pack:{pack}", f"장바구니 {pack}"
    buyer = str(field(o, "buyer", "Buyer") or "").strip()
    recv = str(field(o, "receiver", "Receiver", "receiverName", "ReceiverName") or "").strip()
    if buyer and recv:
        return f"person:{buyer}|{recv}", f"{buyer} / {recv}"
    if buyer:
        return f"buyer:{buyer}", buyer
    return "", ""


def find_combined_map(new_orders, all_orders):
    """전체 미처리 주문 중 같은 장바구니(packNo) 또는 동일 구매자/수령인 2건 이상 합배송 탐지."""
    buckets = {}
    labels = {}
    for o in all_orders.values():
        k, lbl = _bundle_key(o)
        if not k:
            continue
        buckets.setdefault(k, []).append(str(field(o, "orderNo", "OrderNo")))
        labels[k] = lbl
    new_nos = {str(field(o, "orderNo", "OrderNo")) for o in new_orders}
    order_bundle = {}
    summary_lines = []
    for k, nos in buckets.items():
        if len(nos) >= 2 and any(n in new_nos for n in nos):
            for n in nos:
                order_bundle[n] = len(nos)
            summary_lines.append(f"  • {esc(labels[k])} — {len(nos)}건 ({esc(', '.join(nos))})")
    return order_bundle, summary_lines


def fetch_sheet_context(item_codes=None):
    """SHEET_WEBHOOK_URL(Apps Script doGet)에서 '마진 리스팅' 매입처 조회."""
    url = env("SHEET_WEBHOOK_URL")
    if not url:
        return {}
    try:
        codes = [str(c).strip() for c in (item_codes or []) if str(c).strip()]
        req_url = url
        if codes:
            sep = "&" if "?" in url else "?"
            req_url = f"{url}{sep}{urllib.parse.urlencode({'codes': ','.join(dict.fromkeys(codes))})}"
        req = urllib.request.Request(req_url, headers={"User-Agent": "qoo10-order-alert/1.2"})
        # Apps Script 웹앱은 콜드스타트에 10초 넘게 걸릴 때가 있어 여유를 두고, 실패하면 한 번만 재시도한다.
        for attempt in range(2):
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    data = json.loads(r.read().decode("utf-8"))
                break
            except Exception:
                if attempt:
                    raise
        if data.get("ok"):
            listings = data.get("listings") if isinstance(data.get("listings"), dict) else {}
            return listings
    except Exception:
        pass
    return {}


def detect_mall(url):
    u = (url or "").lower()
    if not u:
        return ""
    if "musinsa" in u:
        return "무신사"
    if "oliveyoung" in u:
        return "올리브영"
    if "naver.com" in u or "smartstore" in u:
        return "네이버"
    if "coupang.com" in u:
        return "쿠팡"
    if "zigzag.kr" in u:
        return "지그재그"
    if "a-bly.com" in u or "ably" in u:
        return "에이블리"
    if "ssg.com" in u:
        return "SSG"
    if "lotteon" in u:
        return "롯데온"
    return "공홈/기타"


def _num(v):
    try:
        return float(str(v).replace(",", "").replace("¥", "").replace("￥", "").strip())
    except (TypeError, ValueError):
        return None


def fetch_jpy_krw_rate():
    """실시간 엔화→원화 환율 (실패 시 9.0원 폴백)."""
    rate = None
    try:
        req = urllib.request.Request(
            "https://open.er-api.com/v6/latest/JPY",
            headers={"User-Agent": "qoo10-order-alert/1.1"},
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            data = json.loads(r.read().decode("utf-8"))
        rate = _num((data.get("rates") or {}).get("KRW"))
    except Exception as e:
        log(f"[환율] 조회 실패 → {DEFAULT_JPY_KRW}원 폴백: {e}")
        rate = None
    if not rate or not (4.0 <= rate <= 20.0):
        rate = DEFAULT_JPY_KRW
    return rate


def _fmt_amount(v):
    """금액 표기: 숫자면 천 단위 콤마, 아니면 원문 유지 (4298.0 → 4,298)."""
    n = _num(v)
    if n is None:
        return str(v if v is not None else "").strip()
    return f"{n:,.0f}"


def _pct_num(v):
    """'16%' / '16퍼센트' 같은 수수료 표기에서 숫자만 남긴다."""
    if isinstance(v, str):
        return v.replace("%", "").replace("퍼센트", "").strip()
    return v


def _fee_rate(listing):
    """큐텐 수수료율(0~1). listing fee_rate/qoo10_fee_rate → env QOO10_FEE_RATE → 10%."""
    raw = None
    if listing:
        raw = _num(_pct_num(field(listing, "fee_rate", "qoo10_fee_rate", "feeRate",
                                   "FeeRate", default=None)))
    if raw is None:
        raw = _num(_pct_num(env("QOO10_FEE_RATE")))
    if raw is None:
        return DEFAULT_FEE_RATE
    if raw > 1:          # 16 / 16% 처럼 퍼센트로 들어온 경우
        raw = raw / 100.0
    if not (0.0 <= raw < 0.9):   # 말이 안 되는 값은 기본값으로
        return DEFAULT_FEE_RATE
    return raw


# 스마트세일즈(5%)는 **상품 결제금액(total, 고객 배송비 제외)**에 부과되고 정산 시 E항목으로
# 따로 차감된다. 반면 외부광고(외부링크) 1%는 Qoo10 이용료율(12.0~13.5%)에 이미 포함돼 있다
# (2026-12-12 QSM 정산 43건: Google 유입 19건 13.0~13.5% / 그 외 24건 12.0~12.5%).
# 그래서 참고 마진은 스마트세일즈 5%만 더 뺀다 — 6%로 빼면 흑자 건이 적자로 보인다.
SMART_SALES_RATE = 0.05
EXTERNAL_AD_RATE = 0.01     # 이용료에 포함 — 계산에는 쓰지 않는다(문서·근거용)

# 고객이 결제한 배송비에 Qoo10이 떼는 수수료율(QSM 送料詳細内訳 실측: 590~1,170엔 전건 10.0%).
CUSTOMER_SHIP_FEE_RATE = 0.10


def _intl_ship_krw(listing):
    """국제배송비(원). listing shipping_krw/intl_ship_krw/delivery_krw → env → 0.

    시트 '해외배송비'(K열)처럼 매입 쪽에서 실제로 나가는 배송 원가를 뜻한다.
    값이 없으면 0(미포함)으로 두고, 마진 표기에서 '배송비 제외'라고 정직하게 밝힌다.
    """
    raw = None
    if listing:
        raw = _num(field(listing, "shipping_krw", "intl_ship_krw", "delivery_krw",
                          "shippingKrw", "intlShippingKrw", default=None))
    if raw is None:
        raw = _num(env("QOO10_INTL_SHIP_KRW"))
    if raw is None or raw < 0:
        return DEFAULT_INTL_SHIP_KRW
    return raw


# ------------------------------------------------- 매입가 최저가 비교 · 해외배송비 추정
_URL_RE = re.compile(r"https?://[^\s,;|'\"<>()\[\]{}]+", re.I)
_PRICE_META_KEYS = ("product:price:amount", "og:price:amount", "product:price")
_PRICE_META_CURRENCY = ("product:price:currency", "og:price:currency")
# 몰이 HTML 안에 심어 두는 판매가 필드 (구조화 데이터가 없을 때만 쓴다)
_SALE_PRICE_PATTERNS = (
    ("salePrice", r'"salePrice"\s*:\s*"?([\d,]{3,12})'),
    ("finalPrice", r'"finalPrice"\s*:\s*"?([\d,]{3,12})'),
    ("sellingPrice", r'"sellingPrice"\s*:\s*"?([\d,]{3,12})'),
    ("discountedPrice", r'"discountedPrice"\s*:\s*"?([\d,]{3,12})'),
    ("customerPrice", r'"customerPrice"\s*:\s*"?([\d,]{3,12})'),
)
# 시트 '마진 리스팅' K열(해외배송비)에 새 행마다 깔려 있는 템플릿 기본값.
# 이 값이 그대로 내려오면 '사용자가 책정한 값'이 아니라 일괄 기본값으로 보고 KSE 청구 기준으로 보정한다.
SHEET_DEFAULT_SHIP_KRW = 7636

# ------------------------------------------------- KSE 일본 배송 원가 (2026-10 실청구서 기준)
# 출처: downloads/261001-261031_(quf8917)_빙고_청구서.xlsx 총 156건 전수 집계.
# 국제배송비 = 엔화 요율 × 환율 + 수출목록변환 수수료(건당 165원).
KSE_EXPORT_FEE_KRW = 165        # 수출목록변환 수수료 (공급가 150 + 부가세 15, 전건 동일)
KSE_DEFAULT_RATE = 8.32         # rate를 못 받았을 때 기준 환율(2026-12)

# (엔화 요율, 구간, 상품명 키워드) — 위에서부터 먼저 맞는 규칙을 쓴다.
# 0.1kg 330엔(KSE Light, 66건) · 0.25kg 360엔(Light, 1건) · 0.25kg 525엔(44건)
# 0.5kg 590엔(19건) · 0.75kg 680엔(19건) · 1.0kg 720엔 · 1.25kg 760엔 · 1.5kg 810엔 · 2.0kg 910엔
# 순서 주의: '마스크 핏 쿠션'처럼 스킨케어 키워드(마스크)와 메이크업 키워드(쿠션)가 같이 든
# 이름이 스킨케어로 먼저 빠지지 않도록, 제품 형태가 분명한 소형 화장품(쿠션·하이라이터·섀도 등)과
# KSE Light 단품(립·틴트·아이라이너·브로우 등)을 스킨케어보다 위에 둔다.
KSE_LIGHT_JPY = 330             # KSE Light(NEKOPOS) 0.1kg — 손바닥만 한 단품
_KSE_SHIP_TIERS = (
    (910, "2.0kg 의류·대형", ("아우터", "재킷", "자켓", "코트", "맨투맨", "후드", "니트", "가디건",
                          "원피스", "셔츠", "팬츠", "가방", "신발", "대형", "점보", "jumbo")),
    (680, "0.75kg 대용량·세트", ("대용량", "세트", "기획", "1+1", "2개", "3개", "2입", "3입",
                             "패드", "박스", "선물세트", "멀티", "리필", "텀블러", "보온병",
                              "머그", "컵")),
    (KSE_LIGHT_JPY, "KSE Light 0.1kg", ("립", "틴트", "글로스", "아이라이너", "라이너", "마스카라",
                                       "브로우", "아이브로우", "미니", "시트마스크", "패치", "퍼프")),
    (525, "0.25kg 소형 화장품", ("쿠션", "컨실러", "하이라이터", "블러셔", "치크", "팔레트", "섀도",
                             "아이섀도", "스틱", "파우더", "펜슬", "네일", "매니큐어")),
    (590, "0.5kg 스킨케어", ("스킨", "로션", "크림", "세럼", "앰플", "토너", "에센스", "미스트",
                          "클렌징", "폼", "샴푸", "바디", "핸드", "마스크", "팩", "선크림", "선케어",
                          "오일", "워시", "헤어", "향수", "파운데", "비비", "프라이머")),
)
# 키워드를 못 알아볼 때는 가장 흔한 일반 구간(0.5kg)으로 잡아 마진을 낙관적으로 보지 않게 한다.
DEFAULT_KSE_TIER_JPY = 590


def parse_urls(*values):
    """문자열·리스트 어디에 있든 URL만 뽑아 순서대로 중복 없이 최대 2개.

    시트 H열(상품 URL)·Q열(URL원본)·Y열(비교 URL)에 줄바꿈·공백·쉼표로
    URL이 2개 붙어 있어도 각각을 따로 꺼낸다.
    """
    out = []
    for v in values:
        if isinstance(v, (list, tuple, set)):
            out.extend(parse_urls(*list(v)))
            continue
        for raw in _URL_RE.findall(str(v or "")):
            u = raw.rstrip(".,;:)]}>\"'")
            if u and u not in out:
                out.append(u)
    return out[:MAX_LISTING_URLS]


def extract_listing_urls(listing):
    """웹훅 JSON(listing)의 URL 필드 전부에서 매입처 URL을 1~2개 모은다."""
    if not isinstance(listing, dict):
        return []
    vals = [v for k, v in listing.items() if "url" in str(k).lower() and v]
    return parse_urls(*vals)


def kse_ship_krw(jpy, rate=None):
    """KSE 요율(엔) → 국제배송비(원). 엔화 요율 × 환율 + 수출목록변환 수수료 165원.

    2026-10 실청구서 예: Light 0.1kg 330엔 → 330×8.32+165 = 2,911원,
    0.5kg 590엔 → 5,074원, 0.75kg 680엔 → 5,823원, 2.0kg 910엔 → 7,736원.
    """
    rate = rate or KSE_DEFAULT_RATE
    return int(round(float(jpy) * float(rate) + KSE_EXPORT_FEE_KRW))


def estimate_intl_shipping(name, rate=None):
    """상품명 키워드로 KSE 청구 기준 국제배송비(원)를 추정. 못 알아보면 0.5kg(약 5,074원).

    근거는 2026-10 KSE 실청구서 156건을 구간별로 집계한 요율표다(위 _KSE_SHIP_TIERS).
    시트 K열(예상 해외배송비)이 비어 있거나 0일 때, 또는 K열이 템플릿 기본값(7,636원)일 때 쓴다.
    알림에는 '(추정)' / '(KSE추정)'으로 기준을 밝힌다.
    """
    s = str(name or "").lower()
    for jpy, _, keys in _KSE_SHIP_TIERS:
        if any(k in s for k in keys):
            return kse_ship_krw(jpy, rate)
    return kse_ship_krw(DEFAULT_KSE_TIER_JPY, rate)


def _live_timeout():
    try:
        return max(1.0, float(env("LIVE_PRICE_TIMEOUT", str(LIVE_PRICE_TIMEOUT)) or LIVE_PRICE_TIMEOUT))
    except ValueError:
        return LIVE_PRICE_TIMEOUT


def _price_num(v):
    n = _num(str(v).replace(" ", "").replace(",", ""))
    return n if n and n > 0 else None


def _collect_jsonld(node, out, depth=0):
    """JSON-LD 안의 (price, priceCurrency) 쌍을 모은다 (offers 가 중첩·배열이어도)."""
    if depth > 6:
        return
    if isinstance(node, dict):
        price = node.get("price")
        if price in (None, ""):
            price = node.get("lowPrice")
        cur = node.get("priceCurrency") or ""
        if price not in (None, ""):
            out.append((price, str(cur).upper(), "JSON-LD"))
        for v in node.values():
            _collect_jsonld(v, out, depth + 1)
    elif isinstance(node, (list, tuple)):
        for v in node:
            _collect_jsonld(v, out, depth + 1)


def _meta_tags(html_text):
    tags = {}
    for attrs in re.findall(r"<meta\s+([^>]*?)/?>", html_text, re.I):
        d = {k.lower(): v for k, v in re.findall(r"([\w:.-]+)\s*=\s*[\"']([^\"']*)[\"']", attrs)}
        key = (d.get("property") or d.get("name") or "").strip().lower()
        if key and key not in tags:
            tags[key] = d.get("content", "")
    return tags


def extract_page_price(html_text):
    """상품 페이지 HTML → (가격, 통화, 근거) 후보 중 최저값. 못 찾으면 None.

    JSON-LD → meta(product:price:amount) → 몰 내장 판매가 필드 순으로 본다.
    """
    text = html_text or ""
    cands = []
    for block in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
                            text, re.I | re.S):
        try:
            _collect_jsonld(json.loads(block.strip()), cands)
        except (ValueError, TypeError):
            continue
    meta = _meta_tags(text)
    for key in _PRICE_META_KEYS:
        if meta.get(key):
            cur = next((meta[c] for c in _PRICE_META_CURRENCY if meta.get(c)), "")
            cands.append((meta[key], str(cur).upper(), "meta"))
    if not cands:
        for label, pattern in _SALE_PRICE_PATTERNS:
            m = re.search(pattern, text, re.I)
            if m:
                cands.append((m.group(1), "", label))
                break
    best = None
    for raw, cur, src in cands:
        n = _price_num(str(raw).replace("원", "").replace("¥", ""))
        if n is None or not (100 <= n <= 5_000_000):
            continue
        if cur not in ("", "KRW", "JPY", "원"):
            continue
        if best is None or n < best[0]:
            best = (n, cur or "KRW", src)
    return best


def fetch_live_price(url, rate=None, timeout=None):
    """매입처 URL 의 현재 판매가를 원화로 읽는다. → (가격|None, 상태)

    해외 IP(GitHub Actions)에서는 몰이 403·418·429로 막는 일이 흔하다.
    실패해도 예외를 올리지 않고 상태만 돌려줘 알림 자체는 계속 나가게 한다.
    """
    if not url:
        return None, "URL없음"
    timeout = timeout or _live_timeout()
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
        "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read(600_000)
            charset = r.headers.get_content_charset() or "utf-8"
        page = raw.decode(charset, "ignore")
    except urllib.error.HTTPError as e:
        return None, f"차단({e.code})" if e.code in (401, 403, 418, 429) else f"실패({e.code})"
    except Exception as e:  # 타임아웃·DNS·TLS 등
        timed_out = isinstance(e, (TimeoutError, socket.timeout)) or \
            isinstance(getattr(e, "reason", None), (TimeoutError, socket.timeout))
        return None, "타임아웃" if timed_out else "실패"
    found = extract_page_price(page)
    if not found:
        return None, "파싱실패"
    price, cur, _ = found
    if cur == "JPY":
        price = price * (rate or fetch_jpy_krw_rate())
    return int(round(price)), "ok"


def naver_query(text, limit=80):
    """네이버 쇼핑 검색어: 대괄호·수량/용량 토큰을 덜어 브랜드+상품명만 남긴다."""
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)|【[^】]*】", " ", str(text or ""))
    s = re.sub(r"\d+(?:\.\d+)?\s*(?:ml|mL|g|kg|매|개|입|종|호|정|장|팩|세트|colors?|호수)", " ", s)
    s = re.sub(r"[^0-9A-Za-z가-힣\s]+", " ", s)
    tokens = [t for t in s.split() if len(t) > 1]
    return " ".join(tokens)[:limit].strip()


def _relevant_naver_item(title, query):
    plain = re.sub(r"<[^>]+>", "", str(title or ""))
    tokens = [t for t in str(query or "").split() if len(t) > 1]
    if not tokens:
        return False
    need = min(2, len(tokens))
    return sum(1 for t in tokens if t in plain) >= need


def naver_lowest_price(query, timeout=None):
    """네이버 쇼핑 최저가 → (가격|None, 상태).

    1) 공식 검색 API(NAVER_CLIENT_ID·NAVER_CLIENT_SECRET)가 있으면 그것부터.
       ※ 네이버 개발자센터의 '쇼핑' 검색 API는 2026-07-31 종료 예정/종료 안내가 있어
          404(SE05)가 오면 종료로 보고 폴백으로 넘어간다.
    2) 키가 없거나 공식 API가 막히면 쇼핑 검색 JSON(키 없이)을 한 번만 시도한다.
       클라우드 IP에서는 418로 막히는 경우가 많아, 실패하면 '차단(418)'으로 남기고 넘어간다.
    """
    q = str(query or "").strip()
    if not q:
        return None, "검색어없음"
    timeout = timeout or _live_timeout()
    cid, sec = env("NAVER_CLIENT_ID"), env("NAVER_CLIENT_SECRET")
    status = "미설정"
    if cid and sec:
        url = NAVER_SHOP_API + "?" + urllib.parse.urlencode(
            {"query": q[:80], "display": 20, "sort": "asc", "exclude": "used:rental:cbshop"})
        req = urllib.request.Request(url, headers={
            "X-Naver-Client-Id": cid, "X-Naver-Client-Secret": sec,
            "User-Agent": "qoo10-order-alert/1.3"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = json.loads(r.read().decode("utf-8"))
            prices = []
            for it in data.get("items") or []:
                n = _price_num(it.get("lprice"))
                if n and _relevant_naver_item(it.get("title"), q):
                    prices.append(int(n))
            if prices:
                return min(prices), "ok"
            status = "결과없음"
        except urllib.error.HTTPError as e:
            status = f"API오류({e.code})"
        except Exception:
            status = "API실패"
    if env("NAVER_SCRAPE_FALLBACK", "1") == "0":
        return None, status
    try:
        url = NAVER_SHOP_JSON + "?" + urllib.parse.urlencode({"query": q[:80], "sort": "price_asc"})
        req = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
                          "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "ko-KR,ko;q=0.9",
            "Referer": "https://search.shopping.naver.com/",
        })
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read().decode("utf-8"))
        products = ((data.get("shoppingResult") or {}).get("products")) or data.get("products") or []
        prices = []
        for p in products:
            item = p.get("item") if isinstance(p, dict) and isinstance(p.get("item"), dict) else p
            if not isinstance(item, dict):
                continue
            n = _price_num(item.get("price") or item.get("lowPrice"))
            if n and _relevant_naver_item(item.get("productTitle") or item.get("title"), q):
                prices.append(int(n))
        if prices:
            return min(prices), "ok"
        if status == "미설정":
            status = "결과없음"
    except urllib.error.HTTPError as e:
        if status == "미설정":
            status = f"차단({e.code})" if e.code in (401, 403, 418, 429) else f"실패({e.code})"
    except Exception:
        if status == "미설정":
            status = "실패"
    return None, status


def _safe_live(fetcher, url):
    try:
        return fetcher(url)
    except Exception:
        return None, "실패"


def _safe_naver(fetcher, query):
    try:
        return fetcher(query)
    except Exception:
        return None, "실패"


def _sane_live_price(price, sheet_buy):
    """실시간으로 읽은 값이 매입가로 믿을 만한지.

    시트 매입가의 절반보다 싸면 다른 옵션·다른 상품을 잘못 집었을 가능성이 커서 버린다
    (잘못 낮은 매입가는 마진을 부풀려 발주 판단을 망친다).
    """
    if not price or price < 500 or price > 2_000_000:
        return False
    if sheet_buy and price < sheet_buy * 0.5:
        return False
    return True


def resolve_pricing(o, listing, rate, live_fetcher=None, naver_fetcher=None):
    """시트 매입가 · 매입처 URL 실시간가(최대 2개) · 네이버 최저가 중 최저 유효가를 채택.

    반환: {"buy_krw": int, "basis": "최저 매입가: … (시트 기준 · URL1 차단(403) · 네이버 미설정)",
            "sheet_buy_krw": int|None} / 매입가를 하나도 못 잡으면 None
    매입가 조회는 알림을 보내는 순간에만 돌고(5분 크론 전체 호출 없음), 실패해도 예외를 올리지 않는다.
    """
    if not isinstance(listing, dict):
        return None
    sheet = _num(field(listing, "buy_krw", "buyKrw", "price_krw"))
    sheet = int(sheet) if sheet and sheet > 0 else None
    cands = []
    notes = []
    if sheet:
        cands.append((sheet, "시트"))
    if env("PRICE_LOOKUP", "1") != "0":
        urls = extract_listing_urls(listing)
        live_fetcher = live_fetcher or (lambda u: fetch_live_price(u, rate))
        naver_fetcher = naver_fetcher or naver_lowest_price
        query = naver_query(field(listing, "ko_title", "title_ko", "title"))
        results = {}
        with ThreadPoolExecutor(max_workers=MAX_LISTING_URLS + 1) as pool:
            jobs = {pool.submit(_safe_live, live_fetcher, u): f"URL{i}"
                    for i, u in enumerate(urls, 1)}
            if query:
                jobs[pool.submit(_safe_naver, naver_fetcher, query)] = "네이버"
            for fut, label in jobs.items():
                results[label] = fut.result()
        for label in ("URL1", "URL2"):
            if label not in results:
                continue
            price, status = results[label]
            if price and _sane_live_price(price, sheet):
                cands.append((int(price), f"{label} 실시간"))
            elif price:
                notes.append(f"{label} 무시(급락)")
            else:
                notes.append(f"{label} {status}")
        if "네이버" not in results:
            notes.append("네이버 검색어없음")
        else:
            price, status = results["네이버"]
            if price and _sane_live_price(price, sheet):
                cands.append((int(price), "네이버 최저가"))
            elif price:
                notes.append("네이버 무시(급락)")
            else:
                notes.append(f"네이버 {status}")
    if not cands:
        return None
    best_price, best_label = min(cands, key=lambda c: c[0])
    head = "시트 기준" if best_label == "시트" else f"{best_label} 기준"
    parts = [head]
    parts += [f"{lbl} {p:,.0f}" for p, lbl in cands if lbl != best_label]
    parts += notes
    return {"buy_krw": best_price, "sheet_buy_krw": sheet,
            "basis": f"최저 매입가: {best_price:,.0f}원 (" + " · ".join(parts) + ")"}


def _sheet_ship_is_template_default(value):
    """K열 값이 시트 템플릿 일괄 기본값(7,636원)인지. 사용자가 직접 넣은 다른 값은 건드리지 않는다."""
    return value is not None and abs(float(value) - SHEET_DEFAULT_SHIP_KRW) < 1


def enrich_listing(o, listing, rate=None):
    """시트 예상 해외배송비(K열)를 상품명 기반 KSE 청구 기준 추정으로 보정한다.

    - K열이 비었거나 0        → 추정치로 채운다            (알림 '(추정)')
    - K열이 7,636원(템플릿 기본값) → 추정치로 보정한다         (알림 '(KSE추정)')
    - 그 밖의 값(사용자가 직접 책정) → 시트 값을 그대로 쓴다
    추정은 KSE 실청구서 요율(엔) × 환율 + 수출목록변환 165원으로 계산한다.
    """
    if not isinstance(listing, dict):
        return listing
    out = dict(listing)
    cur = _intl_ship_krw(out)
    if cur > 0 and not _sheet_ship_is_template_default(cur):
        return out
    name = " ".join(str(x) for x in (
        field(out, "ko_title", "title_ko"), field(out, "ja_title"),
        field(o, "itemTitle", "ItemTitle", "itemName", "ItemName")) if x)
    est = estimate_intl_shipping(name, rate)
    if est and est > 0:
        if cur > 0:                     # 7,636원 템플릿 기본값을 KSE 추정치로 교체
            out["shipping_sheet_krw"] = cur
            out["shipping_note"] = "KSE추정"
        else:
            out["shipping_note"] = "추정"
        out["shipping_krw"] = est
        out["shipping_estimated"] = True
    return out


def prepare_listing(o, listing, rate):
    """알림 카드에 쓸 (보강된 listing, 최저가 pricing) 한 쌍."""
    if not isinstance(listing, dict):
        return listing, None
    return enrich_listing(o, listing, rate), resolve_pricing(o, listing, rate)


def _item_jpy(o):
    """물건 대금(엔). Qoo10 total = 단가×수량 − 판매자 할인 이고, 고객 배송비는 별도다."""
    return _num(field(o, "total", "Total", "orderPrice", "OrderPrice",
                      "paymentAmount", "PaymentAmount",
                      "totalPrice", "TotalPrice", "claimPrice", "ClaimPrice"))


def _customer_ship_jpy(o):
    """고객이 결제한 배송비(엔). shippingRateType=Charge면 ShippingRate에 별도로 실려 온다."""
    v = _num(field(o, "ShippingRate", "shippingRate", "deliveryFee", "DeliveryFee",
                   "shippingFee", "ShippingFee", default=0))
    return v if v and v > 0 else 0.0


MEGA_COUPON_RATE = 20.0   # 메가와리 쿠폰 할인율(20%) — 셀러 10% + Qoo10 10% 부담
MEGA_COUPON_TOL = 1.0     # 단가 반올림 오차 허용(%p)
MEGA_QOO10_SHARE = 0.5    # 메가와리 할인액 중 Qoo10 부담·보전 비율(나머지 50%가 셀러 실부담)


def coupon_info(o):
    """쿠폰·할인 내역 → dict (사용 여부 판별용).

    실측(2026-12-01, 75일 779건 · 같은 상품 안에서 20% 할인/무할인 주문이 섞임):
    - `discount` = **구매자가 적용한 메가와리 20% 쿠폰 할인액**. 상품 단위 고정 할인이
      아니라 주문마다 붙었다 빠지므로(동일 상품·옵션에 20% 61건 / 0% 10건) 쿠폰이다.
      메가와리 기간(11-20~)에만 20.0%로 나타나고, 그 전에는 0 또는 판매자 10% 할인이었다.
    - `total` = `orderPrice × orderQty − discount` → 쿠폰 할인은 이미 total에 반영된다.
    - `Cart_Discount_Qoo10` = 큐텐 부담 카트쿠폰. `total`에서 차감되지 않아 셀러 수취액에
      영향이 없다(구매자 결제액에서만 빠진다).
    - `Cart_Discount_Seller`/`SellerDiscount` = 판매자 부담 쿠폰·할인. 실측 전건 0.
    - 셀러 분담금(20% 중 10%)은 API 필드로 내려오지 않는다 → 할인액의 절반으로 추정 표기.
    - 보전분 실측(2026-12-05 QSM 精算内訳, 12-05 주문 20건 전수): 메가와리 쿠폰 주문은
      `販売店負担割引金額`=할인액의 50%, `Qoo10負担割引金額`=50%, 그리고 `メガプロモーション補償金`에
      할인액의 50%가 그대로 내려온다. 정산금액 = 商品決済金 − Qoo10サービス利用料 + メガプロモーション補償金
      (예: 주문 1253052775 정가 3,498 · 할인 700 · 셀러부담 350 · Qoo10부담 350 · 보전 350 →
       2,798 − 98 + 350 = 3,050). 즉 셀러 실부담은 10%이고 나머지 10%는 Qoo10이 되돌려 준다.
    """
    price = _num(field(o, "orderPrice", "OrderPrice"))
    qty = _num(field(o, "orderQty", "OrderQty", "qty", "Qty", "quantity", "Quantity", default=1))
    qty = qty if qty and qty > 0 else 1
    base = (price or 0) * qty
    disc = _num(field(o, "discount", "Discount", default=0)) or 0.0
    q10 = _num(field(o, "Cart_Discount_Qoo10", "CartDiscountQoo10", default=0)) or 0.0
    shop_coupon = (_num(field(o, "Cart_Discount_Seller", "CartDiscountSeller", default=0)) or 0.0)
    shop_discount = _num(field(o, "SellerDiscount", default=0)) or 0.0
    pct = (disc / base * 100) if base > 0 else 0.0
    mega = disc > 0 and abs(pct - MEGA_COUPON_RATE) <= MEGA_COUPON_TOL
    comp = disc * MEGA_QOO10_SHARE if mega else 0.0   # Qoo10 보전분(정산에 가산)
    return {"base": base, "discount": disc, "pct": pct, "mega": mega, "comp": comp,
            "qoo10_coupon": q10, "shop_coupon": shop_coupon + shop_discount}


def coupon_line(o):
    """카드용 쿠폰 줄. 메가와리 쿠폰 사용 여부를 맨 앞에 둔다.

    사용: `🎟 메가와리 쿠폰 -¥700 (20% · 셀러 350 / Qoo10보전 350)`
          → 순마진에는 Qoo10 보전분(350)이 더해진다(margin_line).
    미사용: `🎟 메가와리 쿠폰 미사용` (다른 할인이 있으면 뒤에 덧붙인다)
    API가 쿠폰 종류를 따로 주지 않으므로, 할인액이 판매가의 20%인지를 근거로 판별한다.
    """
    info = coupon_info(o)
    if not info["base"] or info["base"] <= 0:
        return ""
    parts = []
    if info["mega"]:
        share = info["discount"] / 2
        parts.append(f"🎟 메가와리 쿠폰 -¥{info['discount']:,.0f}"
                     f" ({info['pct']:.0f}% · 셀러 {share:,.0f} / Qoo10보전 {share:,.0f})")
    elif info["discount"] > 0:
        parts.append(f"🎟 메가와리 쿠폰 미사용 (다른 할인 -¥{info['discount']:,.0f}"
                     f" {info['pct']:.0f}%)")
    else:
        parts.append("🎟 메가와리 쿠폰 미사용 (정가 결제)")
    if info["qoo10_coupon"] > 0:
        parts.append(f"큐텐쿠폰 -¥{info['qoo10_coupon']:,.0f}(셀러부담 없음)")
    if info["shop_coupon"] > 0:
        parts.append(f"샵쿠폰 -¥{info['shop_coupon']:,.0f}")
    return " · ".join(parts)


def margin_line(o, listing, rate, pricing=None):
    """예상정산 · 내 비용 · 순마진 3줄 + 광고 참고마진 1줄 (매입가·주문 엔화 금액이 있을 때만).

    매입가는 pricing(최저가 비교 결과)이 있으면 그것을, 없으면 시트 매입가를 쓴다.
    정산 기준(2026-12-12 QSM 精算管理 43건 실측으로 정정):
      정산 = (물건 대금 × (1 − 이용료율) + 고객 결제 배송비 × 0.90 + 보전) × 환율
    - 이용료(`fee`)는 **물건 대금에만** 부과된다. QSM 실측 이용료는 12.0~13.5%(외부광고
      유입은 +1%p)이고, 그 안에 외부광고 1%가 이미 포함돼 있다.
    - 고객이 낸 배송비(ShippingRate)는 상품 대금과 분리 정산되며 **10.0%만** 떼인다
      (590·680·720·910·1,170엔 전건 10%).
    - 물건 대금 total은 고객 배송비를 포함하지 않는다(Qoo10 total = 단가×수량 − 할인).

    한 줄에 괄호로 몰아넣으면 눈에 안 들어와서 세 줄로 나눈다.
    1줄 = 고객이 낸 돈(물건 + 고객 배송비)에서 수수료를 뗀 정산금액 (+ 메가와리 Qoo10 보전분)
    2줄 = 내가 쓴 돈(매입가×수량 + 국제배송비 1회 — 합포장 기준)
    3줄 = 그 차액(순마진)과 정산금액 대비 마진율
    국제배송비를 반영하지 못한 경우(0원)에는 '순마진'이라 쓰지 않고
    '해외배송비 제외 마진'으로 표기해 흑자 오인을 막는다.
    4줄 = 스마트세일즈 5%가 **별도로** 붙었을 때의 참고 마진.
    스마트세일즈 5%는 정산 시 E항목으로 따로 차감되므로 순마진에서 total×5%×환율만큼
    더 뺀 '가정' 값이다. 외부광고 1%는 이용료에 이미 포함돼 있어 다시 빼지 않는다
    (예전 4줄의 '5%+외부1%=6%' 이중 차감은 흑자 건을 적자로 보이게 했다).
    """
    if not listing:
        return ""
    buy_krw = _num((pricing or {}).get("buy_krw")) if pricing else None
    if not buy_krw or buy_krw <= 0:
        buy_krw = _num(field(listing, "buy_krw", "buyKrw"))
    item_jpy = _item_jpy(o)
    if not buy_krw or buy_krw <= 0 or not item_jpy or item_jpy <= 0:
        return ""
    qty = _num(field(o, "orderQty", "OrderQty", "qty", "Qty",
                     "quantity", "Quantity", default=1))
    qty = qty if qty and qty > 0 else 1
    rate = rate or fetch_jpy_krw_rate()
    fee = _fee_rate(listing)
    ship_jpy = _customer_ship_jpy(o)          # 고객이 낸 배송비 (수량 합계 금액)
    paid_jpy = item_jpy + ship_jpy            # 정산 기준 금액
    # 메가와리 20% 쿠폰은 할인액 전액이 셀러 부담이 아니다. Qoo10이 절반을 보전해 준다
    # (2026-12-05 QSM 精算内訳 실측: 割引 700 → 셀러부담 350 · Qoo10부담 350 ·
    #  메가프로モーション補償金 350, 정산 = 商品決済金 − 이용료 + 보전).
    # 보전금은 이용료 부과 대상이 아니므로 수수료를 뗀 뒤에 더한다.
    comp_jpy = float(coupon_info(o).get("comp") or 0.0)
    # 국제배송비는 수량과 무관하게 주문당 1회만 뺀다(합포장 기준).
    # KSE 라이트는 1kg·두께 3cm까지 한 건으로 붙고, 같은 주문의 2~3개는 한 상자로 나가기 때문.
    # 아우터·텀블러·세트처럼 부피가 큰 상품을 여러 개 사는 주문은 한 상자로 안 들어가므로,
    # 그때는 시트 K열에 그 상품의 실제 배송비를 직접 넣어 두면 시트 값이 우선한다(템플릿값 7,636원만 보정).
    ship_krw = _intl_ship_krw(listing)
    # 이용료는 물건 대금에만, 고객 배송비는 10%만 뗀다(QSM 실측).
    fee_item_jpy = item_jpy * fee
    fee_ship_jpy = ship_jpy * CUSTOMER_SHIP_FEE_RATE
    settle = (item_jpy * (1 - fee)
              + ship_jpy * (1 - CUSTOMER_SHIP_FEE_RATE)
              + comp_jpy) * rate
    buy_total = buy_krw * qty                  # 내 구매금액 (수량 합계)
    total_cost = buy_total + ship_krw          # 내 비용 = 구매 + 국제배송
    margin = settle - total_cost
    fee_pct = f"{fee * 100:.2f}".rstrip("0").rstrip(".")
    base = (f"물건 ¥{item_jpy:,.0f}" + (f"+배송 ¥{ship_jpy:,.0f}" if ship_jpy > 0 else "")
            + (f"+보전 ¥{comp_jpy:,.0f}" if comp_jpy > 0 else ""))

    # 1줄: 고객 배송비 포함 정산금액, 수수료를 떼고 나서 얼마 들어오는지
    fee_krw = (fee_item_jpy + fee_ship_jpy) * rate
    if ship_jpy > 0:
        fee_txt = (f"수수료 물건 {fee_pct}%+배송 "
                   f"{CUSTOMER_SHIP_FEE_RATE * 100:g}% -{fee_krw:,.0f}원")
    else:
        fee_txt = f"수수료 {fee_pct}% -{fee_krw:,.0f}원"
    line1 = (f"💵 예상정산: {settle:,.0f}원 ({base} · {fee_txt} · 환율 {rate:.2f})")

    # 2줄: 내가 쓴 돈 (구매금액 + 국제배송비)
    buy_txt = (f"구매 {buy_total:,.0f}원({buy_krw:,.0f}×{qty:g})" if qty >= 2
               else f"구매 {buy_total:,.0f}원")
    if ship_krw > 0:
        marks = []
        if listing.get("shipping_estimated"):
            marks.append(listing.get("shipping_note") or "추정")
        if qty >= 2:
            marks.append("합포장 1회")
        ship_txt = (f"국제배송 {ship_krw:,.0f}원"
                    + (f"({'·'.join(marks)})" if marks else ""))
    else:
        ship_txt = "국제배송 미입력"
    line2 = f"🧾 내 비용: {total_cost:,.0f}원 ({buy_txt} + {ship_txt})"

    # 3줄: 차액 순마진과 마진율 (정산금액 = 고객이 낸 돈 기준)
    label = "순마진" if ship_krw > 0 else "해외배송비 제외 마진"
    pct = (margin / ((paid_jpy + comp_jpy) * rate) * 100) if paid_jpy and rate else 0.0
    if margin >= 0:
        line3 = f"📈 {label}: +{margin:,.0f}원 ({pct:.1f}%)"
    else:
        line3 = f"📉 {label}: {margin:,.0f}원 ({pct:.1f}%)"
    # 시트가 직접 계산해 내려준 마진(해외배송비·부가세 환급까지 반영)이 있으면 함께 표기
    sheet_margin = _num(field(listing, "margin_krw", "MarginKrw",
                              "final_margin_krw", "FinalMarginKrw", default=None))
    if sheet_margin is not None:
        line3 += f" · 시트 {sheet_margin:,.0f}원"

    # 4줄: 스마트세일즈 5%가 별도로 붙었을 때의 참고 마진
    # 스마트세일즈는 상품 결제금액(total = item_jpy, 고객 배송비 제외) 기준으로 부과되고
    # 정산 시 E항목으로 따로 차감된다. 광고 유입 여부는 API로 알 수 없어 '발생하면' 기준으로 병기한다.
    # 외부광고 1%는 이용료(12~13.5%)에 이미 포함되어 있으므로 여기서 또 빼지 않는다(이중 차감 금지).
    ad_fee_krw = item_jpy * SMART_SALES_RATE * rate
    ad_margin = margin - ad_fee_krw
    line4 = f"📣 스마트세일즈5% 별도 시 약 {ad_margin:+,.0f}원"
    marks = []
    if ad_margin < 0:
        marks.append("적자")
    if ship_krw <= 0:
        marks.append("해외배송비 제외")
    if marks:
        line4 += f" ({' · '.join(marks)})"
    return "\n".join([line1, line2, line3, line4])


def link_line(o, listing, title_ko=""):
    """긴 URL을 그대로 노출하지 않고 한 줄 하이퍼링크로 정리.

    매입처 URL이 2개(시트 H/Q + Y 비교URL)면 둘 다 '매입처 · 비교매입처'로 건다.
    """
    parts = []
    urls = extract_listing_urls(listing) if listing else []
    for idx, url in enumerate(urls):
        mall = detect_mall(url)
        buy_krw = _num(listing.get("buy_krw"))
        price = f" · {buy_krw:,.0f}원" if (idx == 0 and buy_krw and buy_krw > 0) else ""
        name = "매입처" if idx == 0 else "비교매입처"
        label = f"{name}({mall}{price})" if mall or price else name
        parts.append(f'<a href="{esc_attr(url)}">{esc(label)}</a>')
    title = str(field(o, "itemTitle", "ItemTitle") or "").strip()
    query = (listing.get("ko_title") if listing else "") or title_ko or title
    if query:
        url = "https://search.shopping.naver.com/search/all?query=" + urllib.parse.quote(str(query)[:60])
        parts.append(f'<a href="{esc_attr(url)}">최저가</a>')
    code = str(field(o, "itemCode", "ItemCode") or "").strip()
    if code:
        url = f"https://www.qoo10.jp/gmkt.inc/Goods/Goods.aspx?goodscode={urllib.parse.quote(code)}"
        parts.append(f'<a href="{esc_attr(url)}">큐텐상품</a>')
    return ("🔗 " + " · ".join(parts)) if parts else ""


def seller_item_code(o, listing=None):
    """판매자상품코드(셀러가 직접 붙인 관리코드, 예: `z0505`).

    출처 1순위: `ShippingBasic.GetShippingInfo_v2`의 `sellerItemCode`(공식 스펙 필드).
    비어 있으면 시트 웹훅 listing의 `seller_code`(마진 리스팅 A열)를 쓴다 —
    웹훅이 아직 `seller_code`를 안 내려주면 빈 문자열이 되어 표시하지 않는다.
    """
    code = str(field(o, "sellerItemCode", "SellerItemCode", "sellerCode", "SellerCode",
                     default="") or "").strip()
    if not code and isinstance(listing, dict):
        code = str(field(listing, "seller_code", "sellerCode", "sellerItemCode",
                         default="") or "").strip()
    return code


def item_codes_line(o, listing=None):
    """상품 식별 줄 — `🔖 판매자상품코드 z0505 · 상품번호 1044741588`.

    판매자상품코드는 시트·발주 대조에 바로 쓰는 값이라 상품명 아래에 둔다.
    값이 비어 있으면 그 항목만 빼서 빈칸이 남지 않게 하고, 둘 다 없으면 줄을 만들지 않는다.
    """
    parts = []
    seller = seller_item_code(o, listing)
    if seller:
        parts.append(f"판매자상품코드 {esc(seller)}")
    item_code = str(field(o, "itemCode", "ItemCode") or "").strip()
    if item_code:
        parts.append(f"상품번호 {esc(item_code)}")
    return ("🔖 " + " · ".join(parts)) if parts else ""


def _compose_order(o, header, listing, rate, title_limit, opt_limit, with_original, status_line="", pricing=None):
    title = str(field(o, "itemTitle", "ItemTitle", "itemName", "ItemName", "goodsName", "GoodsName") or "").strip()
    opt = str(field(o, "option", "Option", "optionCode", "optionName", "OptionName",
                    "itemOption", "ItemOption") or "").strip()
    qty = str(field(o, "orderQty", "OrderQty", "qty", "Qty", "quantity", "Quantity") or "").strip()
    item_jpy = _item_jpy(o)
    ship_jpy = _customer_ship_jpy(o)
    buyer = str(field(o, "buyer", "Buyer") or "").strip()
    receiver = str(field(o, "receiver", "Receiver", "receiverName", "ReceiverName") or "").strip()
    memo = str(field(o, "shippingMsg", "ShippingMsg", "deliveryMemo", "DeliveryMemo", "memo") or "").strip()
    title_ko = translate_ja_to_ko(title) if title else ""
    opt_ko = translate_ja_to_ko(opt) if opt else ""

    lines = [header, f"주문번호: {esc(field(o, 'orderNo', 'OrderNo'))}"]
    od = str(field(o, "orderDate", "OrderDate", "claimDate", "ClaimDate",
                   "cancelDate", "CancelDate") or "").strip()
    if od:
        lines.append(f"주문일시: {esc(od)}")
    if title_ko:
        lines.append(f"상품: {esc(truncate(title_ko, title_limit))}")
        if with_original and title:
            lines.append(f"상품(원문): {esc(truncate(title, title_limit))}")
    elif title:
        lines.append(f"상품: {esc(truncate(title, title_limit))}")
    if opt:
        if opt_ko:
            lines.append(f"옵션: {esc(truncate(opt_ko, opt_limit))}")
            if with_original:
                lines.append(f"옵션(원문): {esc(truncate(opt, opt_limit))}")
        else:
            lines.append(f"옵션: {esc(truncate(opt, opt_limit))}")
    cl_line = item_codes_line(o, listing)
    if cl_line:
        lines.append(cl_line)
    if qty:
        lines.append(f"수량: {esc(qty)}")
    if item_jpy:
        amount = f"¥{esc(_fmt_amount(item_jpy))}"
        if ship_jpy > 0:
            amount += f" + 배송 ¥{esc(_fmt_amount(ship_jpy))}"
        lines.append(f"금액: {amount}")
    cl = coupon_line(o)
    if cl:
        lines.append(esc(cl))
    if receiver and receiver != buyer:
        lines.append(f"수령인: {esc(receiver)}")
    if buyer:
        lines.append(f"구매자: {esc(buyer)}")
    if memo:
        lines.append(f"📝 메모: {esc(truncate(memo, 200))}")
    st = str(o.get("_status") or "")
    if status_line:
        # status_line은 원문(raw)으로 받아 여기서 한 번만 이스케이프한다 (이중 &amp; 방지)
        lines.append(esc(truncate(status_line, 200)))
    elif st:
        lines.append(f"상태: {esc(STATUS_NAMES.get(st, st))}")
    m = margin_line(o, listing, rate, pricing=pricing)
    if m:
        lines.append(m)
    if pricing and pricing.get("basis"):
        lines.append("🏷 " + esc(pricing["basis"]))
    lk = link_line(o, listing, title_ko)
    if lk:
        lines.append(lk)
    return "\n".join(lines)


def _tag_label(text, account_label=""):
    """여러 계정을 돌릴 때 어느 계정 주문인지 맨 앞에 붙인다 — `[비바글로우] …`."""
    return f"[{account_label}] {text}" if account_label else text


def format_order(o, bundle_count=0, listing=None, rate=None, limit=CAPTION_LIMIT,
                 header=None, status_line="", pricing=None, account_label=""):
    """주문 1건 카드. limit(사진 캡션 1024자)을 넘으면 제목/옵션을 줄여 사진 탈락을 막는다."""
    if header is None:
        header = (f"📮[합배송 {bundle_count}건] 🛒 Qoo10 신규 주문!"
                  if bundle_count >= 2 else "🛒 Qoo10 신규 주문!")
    header = _tag_label(header, account_label)
    if not limit:
        return _compose_order(o, header, listing, rate, None, None, True, status_line, pricing)
    plan = [(160, 100, True), (120, 80, True), (90, 60, True),
            (70, 45, False), (50, 30, False), (30, 20, False), (0, 0, False)]
    text = ""
    for title_limit, opt_limit, with_original in plan:
        text = _compose_order(o, header, listing, rate, title_limit, opt_limit, with_original,
                              status_line, pricing)
        if len(text) <= limit:
            return text
    # 그래도 길면 줄 단위로 자른다(태그가 중간에서 끊기지 않게).
    lines = text.split("\n")
    kept = []
    for line in lines:
        if len("\n".join(kept + [line])) > limit:
            break
        kept.append(line)
    if kept:
        return "\n".join(kept)
    return html_to_plain(text)[:limit]


def format_summary(new_orders, total_orders_count, bundle_lines=None, warn_nos=None, account_label=""):
    """신규 주문들을 상품·옵션별로 묶어 발주 수량을 한눈에 보기 쉽게 정리."""
    groups = {}
    order_seq = []
    for o in new_orders:
        code = str(field(o, "itemCode", "ItemCode") or "").strip()
        title = str(field(o, "itemTitle", "ItemTitle") or "").strip()
        opt = str(field(o, "option", "Option", "optionCode") or "").strip()
        key = code or title or "상품"
        if key not in groups:
            groups[key] = {"title": title, "count": 0, "qty": 0, "opts": {}, "opt_seq": [],
                           "seller": seller_item_code(o)}
            order_seq.append(key)
        g = groups[key]
        g["count"] += 1
        try:
            q = int(field(o, "orderQty", "OrderQty", default=1) or 1)
        except (TypeError, ValueError):
            q = 1
        g["qty"] += q
        if opt:
            if opt not in g["opts"]:
                g["opts"][opt] = 0
                g["opt_seq"].append(opt)
            g["opts"][opt] += q

    total_qty = sum(g["qty"] for g in groups.values())
    warn_list = warn_nos or []
    lines = [
        _tag_label(f"📦 Qoo10 신규 {len(new_orders)}건 / 발주 총 {total_qty}개 "
                   f"(미처리 {total_orders_count}건 · 주의 {len(warn_list)}건)", account_label),
        "",
    ]
    for key in order_seq:
        g = groups[key]
        title_ko = translate_ja_to_ko(g["title"])
        name = title_ko or g["title"]
        mark = f" [{esc(g['seller'])}]" if g.get("seller") else ""
        lines.append(f"• {esc(truncate(name, 120))}{mark} — {g['qty']}개 발주")
        for opt in g["opt_seq"]:
            opt_ko = translate_ja_to_ko(opt)
            opt_label = opt_ko or opt
            lines.append(f"  └ {esc(truncate(opt_label, 80))}: {g['opts'][opt]}개")
    if bundle_lines:
        lines.append("")
        lines.append("📮 합배송(묶음) 있음:")
        lines.extend(bundle_lines)
    if warn_list:
        lines.append("")
        shown = ", ".join(warn_list[:10]) + (" 외" if len(warn_list) > 10 else "")
        lines.append(f"⚠️ 발송지연 주의 {len(warn_list)}건: {esc(shown)}")
    return "\n".join(lines)


# ---------------------------------------------------------------- 전송
TEXT_LIMIT = 4096
RETRYABLE_HTTP_CODES = (429, 500, 502, 503, 504)


def post(url, payload, as_json=False, max_retries=3):
    if as_json:
        data, ctype = json.dumps(payload).encode(), "application/json"
    else:
        data, ctype = urllib.parse.urlencode(payload).encode(), "application/x-www-form-urlencoded"
    for attempt in range(max_retries + 1):
        req = urllib.request.Request(url, data=data, headers={"Content-Type": ctype, "User-Agent": "qoo10-order-alert/1.1"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in RETRYABLE_HTTP_CODES or attempt >= max_retries:
                raise
            wait = min(2.0 ** attempt, 10.0)
            if e.code == 429:
                wait = 3.0
                try:
                    ra = e.headers.get("Retry-After")
                    if ra:
                        wait = float(ra)
                    else:
                        body = e.read().decode("utf-8", "ignore")
                        pj = json.loads(body)
                        wait = float((pj.get("parameters") or {}).get("retry_after") or wait)
                except Exception:
                    pass
                wait = max(1.0, min(wait, 20.0)) + 0.5
            time.sleep(wait)
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError):
            if attempt >= max_retries:
                raise
            time.sleep(min(2.0 ** attempt, 10.0))


def _split_telegram_text(text, limit=TEXT_LIMIT):
    text = str(text or "")
    if len(text) <= limit:
        return [text]
    chunks, cur = [], []
    cur_len = 0
    for line in text.split("\n"):
        if len(line) > limit:
            if cur:
                chunks.append("\n".join(cur))
                cur, cur_len = [], 0
            for i in range(0, len(line), limit):
                chunks.append(line[i : i + limit])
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


def _telegram_send(tok, chat, text, photo_url=""):
    """HTML 모드로 전송, 실패하면 태그를 벗긴 평문으로 폴백."""
    base = f"https://api.telegram.org/bot{tok}"
    photo_ok = bool(photo_url) and len(text) <= CAPTION_LIMIT
    if photo_ok:
        try:
            post(f"{base}/sendPhoto", {"chat_id": chat, "photo": photo_url,
                                       "caption": text, "parse_mode": "HTML"})
            return True
        except Exception as e:
            photo_ok = False
            diag(f"[텔레그램] sendPhoto(HTML) 실패 → 텍스트 폴백: {type(e).__name__}: {e}")
    try:
        for chunk in _split_telegram_text(text):
            post(f"{base}/sendMessage", {"chat_id": chat, "text": chunk, "parse_mode": "HTML"})
        return True
    except Exception as e:
        diag(f"[텔레그램] HTML 전송 실패 → 평문 폴백: {type(e).__name__}: {e}")
    plain = html_to_plain(text)
    if photo_ok and len(plain) <= CAPTION_LIMIT:
        try:
            post(f"{base}/sendPhoto", {"chat_id": chat, "photo": photo_url, "caption": plain})
            return True
        except Exception as e:
            diag(f"[텔레그램] sendPhoto(평문) 실패: {type(e).__name__}: {e}")
    for chunk in _split_telegram_text(plain):
        post(f"{base}/sendMessage", {"chat_id": chat, "text": chunk})
    return True


def notify(text, photo_url=""):
    sent = False
    tok, chat = env("TELEGRAM_BOT_TOKEN"), env("TELEGRAM_CHAT_ID")
    if tok and chat:
        _telegram_send(tok, chat, text, photo_url)
        time.sleep(0.3)
        sent = True
    hook = env("DISCORD_WEBHOOK_URL")
    if hook:
        plain = html_to_plain(text)
        content = f"{plain}\n{photo_url}" if photo_url else plain
        if len(content) > 1900:
            content = content[:1900] + "…"
        post(hook, {"content": content}, as_json=True)
        sent = True
    if not sent:
        plain = html_to_plain(text)
        prefix = f"[사진: {photo_url}] " if photo_url else ""
        print("[알림 채널 미설정] " + prefix + plain.replace("\n", " | "))


def fetch_item_image(sak, item_code, cache=None):
    """Qoo10 상품번호로 대표이미지 URL 조회 (캐시 사용, 실패 시 빈 문자열 반환)."""
    code = str(item_code or "").strip()
    if not code:
        return ""
    if cache is not None and code in cache:
        return cache[code]
    url = ""
    try:
        data = qapi("ItemsLookup.GetItemDetailInfo", sak, ItemCode=code)
        ro = data.get("ResultObject")
        if isinstance(ro, list) and ro:
            ro = ro[0]
        if isinstance(ro, dict):
            raw = str(field(ro, "ImageUrl", "imageUrl", "EnlargedImage1", "MainImageUrl", "ItemImageUrl") or "").strip()
            if raw:
                url = raw.split(",")[0].strip()
                if url.startswith("http://"):
                    url = "https://" + url[7:]
    except Exception:
        url = ""
    if cache is not None:
        cache[code] = url
    return url


# ---------------------------------------------------------------- 상태 저장
def _state_path():
    """상태 파일 경로. STATE_FILE 이 상대 경로면 이 스크립트 폴더 기준으로 푼다."""
    path = env("STATE_FILE", "seen_orders.json")
    return path if os.path.isabs(path) else os.path.join(BASE_DIR, path)


def load_state(path):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _read_state_file(path):
    """상태 파일을 dict로 (없거나 깨졌으면 빈 dict)."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def _write_state_file(path, state):
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False)
    os.replace(tmp, path)


def _state_for_account(path, account=None, multi=False):
    """계정 하나의 상태 조각을 읽는다.

    단일 계정 실행은 지금까지처럼 파일 전체가 그 계정 상태다(기존 파일 호환).
    다중 계정 실행은 `accounts[계정키]` 아래에 계정별로 나눠 두고, 단일 계정으로 쓰다가
    다중으로 바꾸면 1번 계정은 기존 최상위 기록을 그대로 이어받는다(중복 알림 없음).
    """
    raw = _read_state_file(path)
    if not (multi and account):
        return raw
    slices = raw.get("accounts")
    if isinstance(slices, dict):
        part = slices.get(account["key"])
        if isinstance(part, dict):
            return part
    if account.get("index") == 1 and "seen" in raw:
        return raw
    return {}


def _save_account_state(path, state, account=None, multi=False):
    """계정 상태 조각을 파일에 반영한다(다중 계정이면 계정 칸만 갈아끼운다).

    단일 계정으로 쓰던 최상위 기록은 지우지 않고 그대로 둔다 — 1번 계정이 아직 한 번도
    저장하지 않았을 때 그 기록을 이어받게 하기 위해서다(지우면 과거 주문을 잊는다).
    """
    if not (multi and account):
        _write_state_file(path, state)
        return
    raw = _read_state_file(path)
    slices = raw.get("accounts")
    slices = dict(slices) if isinstance(slices, dict) else {}
    slices[account["key"]] = {k: v for k, v in state.items() if k != "accounts"}
    raw["accounts"] = slices
    _write_state_file(path, raw)


def _cached_sak(path, account=None, multi=False):
    """저장된 판매자키와 발급 시각. (없으면 ('', ''))"""
    data = _state_for_account(path, account, multi)
    sak = _sak_unseal(data.get("_sak"), account)
    ts = data.get("_sak_ts")
    if sak:
        return sak, (ts if isinstance(ts, str) else "")
    return "", (ts if isinstance(ts, str) else "")


def _sak_key(account=None):
    """상태 파일에 담을 판매자키를 감출 키 — 저장소 Secrets에서만 나온다.

    저장소가 공개라 seen_orders.json(Actions 캐시)을 아무나 내려받을 수 있으므로
    쿠키와 같은 판매자키는 평문으로 두지 않는다. 계정별로 비밀번호가 달라 키도 계정별이다.
    """
    seed = (env("SAK_CACHE_KEY")
            or str((account or {}).get("password") or "")
            or str((account or {}).get("api_key") or "")
            or env("QOO10_PASSWORD")
            or env("QOO10_API_KEY"))
    if not seed:
        return None
    return hashlib.sha256(("qoo10-sak-cache:" + seed).encode("utf-8")).digest()


def _keystream(key, nonce, size):
    out, i = b"", 0
    while len(out) < size:
        out += hmac.new(key, nonce + i.to_bytes(4, "big"), hashlib.sha256).digest()
        i += 1
    return out[:size]


def _sak_seal(sak, account=None):
    key = _sak_key(account)
    if not key:
        return sak  # Secrets 없이 도는 로컬 실행 — 상태 파일은 .gitignore
    nonce = os.urandom(16)
    apt = bytes(a ^ b for a, b in zip(sak.encode("utf-8"), _keystream(key, nonce, len(sak))))
    return "enc:" + base64.b64encode(nonce + apt).decode("ascii")


def _sak_unseal(value, account=None):
    if not isinstance(value, str) or not value:
        return ""
    if not value.startswith("enc:"):
        return value
    key = _sak_key(account)
    if not key:
        return ""
    try:
        raw = base64.b64decode(value[4:])
        nonce, ct = raw[:16], raw[16:]
        return bytes(a ^ b for a, b in zip(ct, _keystream(key, nonce, len(ct)))).decode("utf-8")
    except (ValueError, UnicodeDecodeError):
        return ""


def _store_sak(path, sak, account=None, multi=False):
    data = dict(_state_for_account(path, account, multi))
    data["_sak"] = _sak_seal(sak, account)
    data["_sak_ts"] = datetime.now(JST).strftime("%Y-%m-%d %H:%M")
    _save_account_state(path, data, account, multi)


def _clear_sak(path, account=None, multi=False):
    data = dict(_state_for_account(path, account, multi))
    removed = data.pop("_sak", None)
    ts_removed = data.pop("_sak_ts", None)
    if removed is None and ts_removed is None:
        return
    _save_account_state(path, data, account, multi)


def save_state(path, state, account=None, multi=False):
    # 최근 2000건만 보관
    state["seen"] = state["seen"][-2000:]
    keys = set(state["seen"])
    for name in ("statuses", "dates", "claims"):
        d = state.get(name)
        if isinstance(d, dict):
            state[name] = {k: v for k, v in d.items() if k in keys}
    # 판매자키 캐시(_sak 등 실행 간 유지할 내부 값)는 기존 파일(계정 칸)에서 이어받는다
    for k, v in _state_for_account(path, account, multi).items():
        if k.startswith("_"):
            state.setdefault(k, v)
    _save_account_state(path, state, account, multi)


def log(msg):
    if not os.environ.get("GITHUB_ACTIONS"):
        print(msg)


def diag(msg):
    """실행 요약(건수만, 개인정보 없음) - GitHub Actions 로그에도 항상 남겨 동작을 확인한다."""
    print(msg)


def _parse_dt(val):
    s = str(val or "").strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d", "%Y/%m/%d %H:%M:%S", "%Y/%m/%d", "%Y%m%d"):
        try:
            return datetime.strptime(s[:19], fmt).replace(tzinfo=JST)
        except ValueError:
            continue
    return None


def _order_date(o):
    return str(field(o, "orderDate", "OrderDate", "paymentDate", "PaymentDate") or "").strip()


def _is_recent(o, now, minutes):
    dt = _parse_dt(_order_date(o))
    if dt is None:
        return False
    delta = now - dt
    return timedelta(0) <= delta <= timedelta(minutes=minutes)


def find_delay_warnings(all_orders, now_jst=None):
    """배송요청(상태 2) 중 발송예정일 임박/경과 또는 주문 후 48시간 이상 경과한 주의 건 탐지."""
    now = now_jst or datetime.now(JST)
    today_date = now.date()
    warn_nos = []
    for o in all_orders.values():
        if str(o.get("_status") or "") != "2":
            continue
        no = str(field(o, "orderNo", "OrderNo") or "").strip()
        if not no:
            continue
        est = _parse_dt(field(o, "estShippingDate", "EstShippingDate", "shippingDate", "ShippingDate"))
        if est is not None:
            if est.date() <= today_date:
                warn_nos.append(no)
            continue
        odt = _parse_dt(field(o, "orderDate", "OrderDate", "paymentDate", "PaymentDate"))
        if odt is not None and (now - odt) >= timedelta(hours=48):
            warn_nos.append(no)
    return warn_nos


# ---------------------------------------------------------------- 점검 1회
PRICING_DIAG = {}          # 실행 1회 동안의 매입가 선정 집계 (금액·상품번호 없이 건수만 — 공개 저장소 로그)


def _pricing_stat(kind):
    PRICING_DIAG[kind] = PRICING_DIAG.get(kind, 0) + 1


def pricing_for(codes, listings, rate, cache=None):
    """상품번호별 (보강된 listing, 최저가 pricing). 같은 상품이 여러 건이어도 한 번만 조회한다."""
    cache = cache if cache is not None else {}
    out = {}
    for code in {str(c or "").strip() for c in codes if str(c or "").strip()}:
        if code in cache:
            out[code] = cache[code]
            continue
        listing = listings.get(code)
        if not listing:
            continue
        enriched, pricing = prepare_listing({"itemCode": code}, listing, rate)
        cache[code] = (enriched, pricing)
        out[code] = cache[code]
        if not pricing:
            _pricing_stat("시트매입가없음")
            continue
        basis = pricing["basis"]
        if "URL1 실시간 기준" in basis or "URL2 실시간 기준" in basis:
            _pricing_stat("URL실시간")
        elif "네이버 최저가 기준" in basis:
            _pricing_stat("네이버")
        else:
            _pricing_stat("시트폴백")
        if "차단" in basis or "타임아웃" in basis or "파싱실패" in basis:
            _pricing_stat("URL막힘")
    return out


def _notify_new_orders(sak, new_orders, all_orders, account_label=""):
    # 합배송·지연 탐지는 실제 미처리(1·2) 주문만 대상으로 한다 (3~5 발송/배송완료 제외).
    pending = {no: o for no, o in all_orders.items() if str(o.get("_status") or "") in ("1", "2")}
    sorted_new = sorted(new_orders, key=lambda x: _order_date(x))
    order_bundle, bundle_lines = find_combined_map(sorted_new, pending)
    warn_nos = find_delay_warnings(pending)
    try:
        notify(format_summary(sorted_new, len(pending), bundle_lines=bundle_lines,
                              warn_nos=warn_nos, account_label=account_label))
    except Exception as e:
        diag(f"[텔레그램] 신규주문 요약 전송 실패: {type(e).__name__}: {e}")
    codes = [str(field(o, "itemCode", "ItemCode") or "").strip() for o in sorted_new]
    listings = fetch_sheet_context(codes)
    rate = fetch_jpy_krw_rate()
    # 매입가 최저가 비교·해외배송비 추정은 알림을 보내는 이 순간에만 돈다(5분 크론 전체 호출 없음)
    priced = pricing_for(codes, listings, rate)
    img_cache = {}
    sent_nos = []
    for o in sorted_new:
        no = str(field(o, "orderNo", "OrderNo"))
        item_code = str(field(o, "itemCode", "ItemCode") or "").strip()
        img_url = fetch_item_image(sak, item_code, cache=img_cache) if item_code else ""
        enriched, pricing = priced.get(item_code, (listings.get(item_code), None))
        try:
            notify(format_order(o, bundle_count=order_bundle.get(no, 0),
                                listing=enriched, rate=rate, pricing=pricing,
                                account_label=account_label),
                   photo_url=img_url)
            sent_nos.append(no)
        except Exception as e:
            diag(f"[텔레그램] 신규주문 알림 실패 (주문번호 {no}): {type(e).__name__}: {e}")
    return sent_nos


def _handle_first_run(sak, path, orders, now, account=None, multi=False, account_label=""):
    """캐시 없음: 최근 15분 주문만 실제 신규로 알리고 나머지는 기록만."""
    statuses = {no: str(o.get("_status") or "") for no, o in orders.items()}
    dates = {no: _order_date(o) for no, o in orders.items()}
    recent = sorted([o for o in orders.values() if _is_recent(o, now, FIRST_RUN_MINUTES)],
                    key=lambda x: _order_date(x))
    state = {"seen": list(orders.keys()), "statuses": statuses, "dates": dates, "claims": {}}
    if recent:
        _notify_new_orders(sak, recent, orders, account_label=account_label)
    notify(_tag_label("✅ Qoo10 주문 알림이 시작되었습니다.\n"
                      f"현재 처리 대기 주문: {len(orders)}건\n"
                      "이제부터 새 주문이 들어오면 알려드릴게요.", account_label))
    save_state(path, state, account, multi)
    log(f"[{now.strftime('%Y-%m-%d %H:%M')}] 첫 실행 - 기존 주문 {len(orders)}건 기록"
        f" / 최근 {FIRST_RUN_MINUTES}분 신규 {len(recent)}건")


def check_once(sak, _retried=False, account=None, multi=False):
    """계정 하나를 한 번 점검한다. account 를 주지 않으면 지금까지처럼 1번 계정(단일 형식)."""
    if account is None and multi:
        account = default_account()
    path = _state_path()
    tag = f"[{account['tag']}] " if (multi and account) else ""
    account_label = account_message_label(account, multi)
    PRICING_DIAG.clear()
    state = _state_for_account(path, account, multi)
    try:
        orders = fetch_orders(sak)
    except Exception as e:
        # 저장된 판매자키가 거부되면 캐시를 버리고 새 키로 1회만 다시 시도한다.
        # (fetch_orders는 알림을 보내기 전 단계라 중복 알림 위험이 없다)
        if _retried or _account_sak_from_env(account) or not _cached_sak(path, account, multi)[0]:
            raise
        diag(f"{tag}[키] 저장된 판매자키 거부({type(e).__name__}: {e}) → 새로 발급해 재시도")
        _clear_sak(path, account, multi)
        return check_once(reissue_seller_key(path, account, multi), _retried=True,
                          account=account, multi=multi)
    now = datetime.now(JST)
    now_str = now.strftime("%Y-%m-%d %H:%M")

    # seen이 없는 파일(키만 저장된 최초 실행)도 첫 실행으로 본다
    if state is None or "seen" not in state:
        _handle_first_run(sak, path, orders, now, account, multi, account_label)
        return

    # ---- 캐시 호환: seen만 있는 구버전 파일 → 현재 상태로 안전 초기화
    seen = [str(x) for x in (state.get("seen") or [])]
    seen_set = set(seen)
    statuses = state.get("statuses")
    dates = state.get("dates") if isinstance(state.get("dates"), dict) else {}
    claims = state.get("claims") if isinstance(state.get("claims"), dict) else {}
    migrated = False
    if not isinstance(statuses, dict):
        statuses = {no: str(o.get("_status") or "") for no, o in orders.items() if no in seen_set}
        for no in seen_set:
            if no not in dates and no in orders:
                dates[no] = _order_date(orders[no])
        migrated = True
    prev = {no: str(st or "") for no, st in statuses.items()}

    # 이미 발송/배송된(3~5) 건이 seen에 없더라도 신규로 알리지 않고 기록만 한다.
    # (조회 상태를 1·2 → 1~5로 넓혔으므로 과거 주문이 신규로 둔갑하는 것을 막는다)
    new_orders = []
    shadow = []
    for no, o in orders.items():
        if no in seen_set:
            continue
        if str(o.get("_status") or "") in ("1", "2"):
            new_orders.append(o)
        else:
            shadow.append(no)
    transitions = []
    for no, o in orders.items():
        cur = str(o.get("_status") or "")
        if no in seen_set and prev.get(no) == "1" and cur == "2":
            transitions.append(o)

    # ---- 취소/반품/클레임: 직전 1·2였는데 이번 조회 목록에 없는 건만 클레임 API로 확인
    gone = [no for no, st in prev.items() if st in ("1", "2") and no not in orders]
    claim_alerts = []
    if gone:
        claim_map, claim_ok = fetch_claims(sak)
        if not claim_ok:
            log(f"[{now_str}] 클레임 API 사용 불가 - 취소/반품 판정 건너뜀 ({len(gone)}건 대기)")
        else:
            overdue = timedelta(days=lookback_days() + 2)
            for no in gone:
                info = claim_map.get(no)
                if info:
                    cstat = str(info.get("status") or "")
                    if claims.get(no) != cstat and cstat:
                        claim_alerts.append((no, cstat, str(info.get("reason") or ""), info.get("order") or {}))
                        claims[no] = cstat
                    continue
                # 클레임 없음: lookback 밖으로 밀려난 건은 추적 종료 (자연 만료를 취소로 오인하지 않는다)
                d = _parse_dt(dates.get(no))
                if d is None or (now - d) > overdue:
                    statuses.pop(no, None)
                    dates.pop(no, None)
                    claims.pop(no, None)

    sent_new_nos = []
    if new_orders:
        sent_new_nos = _notify_new_orders(sak, new_orders, orders, account_label=account_label)

    failed_transitions = set()
    if transitions:
        rate = fetch_jpy_krw_rate()
        codes = [str(field(o, "itemCode", "ItemCode") or "").strip() for o in transitions]
        listings = fetch_sheet_context(codes)
        priced = pricing_for(codes, listings, rate)
        img_cache = {}
        for o in sorted(transitions, key=lambda x: _order_date(x)):
            no = str(field(o, "orderNo", "OrderNo"))
            code = str(field(o, "itemCode", "ItemCode") or "").strip()
            img_url = fetch_item_image(sak, code, cache=img_cache) if code else ""
            enriched, pricing = priced.get(code, (listings.get(code), None))
            try:
                notify(format_order(o, listing=enriched, rate=rate, pricing=pricing,
                                    header="💳 결제완료 (발주 가능!)",
                                    status_line="상태: 배송요청(신규) — 입금 확인 완료, 발주 가능",
                                    account_label=account_label),
                       photo_url=img_url)
            except Exception as e:
                failed_transitions.add(no)
                diag(f"[텔레그램] 결제완료 전환 알림 실패 (주문번호 {no}): {type(e).__name__}: {e}")

    if claim_alerts:
        rate = fetch_jpy_krw_rate()
        codes = [str(field(o, "itemCode", "ItemCode") or "")
                 for o in [orders.get(n) or r for n, _, _, r in claim_alerts]]
        listings = fetch_sheet_context(codes)
        priced = pricing_for(codes, listings, rate)
        for no, cstat, reason, raw in claim_alerts:
            o = orders.get(no) or raw or {"orderNo": no}
            line = f"클레임: {CLAIM_STATUS_NAMES.get(cstat, cstat)}"
            if reason:
                line += f" (사유: {truncate(reason, 80)})"
            code = str(field(o, "itemCode", "ItemCode") or "").strip()
            enriched, pricing = priced.get(code, (listings.get(code), None))
            try:
                notify(format_order(o, listing=enriched, rate=rate, pricing=pricing,
                                    header="❌ 주문 취소/클레임", status_line=line,
                                    account_label=account_label))
            except Exception as e:
                claims.pop(no, None)
                diag(f"[텔레그램] 클레임 알림 실패 (주문번호 {no}): {type(e).__name__}: {e}")

    # ---- 상태 갱신 및 기록
    for no, o in orders.items():
        if no in failed_transitions:
            continue
        statuses[no] = str(o.get("_status") or "")
        d = _order_date(o)
        if d:
            dates[no] = d
    for no in sent_new_nos:
        seen.append(no)
    seen.extend(shadow)
    state["seen"] = list(dict.fromkeys(seen))
    state["statuses"] = statuses
    state["dates"] = dates
    state["claims"] = claims

    # 오래되어 조회 범위를 벗어난 추적 대상 정리
    limit_dt = now - timedelta(days=lookback_days() + 2)
    for no in [n for n in statuses if n not in orders]:
        d = _parse_dt(dates.get(no))
        if d is not None and d < limit_dt and no not in claims:
            statuses.pop(no, None)
            dates.pop(no, None)
    save_state(path, state, account, multi)
    if migrated:
        log(f"[{now_str}] seen_orders.json 구버전 캐시 → 상태 {len(statuses)}건 초기화")
    counts = {str(i): 0 for i in range(1, 6)}
    for o in orders.values():
        st = str(o.get("_status") or "")
        if st in counts:
            counts[st] += 1
    claim_state = ""
    if gone:
        claim_state = " / 클레임API:" + ("ok" if claim_ok else "불가")
    diag(f"{tag}[{now_str}] 조회 {len(orders)}건 "
         f"(1:{counts['1']},2:{counts['2']},3:{counts['3']},4:{counts['4']},5:{counts['5']}) "
         f"/ 신규 {len(new_orders)} / 기록만 {len(shadow)} / 전환 {len(transitions)} "
         f"/ 클레임 {len(claim_alerts)}{claim_state}")
    # 판매자상품코드가 실제 응답에 실려 오는지 건수만 집계 (개인정보·코드값은 로그에 남기지 않음)
    code_yes = sum(1 for o in orders.values() if seller_item_code(o))
    diag(f"{tag}[코드] 판매자상품코드 있음 {code_yes} / 없음 {len(orders) - code_yes}")
    for line in PRICING_DIAG.items():
        diag(f"{tag}[매입가] {line[0]} {line[1]}건")
    if PRICING_DIAG:
        diag(f"{tag}[매입가] 위 집계는 이번 실행에서 알림을 보낸 상품 기준")


def _notify_failures(failures):
    """실패한 계정만 모아 한 번 알린다 — 정상 계정 알림은 이미 나갔다."""
    lines = ["⚠️ 큐텐 계정 조회 실패 (다른 계정 알림은 정상)"]
    for account, err in failures:
        lines.append(f"• [{esc(account['tag'])}] {esc(type(err).__name__)}: {esc(truncate(str(err), 160))}")
    try:
        notify("\n".join(lines))
    except Exception as e:
        diag(f"[텔레그램] 계정 실패 요약 전송 실패: {type(e).__name__}: {e}")


def check_all_accounts(accounts=None):
    """설정된 큐텐 계정을 한 번의 실행에서 모두 확인한다.

    한 계정의 인증·조회가 실패해도 나머지 계정 조회·알림은 계속하고, 끝에 실패 요약만 남긴다.
    계정이 1개면 지금까지와 똑같이 동작한다(상태 파일 형식·알림 문구 포함).
    """
    accounts = accounts if accounts is not None else load_accounts()
    if not accounts:
        raise RuntimeError(_missing_creds_message())
    multi = len(accounts) > 1
    failures = []
    for account in accounts:
        tag = f"[{account['tag']}] " if multi else ""
        try:
            sak = get_seller_key(account=account, multi=multi)
            check_once(sak, account=account, multi=multi)
        except Exception as e:
            failures.append((account, e))
            diag(f"{tag}조회 실패: {type(e).__name__}: {e}")
            continue
    if failures:
        _notify_failures(failures)
    if failures and not multi:
        # 계정이 하나뿐이면 지금까지처럼 실패를 그대로 올린다(Actions 실행 실패·로그·경고 확인).
        raise failures[0][1]
    return failures


def probe_claims(sak):
    """배송/클레임 API 파라미터 동작 확인 (건수만 출력, 개인정보 없음)."""
    days = lookback_days()
    now = datetime.now(JST)
    sdate, edate = (now - timedelta(days=days)).strftime("%Y%m%d"), now.strftime("%Y%m%d")
    for st in ("1", "2", "3", "4", "5"):
        try:
            data = qapi("ShippingBasic.GetShippingInfo_v2", sak, ShippingStat=st,
                        search_Sdate=sdate, search_Edate=edate, search_condition="1")
            print(f"ShippingStat={st}: ok count={len(data.get('ResultObject') or [])}")
        except Exception as e:
            print(f"ShippingStat={st}: ERROR {e}")
    # 30일 범위에서 실제 클레임 데이터가 나오는지 파라미터 표기별로 확인 (건수만)
    s30, e30 = now - timedelta(days=30), now
    d8 = lambda dt: dt.strftime("%Y%m%d")
    d14 = lambda dt: dt.strftime("%Y%m%d%H%M%S")
    for method in CLAIM_METHODS + ("ShippingBasic.GetClaimInfo",):
        for cs in ("3", "6"):
            combos = (
                ("v2-params", {"ClaimStatus": cs, "search_Sdate": d8(s30), "search_Edate": d8(e30), "search_condition": "1"}),
                ("v3-params", {"ClaimStatus": cs, "SearchStartDate": d8(s30), "SearchEndDate": d8(e30), "SearchCondition": "1"}),
                ("v3-14digits", {"ClaimStatus": cs, "SearchStartDate": d14(s30), "SearchEndDate": d14(e30), "SearchCondition": "1"}),
            )
            for label, params in combos:
                try:
                    data = qapi(method, sak, **params)
                    print(f"{method} {label} cs{cs}: ok count={len(data.get('ResultObject') or [])}")
                except Exception as e:
                    print(f"{method} {label} cs{cs}: ERROR {e}")


def load_actions_secrets():
    """GitHub Actions: S 환경변수(JSON)에 담긴 Secrets를 환경변수로 풀기."""
    raw = os.environ.get("S")
    if not raw:
        return
    for k, v in json.loads(raw).items():
        if isinstance(v, str):
            os.environ.setdefault(k, v)


def _force_utf8_output():
    """윈도우 콘솔·로그파일(기본 cp949)에서 이모지·일본어 때문에 죽지 않게 UTF-8로 바꾼다."""
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


def main():
    _force_utf8_output()
    load_dotenv()
    load_actions_secrets()
    ap = argparse.ArgumentParser(description="Qoo10 Japan 신규 주문 알림")
    ap.add_argument("--loop", action="store_true", help="계속 실행")
    ap.add_argument("--interval", type=int, default=int(env("INTERVAL_MINUTES", "3") or 3), help="확인 간격(분)")
    ap.add_argument("--test", action="store_true", help="API 연결 테스트")
    ap.add_argument("--probe", action="store_true", help="배송/클레임 API 동작 확인(건수만 출력)")
    ap.add_argument("--chat-id", action="store_true", help="텔레그램 chat_id 확인")
    a = ap.parse_args()

    if a.chat_id:
        tok = env("TELEGRAM_BOT_TOKEN") or sys.exit("TELEGRAM_BOT_TOKEN을 먼저 설정하세요.")
        with urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/getUpdates", timeout=30) as r:
            res = json.load(r).get("result", [])
        ids = {u["message"]["chat"]["id"]: u["message"]["chat"].get("first_name", "") for u in res if "message" in u}
        if not ids:
            print("메시지가 없습니다. 텔레그램에서 내 봇에게 아무 메시지나 보낸 후 다시 실행하세요.")
        for i, n in ids.items():
            print(f"chat_id = {i}  ({n})")
        return

    accounts = load_accounts()
    if not accounts:
        sys.exit(_missing_creds_message()
                 + " (2번째 계정은 QOO10_2_SAK 또는 QOO10_2_API_KEY + QOO10_2_USER_ID + QOO10_2_PASSWORD)")
    multi = len(accounts) > 1
    if a.probe:
        for account in accounts:
            print(f"--- {account['tag']} ---")
            try:
                probe_claims(get_seller_key(account=account, multi=multi))
            except Exception as e:
                print(f"ERROR {type(e).__name__}: {e}")
        return
    if a.test:
        failed = 0
        for account in accounts:
            try:
                orders = fetch_orders(get_seller_key(account=account, multi=multi))
            except Exception as e:
                failed += 1
                print(f"[{account['tag']}] ❌ 조회 실패: {type(e).__name__}: {e}")
                continue
            print(f"[{account['tag']}] ✅ API 연결 성공 - 조회된 주문 {len(orders)}건")
            for o in list(orders.values())[:3]:
                print(json.dumps(o, ensure_ascii=False, indent=2))
        notify(_tag_label("🔔 Qoo10 주문 알림 테스트 메시지입니다.",
                          ", ".join(a["tag"] for a in accounts) if multi else ""))
        if failed and failed == len(accounts):
            raise SystemExit(1)
        return

    if not a.loop:
        check_all_accounts(accounts)
        return
    print(f"모니터링 시작 ({a.interval}분 간격, {len(accounts)}계정, 종료: Ctrl+C)")
    while True:
        try:
            accounts = load_accounts()
            check_all_accounts(accounts)
        except Exception as e:  # 네트워크 오류 등은 다음 주기에 재시도
            print(f"오류: {e}")
            if "인증" in str(e) or "-1" in str(e):
                for account in load_accounts():
                    try:
                        _clear_sak(_state_path(), account, True)
                    except Exception:
                        pass
        time.sleep(a.interval * 60)


if __name__ == "__main__":
    main()
