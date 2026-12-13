#!/usr/bin/env python3
"""올리브영(OliveYoung) → 큐텐(재팬) 재고·가격 자동연동 — 윈도우 데스크탑용.

한국 IP 데스크탑에서 직접 조회하므로 올리브영 상세 페이지를 그대로 읽습니다.
(막히면 r.jina.ai 프록시로 한 번 더 시도합니다.)

사용법
  run_oy_sync.bat                # 더블클릭 = 실제 반영
  python sync_oliveyoung.py --dry-run
  python sync_oliveyoung.py --limit 20 --verbose
"""
from __future__ import annotations

import argparse
import gzip
import io
import os
import re
import sys
import time
import urllib.error
import urllib.request
import zlib

import sync_core as core

OY_URL = "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo={no}"
JINA = "https://r.jina.ai/"
TITLE = "올리브영 자동연동"
STATUSES = ["판매중"]

BROWSER_HEADERS = {
    "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                   "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"),
    "Accept": ("text/html,application/xhtml+xml,application/xml;q=0.9,"
               "image/avif,image/webp,*/*;q=0.8"),
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Upgrade-Insecure-Requests": "1",
}

BLOCK_MARKERS = (
    "잠시만 기다려 주세요",
    "Access Denied",
    "Just a moment",
    "자동화된 요청",
    "Attention Required",
    "request was blocked",
)
NOTFOUND_MARKERS = (
    "판매종료 또는 중지",
    "상품을 찾을 수 없어요",
    "삭제된 상품",
    "존재하지 않는 상품",
)

_RE_TITLE = re.compile(r'data-qa-name="text-product-title"[^>]*>\s*<h[1-3][^>]*>([^<]+)<', re.I)
_RE_TITLE2 = re.compile(r'"goodsName"\s*:\s*"([^"]{2,200})"')
_RE_OPT_PRICE = re.compile(r'최적가\s*</span>\s*<span[^>]*>\s*([\d,]+)\s*원')
_RE_DISC = re.compile(r'data-qa-name="text-product-discount-price"[^>]*>\s*<span>\s*([\d,]+)</span>')
_RE_TOTAL = re.compile(r'data-qa-name="text-product-total-price"[^>]*>\s*<span>\s*([\d,]+)</span>')
_RE_ORIG = re.compile(r'data-qa-name="text-product-original-price"[^>]*>\s*(?:<[^>]*>)*\s*<span>\s*([\d,]+)</span>')
_RE_STATUS = re.compile(r'"status":"(\d+)","statusName":"([^"]*)"')
_RE_SOLDOUT_FLAG = re.compile(r'"soldOutFlag":(true|false)')
_RE_GOODSNO = re.compile(r"goodsNo=([A-Za-z0-9]{8,20})")


def extract_goods_no(row):
    for u in core.row_urls(row) + [str(row.get("Q") or ""), str(row.get("H") or "")]:
        m = _RE_GOODSNO.search(u or "")
        if m:
            return m.group(1)
    return ""


def _decode(body, encoding):
    if encoding == "gzip":
        body = gzip.GzipFile(fileobj=io.BytesIO(body)).read()
    elif encoding == "deflate":
        try:
            body = zlib.decompress(body)
        except zlib.error:
            body = zlib.decompress(body, -zlib.MAX_WBITS)
    for enc in ("utf-8", "euc-kr", "cp949"):
        try:
            return body.decode(enc)
        except UnicodeDecodeError:
            continue
    return body.decode("utf-8", "replace")


