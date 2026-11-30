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
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

API_BASE = "https://api.qoo10.jp/GMKT.INC.Front.QAPIService/ebayjapan.qapi"
JST = timezone(timedelta(hours=9))

# ShippingStat: 1=배송대기(入金待ち/配送待ち) 2=배송요청(신규 결제완료) 3=발송확인 4=배송중 5=배송완료
STATUS_NAMES = {"1": "배송대기", "2": "배송요청(신규)", "3": "발송확인", "4": "배송중", "5": "배송완료"}
# ClaimStatus: 1=취소요청 2=취소중 3=취소완료 4=반품요청 5=반품중 6=반품완료
CLAIM_STATUS_NAMES = {"1": "취소요청", "2": "취소중", "3": "취소완료", "4": "반품요청", "5": "반품중", "6": "반품완료"}
CLAIM_METHODS = ("ShippingBasic.GetClaimInfo_v2", "ShippingBasic.GetClaimInfo_V3")
CAPTION_LIMIT = 1024          # 텔레그램 sendPhoto 캡션 상한
DEFAULT_FEE_RATE = 0.10       # 큐텐 수수료(기본 10%) — 시트/환경변수로 덮어쓴다
DEFAULT_INTL_SHIP_KRW = 0.0   # 국제배송비 기본값(시트에 없으면 0 = '미포함' 표기)
DEFAULT_JPY_KRW = 9.0         # 환율 조회 실패 시 폴백
FIRST_RUN_MINUTES = 15        # 캐시가 없을 때 신규로 인정하는 최근 주문 구간
RAW_STATS = {}                # 임시: 상태별 원본 행 수 / 고유 주문 수


def env(name, default=""):
    return os.environ.get(name, default).strip()


