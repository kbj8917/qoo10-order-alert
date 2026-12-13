#!/usr/bin/env python3
"""무신사 → 큐텐(재팬) 재고·가격 자동연동 (GitHub Actions 매일 07:30·19:30 KST).

흐름
1. 구글 시트 `마진 리스팅`에서 `U열 = 판매중` & 매입처가 musinsa.com 인 행을 읽는다.
2. Qoo10 API 로 실제 상품명·판매가·재고를 확인한다.
3. r.jina.ai 프록시로 무신사 상세 API 를 읽어 실제 쿠폰적용가와 품절 여부를 확인한다.
   (GitHub Actions 는 미국 IP 라 무신사가 직접 호출을 403 으로 막는다 → 2026-12-13 실측)
4. 안전장치(페이지 갈이·매입가 급등/급락·파싱 실패)를 통과한 건만
   품절이면 재고 0, 환급 전 마진이 4,000원 미만이면 ~98엔 목표가로 인상한다.
5. 시트 I·J·M·R(·AA) 을 동기화하고 텔레그램으로 요약을 보낸다.

사용법
  python sync_musinsa.py                # 실제 반영
  python sync_musinsa.py --dry-run      # 조회·계획만 (반영 없음)
  python sync_musinsa.py --limit 30 --verbose
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time

import sync_core as core

MUSINSA_API = "https://goods-detail.musinsa.com/api2/goods/{no}"
JINA = "https://r.jina.ai/"
TITLE = "무신사 자동연동"
STATUSES = ["판매중"]


def extract_goods_no(urls):
    for u in urls or []:
        m = re.search(r"/products/(\d{5,12})", u)
        if m:
            return m.group(1)
        m = re.search(r"goodsNo=(\d{5,12})", u)
        if m:
            return m.group(1)
        m = re.search(r"musinsa\.com/(?:app/)?goods/(\d{5,12})", u)
        if m:
            return m.group(1)
    return ""


def parse_goods_json(text):
    """r.jina.ai 응답(마크다운 머리말 + JSON)에서 상품 JSON 만 뽑는다."""
    if not text:
        return None
    dec = json.JSONDecoder()
    for m in re.finditer(r"\{", text):
        try:
            obj, _ = dec.raw_decode(text, m.start())
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict) and ("data" in obj or "goodsNo" in obj):
            return obj
    return None


def pick_price(goods):
    gp = goods.get("goodsPrice") or {}
    for key in ("finalPrice", "couponPrice", "salePrice", "normalPrice"):
        v = core.to_int(gp.get(key))
        if v and v > 0:
            return v
    return None


def _sell_end_passed(value):
    """sellEndDate('2026-01-13T11:00:00')가 이미 지났는지."""
    txt = str(value or "").strip()
    if not txt:
        return False
    try:
        from datetime import datetime, timezone, timedelta
        dt = datetime.fromisoformat(txt[:19])
        return dt < datetime.now(timezone(timedelta(hours=9))).replace(tzinfo=None)
    except ValueError:
        return False


def classify(goods):
    """(ok, soldout, reason) — 품절/판매중지/조회불가 판정.

    2026-12-13 실측: `isSale`/`isSellPeriod` 는 상시판매 상품에서도 false 로 내려와
    그 값만으로 품절을 판정하면 **멀쩡한 판매중 상품을 품절 처리**하게 된다.
    그래서 명시적 신호(goodsSaleType·isOutOfStock·sellEndDate 경과)만 쓴다.
    """
    if not isinstance(goods, dict):
        return False, False, "응답에서 상품 JSON을 찾지 못함"
    sale_type = str(goods.get("goodsSaleType") or "").upper()
    if sale_type in ("SOLDOUT", "STOP_SALE"):
        return True, True, sale_type
    if bool(goods.get("isOutOfStock")):
        return True, True, "OUT_OF_STOCK"
    if _sell_end_passed(goods.get("sellEndDate")):
        return True, True, "판매기간 종료"
    if goods.get("isSalesCountry") is False:
        return False, False, "해외(한국) 판매 불가 상품"
    return True, False, ""


BLOCK_MARKERS = ("you have been blocked", "access denied", "just a moment",
                 "too many requests", "rate limit", "attention required",
                 "target url returned error 403", "403: forbidden", "cloudflare")
BREAKER = {"streak": 0, "tripped": False, "blocked": 0}
BLOCK_STREAK_LIMIT = 8


def looks_blocked(text):
    low = (text or "").lower()
    return any(m in low for m in BLOCK_MARKERS)


def _fetch_with_break_backoff(api, cfg, reason=""):
    """프록시가 'blocked' 를 주면 15·40초 쉬고 다시 한 번씩 시도한다."""
    waits = (15.0, 40.0)
    body = ""
    for attempt in range(len(waits) + 1):
        try:
            body, code = core.http_get(JINA + api, timeout=int(cfg.fetch_timeout),
                                       headers={"Accept": "text/plain",
                                                "X-Return-Format": "text"},
                                       retries=cfg.fetch_retry)
        except Exception as e:
            if attempt >= len(waits):
                raise
            core.log(f"    프록시 오류({type(e).__name__}) → {int(waits[attempt])}초 후 재시도")
            time.sleep(waits[attempt])
            continue
        if code < 400 and not looks_blocked(body):
            return body
        if looks_blocked(body):
            BREAKER["blocked"] += 1
            if attempt >= len(waits):
                return body
            core.log(f"    프록시 차단 → {int(waits[attempt])}초 후 재시도")
            time.sleep(waits[attempt])
            continue
        return body
    return body


def fetch_musinsa(row, cfg, direct=False):
    """행 → {"ok","price","soldout","reason","kind","title"}"""
    urls = core.row_urls(row)
    no = extract_goods_no(urls)
    if not no:
        return {"ok": False, "kind": "musinsa", "reason": "무신사 상품번호 없는 URL"}
    api = MUSINSA_API.format(no=no)
    body = ""
    reason = ""
    if direct:
        try:
            body, _ = core.http_get(api, timeout=int(cfg.fetch_timeout),
                                    headers={"Accept": "application/json"}, retries=0)
        except Exception as e:
            reason = f"직접 조회 실패({type(e).__name__})"
    if not body:
        try:
            body = _fetch_with_break_backoff(api, cfg)
        except Exception as e:
            return {"ok": False, "kind": "musinsa",
                    "reason": (reason + " / " if reason else "") + f"프록시 조회 실패({type(e).__name__})"}
    if looks_blocked(body):
        return {"ok": False, "kind": "musinsa", "reason": "매입처 차단(403/Cloudflare)"}
    data = parse_goods_json(body)
    if not data:
        head = re.sub(r"\s+", " ", body[:120])
        return {"ok": False, "kind": "musinsa", "reason": f"JSON 파싱 실패: {head}"}
    meta = data.get("meta") or {}
    if str(meta.get("result") or "SUCCESS").upper() != "SUCCESS":
        return {"ok": False, "kind": "musinsa",
                "reason": f"무신사 응답 {meta.get('result')} {meta.get('message')}"}
    goods = data.get("data") or {}
    ok, soldout, why = classify(goods)
    price = pick_price(goods)
    return {
        "ok": ok,
        "kind": "musinsa",
        "price": price,
        "soldout": soldout,
        "reason": why,
        "title": str(goods.get("goodsNm") or ""),
        "goods_no": no,
    }


def main():
    core.load_dotenv()
    core.load_actions_secrets()
    ap = argparse.ArgumentParser(description="무신사 → 큐텐 재고·가격 자동연동")
    core.add_common_args(ap)
    ap.add_argument("--direct", action="store_true", help="r.jina.ai 없이 무신사 직접 호출(한국 IP 전용)")
    ap.add_argument("--delay", type=float, default=None, help="조회 간격(초)")
    args = ap.parse_args()
    if args.limit:
        os.environ["MAX_ITEMS"] = str(args.limit)
    if args.min_margin is not None:
        os.environ["MIN_MARGIN_KRW"] = str(args.min_margin)
    if args.delay is not None:
        os.environ["FETCH_DELAY"] = str(args.delay)
    cfg = core.SyncConfig(dry_run=True if args.dry_run else None)

    qoo = core.build_qoo10()
    sheet = core.build_sheet()
    qoo.ensure_key()          # 인증을 먼저 확인해 조용한 실패를 막는다
    core.log(f"[{TITLE}] 시작 · 최소마진 {cfg.min_margin:,.0f}원 · "
             f"{'드라이런' if cfg.dry_run else '실반영'} · 조회간격 {cfg.fetch_delay}s")

    state = {"n": 0}

    def fetch_one(row):
        if BREAKER["tripped"]:
            return {"ok": False, "kind": "musinsa",
                    "reason": f"프록시 연속 차단({BLOCK_STREAK_LIMIT}회) — 이번 실행 조회 중단"}
        if state["n"]:
            core._sleep_between_fetches(cfg)
        state["n"] += 1
        res = fetch_musinsa(row, cfg, direct=args.direct)
        if res.get("ok"):
            BREAKER["streak"] = 0
        elif "차단" in str(res.get("reason") or "") or "blocked" in str(res.get("reason") or ""):
            BREAKER["streak"] += 1
            if BREAKER["streak"] >= BLOCK_STREAK_LIMIT:
                BREAKER["tripped"] = True
                core.warn(f"무신사 프록시가 연속 {BLOCK_STREAK_LIMIT}회 차단 — 남은 행은 조회하지 않습니다")
        return res

    summary = core.run_sync(TITLE, "musinsa", STATUSES, fetch_one, qoo, sheet, cfg)
    note = (f"<i>무신사 조회 {state['n']}건 · Qoo10 호출 {qoo.calls}회 · "
            "환율(B열)·수수료(C·D열)는 시트 값 기준</i>")
    if BREAKER["tripped"]:
        note += "\n⚠️ <b>무신사 프록시 연속 차단으로 조회를 중단</b> — 남은 건은 다음 실행에서 처리"
    elif BREAKER["blocked"]:
        note += f"\n프록시 재시도 {BREAKER['blocked']}회(차단 응답)"
    return core.finalize(summary, args, extra_note=note)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (core.Qoo10Error, core.SheetError) as e:
        print(f"\n[!] 설정을 확인해 주세요: {e}", flush=True)
        print("    GitHub Secrets 를 보세요.", flush=True)
        sys.exit(2)
    except KeyboardInterrupt:
        sys.exit(130)