def fetch_direct(url, timeout=20):
    req = urllib.request.Request(url, headers=BROWSER_HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
        enc = (r.headers.get("Content-Encoding") or "").lower()
    return _decode(raw, enc)


def fetch_jina(url, timeout=45, retries=2):
    body, _ = core.http_get(JINA + url, timeout=timeout,
                            headers={"X-Return-Format": "html", "Accept": "text/html"},
                            retries=retries)
    return body


def parse_oy_html(html):
    """올리브영 상세 HTML → {"ok","price","soldout","reason","title","original"}"""
    if not html or "<" not in html:
        return {"ok": False, "reason": "빈 응답"}
    head = html[:6000]
    for m in BLOCK_MARKERS:
        if m in head or m in html[:200000]:
            return {"ok": False, "reason": f"차단/대기 페이지({m})"}
    for m in NOTFOUND_MARKERS:
        if m in html:
            return {"ok": False, "gone": True, "reason": "판매종료·삭제된 상품"}

    title = ""
    mt = _RE_TITLE.search(html) or _RE_TITLE2.search(html)
    if mt:
        title = core.html.unescape(mt.group(1)).strip()

    status_name = ""
    flat = html.replace('\\"', '"')     # 페이지에 심긴 JSON 은 따옴표가 이스케이프돼 있다
    ms = _RE_STATUS.search(flat)
    if ms:
        status_name = ms.group(2).strip()
        if status_name and status_name not in ("정상", "판매중"):
            return {"ok": False, "soldout": True, "title": title,
                    "reason": f"상태 {status_name}"}

    soldout = False
    mf = _RE_SOLDOUT_FLAG.search(flat)
    if mf and mf.group(1) == "true":
        soldout = True

    price = None
    for rx in (_RE_OPT_PRICE, _RE_DISC, _RE_TOTAL):
        m = rx.search(html)
        if m:
            price = core.to_int(m.group(1))
            if price:
                break
    original = None
    mo = _RE_ORIG.search(html)
    if mo:
        original = core.to_int(mo.group(1))
    if not price:
        price = original
    if not price:
        return {"ok": False, "soldout": soldout, "title": title, "reason": "가격 파싱 실패"}
    return {"ok": True, "price": price, "original": original, "soldout": soldout,
            "title": title, "reason": ""}


def parse_oy_text(text):
    """r.jina.ai 마크다운 응답용 보조 파서(HTML 파싱이 안 될 때)."""
    if not text:
        return {"ok": False, "reason": "빈 응답"}
    for m in BLOCK_MARKERS:
        if m in text:
            return {"ok": False, "reason": f"차단/대기 페이지({m})"}
    for m in NOTFOUND_MARKERS:
        if m in text:
            return {"ok": False, "gone": True, "reason": "판매종료·삭제된 상품"}
    price = None
    for label in ("최적가", "할인가", "판매가"):
        m = re.search(label + r"\s*([\d,]+)\s*원", text)
        if m:
            price = core.to_int(m.group(1))
            if price:
                break
    soldout = "일시품절" in text
    title = ""
    m = re.search(r"URL Source:.*\n\s*\n(.+)", text)
    if m:
        title = m.group(1).strip()[:120]
    if not price:
        return {"ok": False, "soldout": soldout, "title": title, "reason": "가격 파싱 실패"}
    return {"ok": True, "price": price, "soldout": soldout, "title": title, "reason": ""}


def fetch_oliveyoung(row, cfg):
    no = extract_goods_no(row)
    if not no:
        return {"ok": False, "kind": "olive_young", "reason": "올리브영 상품번호(goodsNo) 없는 URL"}
    url = OY_URL.format(no=no)
    html = ""
    reason = ""
    try:
        html = fetch_direct(url, timeout=int(cfg.fetch_timeout))
    except urllib.error.HTTPError as e:
        reason = f"직접 조회 HTTP {e.code}"
    except Exception as e:
        reason = f"직접 조회 실패({type(e).__name__})"
    parsed = parse_oy_html(html) if html else None
    if not parsed or not parsed.get("ok"):
        if parsed and not parsed.get("ok") and "차단" in (parsed.get("reason") or ""):
            reason = parsed["reason"]
        # 프록시 폴백
        try:
            html2 = fetch_jina(url, timeout=int(cfg.fetch_timeout) * 2,
                               retries=cfg.fetch_retry)
            p2 = parse_oy_html(html2)
            if not p2.get("ok"):
                p3 = parse_oy_text(html2)
                if p3.get("ok"):
                    p2 = p3
            parsed = p2
        except Exception as e:
            return {"ok": False, "kind": "olive_young",
                    "reason": (reason + " / " if reason else "") + f"프록시 실패({type(e).__name__})"}
    out = {
        "ok": bool(parsed.get("ok")),
        "kind": "olive_young",
        "price": parsed.get("price"),
        "soldout": bool(parsed.get("soldout")),
        "gone": bool(parsed.get("gone")),
        "reason": parsed.get("reason") or reason,
        "title": parsed.get("title") or "",
        "goods_no": no,
    }
    return out


def main():
    core.load_dotenv()
    core.load_actions_secrets()
    ap = argparse.ArgumentParser(description="올리브영 → 큐텐 재고·가격 자동연동 (데스크탑)")
    core.add_common_args(ap)
    ap.add_argument("--delay", type=float, default=None, help="조회 간격(초)")
    ap.add_argument("--parse", default="", help="HTML 파일 하나만 파싱해서 결과를 출력(점검용)")
    args = ap.parse_args()
    if args.limit:
        os.environ["MAX_ITEMS"] = str(args.limit)
    if args.min_margin is not None:
        os.environ["MIN_MARGIN_KRW"] = str(args.min_margin)
    if args.delay is not None:
        os.environ["FETCH_DELAY"] = str(args.delay)
    # 올리브영은 온라인 품절/404 여도 매장 재고·재입고가 있어 큐텐 재고를 내리지 않는다.
    # (사용자 지시 2026-12-13) → 품절은 알림·시트 참고만, 가격 인상만 자동 반영.
    cfg = core.SyncConfig(dry_run=True if args.dry_run else None, soldout_mode="notify")

    if args.parse:
        with open(args.parse, encoding="utf-8", errors="replace") as f:
            print(parse_oy_html(f.read()))
        return 0

    sheet = core.build_sheet()
    qoo = core.build_qoo10()
    qoo.ensure_key()
    core.log(f"[{TITLE}] 시작 · 최소마진 {cfg.min_margin:,.0f}원 · "
             f"{'드라이런' if cfg.dry_run else '실반영'} · 조회간격 {cfg.fetch_delay}s")

    state = {"n": 0}

    def fetch_one(row):
        if state["n"]:
            core._sleep_between_fetches(cfg)
        state["n"] += 1
        return fetch_oliveyoung(row, cfg)

    summary = core.run_sync(TITLE, "olive_young", STATUSES, fetch_one, qoo, sheet, cfg)
    note = (f"<i>올리브영 조회 {state['n']}건 · Qoo10 호출 {qoo.calls}회 · "
            "환율(B열)·수수료(C·D열)는 시트 값 기준</i>")
    return core.finalize(summary, args, extra_note=note)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (core.Qoo10Error, core.SheetError) as e:
        print(f"\n[!] 설정을 확인해 주세요: {e}", flush=True)
        print("    README_설치방법.md 3단계 를 보세요.", flush=True)
        sys.exit(2)
    except KeyboardInterrupt:
        sys.exit(130)