def load_dotenv(path=".env"):
    """같은 폴더의 .env 파일을 읽어 환경변수로 설정 (PC 실행용)."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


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
    req = urllib.request.Request(url, headers={
        "GiosisCertificationKey": key,
        "QAPIVersion": qver,
        "User-Agent": "qoo10-order-alert/1.1",
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read().decode("utf-8-sig")
    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        raise RuntimeError(f"Qoo10 응답을 해석할 수 없습니다: {body[:300]}")
    code = str(data.get("ResultCode", data.get("resultCode", "0")))
    if code not in ("0", "-10001"):  # -10001: 조회 결과 없음
        raise RuntimeError(f"Qoo10 API 오류 [{method}] code={code} msg={data.get('ResultMsg')}")
    return data


def get_seller_key():
    sak = env("QOO10_SAK")
    if sak:
        return sak
    api_key, uid, pwd = env("QOO10_API_KEY"), env("QOO10_USER_ID"), env("QOO10_PASSWORD")
    if not (api_key and uid and pwd):
        sys.exit("설정 오류: QOO10_SAK 또는 (QOO10_API_KEY + QOO10_USER_ID + QOO10_PASSWORD)가 필요합니다.")
    data = qapi("CertificationAPI.CreateCertificationKey", api_key, user_id=uid, pwd=pwd)
    sak = data.get("ResultObject")
    if not sak or not isinstance(sak, str):
        raise RuntimeError(f"판매자 인증키 발급 실패: {data}")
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
        RAW_STATS[st] = [len(data.get("ResultObject") or []),
                         len({str(field(o, 'orderNo', 'OrderNo')) for o in data.get("ResultObject") or []})]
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


def _fee_rate(listing):
    """큐텐 수수료율(0~1). listing fee_rate/qoo10_fee_rate → env QOO10_FEE_RATE → 10%."""
    raw = None
    if listing:
        raw = _num(field(listing, "fee_rate", "qoo10_fee_rate", "feeRate", "FeeRate", default=None))
    if raw is None:
        raw = _num(env("QOO10_FEE_RATE"))
    if raw is None:
        return DEFAULT_FEE_RATE
    if raw > 1:          # 16 / 16% 처럼 퍼센트로 들어온 경우
        raw = raw / 100.0
    if not (0.0 <= raw < 0.9):   # 말이 안 되는 값은 기본값으로
        return DEFAULT_FEE_RATE
    return raw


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


def margin_line(o, listing, rate):
    """예상 정산원화·마진 한 줄 (시트 buy_krw + 주문 엔화 금액이 모두 있을 때만).

    마진 = 정산액 − 매입가×수량 − 국제배송비×수량.
    국제배송비를 반영하지 못한 경우(0원)에는 '순마진'이라 쓰지 않고
    '배송비 제외 마진'으로 표기해 흑자 오인을 막는다.
    """
    if not listing:
        return ""
    buy_krw = _num(field(listing, "buy_krw", "buyKrw"))
    total = _num(field(o, "total", "Total", "orderPrice", "OrderPrice",
                       "paymentAmount", "PaymentAmount",
                       "totalPrice", "TotalPrice", "claimPrice", "ClaimPrice"))
    if not buy_krw or buy_krw <= 0 or not total or total <= 0:
        return ""
    qty = _num(field(o, "orderQty", "OrderQty", "qty", "Qty",
                     "quantity", "Quantity", default=1))
    qty = qty if qty and qty > 0 else 1
    rate = rate or fetch_jpy_krw_rate()
    fee = _fee_rate(listing)
    ship_krw = _intl_ship_krw(listing) * qty   # 단가 기준 배송비 × 수량
    settle = total * (1 - fee) * rate
    margin = settle - buy_krw * qty - ship_krw
    fee_pct = f"{fee * 100:.2f}".rstrip("0").rstrip(".")
    if ship_krw > 0:
        line = (f"💰 예상정산 약 {settle:,.0f}원 · 순마진 약 {margin:,.0f}원 "
                f"(배송비 {ship_krw:,.0f}원·수수료 {fee_pct}%·환율 {rate:.2f})")
    else:
        line = (f"💰 예상정산 약 {settle:,.0f}원 · 배송비 제외 마진 약 {margin:,.0f}원 "
                f"(국제배송비 미포함 · 수수료 {fee_pct}%·환율 {rate:.2f})")
    # 시트가 직접 계산해 내려준 마진(해외배송비·부가세 환급까지 반영)이 있으면 함께 표기
    sheet_margin = _num(field(listing, "margin_krw", "MarginKrw",
                              "final_margin_krw", "FinalMarginKrw", default=None))
    if sheet_margin is not None:
        line += f" · 시트 마진 {sheet_margin:,.0f}원"
    return line


def link_line(o, listing, title_ko=""):
    """긴 URL을 그대로 노출하지 않고 한 줄 하이퍼링크로 정리."""
    parts = []
    if listing and listing.get("url"):
        url = str(listing["url"])
        mall = detect_mall(url)
        buy_krw = _num(listing.get("buy_krw"))
        price = f" · {buy_krw:,.0f}원" if buy_krw and buy_krw > 0 else ""
        label = f"매입처({mall}{price})" if mall or price else "매입처"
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


def _compose_order(o, header, listing, rate, title_limit, opt_limit, with_original, status_line=""):
    title = str(field(o, "itemTitle", "ItemTitle", "itemName", "ItemName", "goodsName", "GoodsName") or "").strip()
    opt = str(field(o, "option", "Option", "optionCode", "optionName", "OptionName",
                    "itemOption", "ItemOption") or "").strip()
    qty = str(field(o, "orderQty", "OrderQty", "qty", "Qty", "quantity", "Quantity") or "").strip()
    total = _fmt_amount(field(o, "total", "Total", "orderPrice", "OrderPrice",
                              "paymentAmount", "PaymentAmount",
                              "totalPrice", "TotalPrice", "claimPrice", "ClaimPrice"))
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
    if qty:
        lines.append(f"수량: {esc(qty)}")
    if total:
        lines.append(f"금액: ¥{esc(total)}")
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
    m = margin_line(o, listing, rate)
    if m:
        lines.append(m)
    lk = link_line(o, listing, title_ko)
    if lk:
        lines.append(lk)
    return "\n".join(lines)


def format_order(o, bundle_count=0, listing=None, rate=None, limit=CAPTION_LIMIT,
                 header=None, status_line=""):
    """주문 1건 카드. limit(사진 캡션 1024자)을 넘으면 제목/옵션을 줄여 사진 탈락을 막는다."""
    if header is None:
        header = (f"📮[합배송 {bundle_count}건] 🛒 Qoo10 신규 주문!"
                  if bundle_count >= 2 else "🛒 Qoo10 신규 주문!")
    if not limit:
        return _compose_order(o, header, listing, rate, None, None, True, status_line)
    plan = [(160, 100, True), (120, 80, True), (90, 60, True),
            (70, 45, False), (50, 30, False), (30, 20, False), (0, 0, False)]
    text = ""
    for title_limit, opt_limit, with_original in plan:
        text = _compose_order(o, header, listing, rate, title_limit, opt_limit, with_original, status_line)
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


def format_summary(new_orders, total_orders_count, bundle_lines=None, warn_nos=None):
    """신규 주문들을 상품·옵션별로 묶어 발주 수량을 한눈에 보기 쉽게 정리."""
    groups = {}
    order_seq = []
    for o in new_orders:
        code = str(field(o, "itemCode", "ItemCode") or "").strip()
        title = str(field(o, "itemTitle", "ItemTitle") or "").strip()
        opt = str(field(o, "option", "Option", "optionCode") or "").strip()
        key = code or title or "상품"
        if key not in groups:
            groups[key] = {"title": title, "count": 0, "qty": 0, "opts": {}, "opt_seq": []}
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
        f"📦 Qoo10 신규 {len(new_orders)}건 / 발주 총 {total_qty}개 "
        f"(미처리 {total_orders_count}건 · 주의 {len(warn_list)}건)",
        "",
    ]
    for key in order_seq:
        g = groups[key]
        title_ko = translate_ja_to_ko(g["title"])
        name = title_ko or g["title"]
        lines.append(f"• {esc(truncate(name, 120))} — {g['qty']}개 발주")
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
            if e.code != 429 or attempt >= max_retries:
                raise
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
            time.sleep(max(1.0, min(wait, 20.0)) + 0.5)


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
            log(f"[텔레그램] sendPhoto(HTML) 실패: {e}")
    try:
        post(f"{base}/sendMessage", {"chat_id": chat, "text": text, "parse_mode": "HTML"})
        return True
    except Exception as e:
        log(f"[텔레그램] HTML 전송 실패 → 평문 폴백: {e}")
    plain = html_to_plain(text)
    if photo_ok and len(plain) <= CAPTION_LIMIT:
        try:
            post(f"{base}/sendPhoto", {"chat_id": chat, "photo": photo_url, "caption": plain})
            return True
        except Exception as e:
            log(f"[텔레그램] sendPhoto(평문) 실패: {e}")
    post(f"{base}/sendMessage", {"chat_id": chat, "text": plain})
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
def load_state(path):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_state(path, state):
    # 최근 2000건만 보관
    state["seen"] = state["seen"][-2000:]
    keys = set(state["seen"])
    for name in ("statuses", "dates", "claims"):
        d = state.get(name)
        if isinstance(d, dict):
            state[name] = {k: v for k, v in d.items() if k in keys}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False)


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
def _notify_new_orders(sak, new_orders, all_orders):
    # 합배송·지연 탐지는 실제 미처리(1·2) 주문만 대상으로 한다 (3~5 발송/배송완료 제외).
    pending = {no: o for no, o in all_orders.items() if str(o.get("_status") or "") in ("1", "2")}
    sorted_new = sorted(new_orders, key=lambda x: _order_date(x))
    order_bundle, bundle_lines = find_combined_map(sorted_new, pending)
    warn_nos = find_delay_warnings(pending)
    notify(format_summary(sorted_new, len(pending), bundle_lines=bundle_lines, warn_nos=warn_nos))
    codes = [str(field(o, "itemCode", "ItemCode") or "").strip() for o in sorted_new]
    listings = fetch_sheet_context(codes)
    rate = fetch_jpy_krw_rate()
    img_cache = {}
    for o in sorted_new:
        no = str(field(o, "orderNo", "OrderNo"))
        item_code = str(field(o, "itemCode", "ItemCode") or "").strip()
        img_url = fetch_item_image(sak, item_code, cache=img_cache) if item_code else ""
        notify(format_order(o, bundle_count=order_bundle.get(no, 0),
                            listing=listings.get(item_code), rate=rate),
               photo_url=img_url)


def _diag_money(orders, sak=None):
    """임시 실측 로깅: 금액 관련 필드 구조만 숫자·해시로 출력 (개인정보 없음)."""
    import hashlib

    def h(no):
        return hashlib.sha1(str(no).encode()).hexdigest()[:8]

    def num(o, *names):
        return _num(field(o, *names, default=None))

    rows = list(orders.items())
    diag("[DIAG2] raw=" + json.dumps(RAW_STATS, ensure_ascii=False, sort_keys=True))
    diag(f"[DIAG2] n={len(rows)} rate={fetch_jpy_krw_rate():.4f}")
    qty_dist, srt_dist = {}, {}
    tot_eq, sp_eq = 0, 0
    ship0 = 0
    for no, o in rows:
        q = num(o, "orderQty") or 1
        qty_dist[str(int(q))] = qty_dist.get(str(int(q)), 0) + 1
        srt = str(field(o, "shippingRateType", default="?"))
        srt_dist[srt] = srt_dist.get(srt, 0) + 1
        op = num(o, "orderPrice") or 0
        dc = num(o, "discount") or 0
        tt = num(o, "total")
        sp = num(o, "SettlePrice")
        sr = num(o, "ShippingRate") or 0
        if sr <= 0:
            ship0 += 1
        if tt is not None and abs(tt - (op - dc)) < 1:
            tot_eq += 1
        if sp is not None and abs(sp - op * 0.9) <= 1:
            sp_eq += 1
    diag("[DIAG2] qty=" + json.dumps(qty_dist, sort_keys=True)
         + " srt=" + json.dumps(srt_dist, sort_keys=True)
         + f" ship0={ship0} total=orderPrice-discount {tot_eq}/{len(rows)}"
         + f" settle=0.9*orderPrice {sp_eq}/{len(rows)}")
    picks = [r for r in rows if (num(r[1], "orderQty") or 1) >= 2]
    picks = picks[:5] + [r for r in sorted(rows, key=lambda kv: _order_date(kv[1]) or "", reverse=True)[:3]]
    codes = [str(field(o, "itemCode", "ItemCode") or "").strip() for _, o in picks]
    listings = fetch_sheet_context([c for c in codes if c])
    for i, (no, o) in enumerate(picks, 1):
        nums = {}
        for k, v in o.items():
            if re.search(r"(total|price|amount|fee|ship|discount|qty|quant|tax)", k, re.I):
                n = _num(v)
                if n is not None:
                    nums[k] = n
        code = str(field(o, "itemCode", "ItemCode") or "").strip()
        lst = listings.get(code) if code else None
        diag(f"[DIAG2] #{i} st={o.get('_status')} no={h(no)} srt={field(o, 'shippingRateType')} row={(lst or {}).get('row')} "
             + json.dumps(nums, ensure_ascii=False, sort_keys=True))
        if lst:
            diag(f"[DIAG2] #{i} listing=" + json.dumps(
                {k: lst.get(k) for k in ("buy_krw", "shipping_krw", "fee_rate", "margin_krw")},
                ensure_ascii=False, sort_keys=True))


def _handle_first_run(sak, path, orders, now):
    """캐시 없음: 최근 15분 주문만 실제 신규로 알리고 나머지는 기록만."""
    statuses = {no: str(o.get("_status") or "") for no, o in orders.items()}
    dates = {no: _order_date(o) for no, o in orders.items()}
    recent = sorted([o for o in orders.values() if _is_recent(o, now, FIRST_RUN_MINUTES)],
                    key=lambda x: _order_date(x))
    state = {"seen": list(orders.keys()), "statuses": statuses, "dates": dates, "claims": {}}
    if recent:
        _notify_new_orders(sak, recent, orders)
    notify("✅ Qoo10 주문 알림이 시작되었습니다.\n"
           f"현재 처리 대기 주문: {len(orders)}건\n"
           "이제부터 새 주문이 들어오면 알려드릴게요.")
    save_state(path, state)
    log(f"[{now.strftime('%Y-%m-%d %H:%M')}] 첫 실행 - 기존 주문 {len(orders)}건 기록"
        f" / 최근 {FIRST_RUN_MINUTES}분 신규 {len(recent)}건")


def check_once(sak):
    path = env("STATE_FILE", "seen_orders.json")
    state = load_state(path)
    orders = fetch_orders(sak)
    now = datetime.now(JST)
    now_str = now.strftime("%Y-%m-%d %H:%M")

    if state is None:
        _handle_first_run(sak, path, orders, now)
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

    if new_orders:
        _notify_new_orders(sak, new_orders, orders)

    if transitions:
        rate = fetch_jpy_krw_rate()
        listings = fetch_sheet_context([str(field(o, "itemCode", "ItemCode") or "").strip() for o in transitions])
        img_cache = {}
        for o in sorted(transitions, key=lambda x: _order_date(x)):
            no = str(field(o, "orderNo", "OrderNo"))
            code = str(field(o, "itemCode", "ItemCode") or "").strip()
            img_url = fetch_item_image(sak, code, cache=img_cache) if code else ""
            notify(format_order(o, listing=listings.get(code), rate=rate,
                                header="💳 결제완료 (발주 가능!)",
                                status_line="상태: 배송요청(신규) — 입금 확인 완료, 발주 가능"),
                   photo_url=img_url)

    if claim_alerts:
        rate = fetch_jpy_krw_rate()
        listings = fetch_sheet_context([str(field(o, "itemCode", "ItemCode") or "")
                                        for o in [orders.get(n) or r for n, _, _, r in claim_alerts]])
        for no, cstat, reason, raw in claim_alerts:
            o = orders.get(no) or raw or {"orderNo": no}
            line = f"클레임: {CLAIM_STATUS_NAMES.get(cstat, cstat)}"
            if reason:
                line += f" (사유: {truncate(reason, 80)})"
            code = str(field(o, "itemCode", "ItemCode") or "").strip()
            notify(format_order(o, listing=listings.get(code), rate=rate,
                                header="❌ 주문 취소/클레임", status_line=line))

    # ---- 상태 갱신 및 기록
    for no, o in orders.items():
        statuses[no] = str(o.get("_status") or "")
        d = _order_date(o)
        if d:
            dates[no] = d
    for o in new_orders:
        seen.append(str(field(o, "orderNo", "OrderNo")))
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
    save_state(path, state)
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
    _diag_money(orders, sak)
    diag(f"[{now_str}] 조회 {len(orders)}건 "
         f"(1:{counts['1']},2:{counts['2']},3:{counts['3']},4:{counts['4']},5:{counts['5']}) "
         f"/ 신규 {len(new_orders)} / 기록만 {len(shadow)} / 전환 {len(transitions)} "
         f"/ 클레임 {len(claim_alerts)}{claim_state}")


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


def main():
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

    sak = get_seller_key()
    if a.probe:
        probe_claims(sak)
        return
    if a.test:
        orders = fetch_orders(sak)
        print(f"✅ API 연결 성공 - 조회된 주문 {len(orders)}건")
        for o in list(orders.values())[:3]:
            print(json.dumps(o, ensure_ascii=False, indent=2))
        notify("🔔 Qoo10 주문 알림 테스트 메시지입니다.")
        return

    if not a.loop:
        check_once(sak)
        return
    print(f"모니터링 시작 ({a.interval}분 간격, 종료: Ctrl+C)")
    while True:
        try:
            check_once(sak)
        except Exception as e:  # 네트워크 오류 등은 다음 주기에 재시도
            print(f"오류: {e}")
            if "인증" in str(e) or "-1" in str(e):
                try:
                    sak = get_seller_key()
                except Exception:
                    pass
        time.sleep(a.interval * 60)


if __name__ == "__main__":
    main()
