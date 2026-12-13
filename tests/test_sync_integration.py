#!/usr/bin/env python3
"""통합 테스트 — 가짜 QAPI·가짜 시트 웹훅 서버로 파이프라인 전체를 검증한다.

확인하는 것
1. 큐텐으로 나가는 요청에 상품명·이미지·옵션 등이 절대 섞이지 않는다(가격·재고만).
2. 가격 인상은 목표가로, 품절은 재고 0으로 나간다.
3. 드라이런이면 큐텐·시트 어디에도 쓰기가 나가지 않는다.
4. 시트에는 I/J/M/R(·AA) 만, J 는 수식 복구 플래그와 함께 간다.
5. 페이지 갈이·매입가 급등은 경고로만 남고 아무것도 바뀌지 않는다.
"""
import json
import os
import sys
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import sync_core as core  # noqa: E402


class State:
    def __init__(self):
        self.items = {}
        self.qapi_calls = []
        self.sheet_posts = []


def make_servers(state):
    class QAPI(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            method = (q.get("method") or [""])[0]
            params = {k: v[0] for k, v in q.items()}
            state.qapi_calls.append({"method": method, "params": params})
            if method == "CertificationAPI.CreateCertificationKey":
                body = {"ResultCode": "0", "ResultObject": "SAK-TEST"}
            elif method == "ItemsLookup.GetItemDetailInfo":
                code = params.get("ItemCode")
                it = state.items.get(code)
                if not it:
                    body = {"ResultCode": "-10001", "ResultMsg": "no data"}
                else:
                    body = {"ResultCode": "0", "ResultObject": [it]}
            elif method == "ItemsOrder.SetGoodsPriceQty":
                body = {"ResultCode": "0", "ResultMsg": "ok"}
            else:
                body = {"ResultCode": "0"}
            raw = json.dumps(body).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

    class SHEET(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _send(self, obj):
            raw = json.dumps(obj, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if (q.get("action") or [""])[0] == "rows":
                self._send({"ok": True, "rows": state.rows})
            else:
                self._send({"ok": True, "items": [], "listings": {}})

        def do_POST(self):
            n = int(self.headers.get("Content-Length") or 0)
            payload = json.loads(self.rfile.read(n) or b"{}")
            state.sheet_posts.append(payload)
            self._send({"ok": True, "updated": len(payload.get("updates") or []), "failed": 0})

    q = ThreadingHTTPServer(("127.0.0.1", 0), QAPI)
    s = ThreadingHTTPServer(("127.0.0.1", 0), SHEET)
    threading.Thread(target=q.serve_forever, daemon=True).start()
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return q, s


def sheet_row(**kw):
    base = {"row": 20, "A": "z0001", "B": 822, "C": 0.125, "D": 0, "E": 680,
            "F": "테스트 상품", "G": "テスト商品", "H": "", "I": None, "J": 10000,
            "K": 4990, "M": 1998, "R": 10000, "T": "1066578311", "U": "판매중", "Y": "",
            "AA": ""}
    base.update(kw)
    return base


class IntegrationTest(unittest.TestCase):
    def setUp(self):
        self.state = State()
        self.state.rows = []
        self.q, self.s = make_servers(self.state)
        self.qurl = f"http://127.0.0.1:{self.q.server_address[1]}/qapi"
        self.surl = f"http://127.0.0.1:{self.s.server_address[1]}/exec"
        self._env = {k: os.environ.get(k) for k in
                     ("QAPI_BASE_OVERRIDE", "SHEET_WEBHOOK_URL", "MIN_MARGIN_KRW",
                      "FETCH_DELAY", "FETCH_JITTER", "DRY_RUN", "TELEGRAM_BOT_TOKEN")}
        os.environ["QAPI_BASE_OVERRIDE"] = self.qurl
        os.environ["SHEET_WEBHOOK_URL"] = self.surl
        os.environ["MIN_MARGIN_KRW"] = "4000"
        os.environ["FETCH_DELAY"] = "0"
        os.environ["FETCH_JITTER"] = "0"
        os.environ.pop("DRY_RUN", None)
        os.environ.pop("TELEGRAM_BOT_TOKEN", None)

    def tearDown(self):
        for k, v in self._env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.q.shutdown()
        self.s.shutdown()

    def _run(self, rows, items, market, dry_run=False, min_margin=None, soldout_mode="stock0"):
        self.state.rows = rows
        self.state.items = items
        cfg = core.SyncConfig(dry_run=dry_run)
        cfg.soldout_mode = soldout_mode
        if min_margin is not None:
            cfg.min_margin = min_margin
        qoo = core.Qoo10(sak="TEST", base_url=self.qurl, pause_ms=0)
        sheet = core.Sheet(self.surl)
        summary = core.run_sync("테스트", "musinsa", ["판매중"],
                                lambda row: dict(market), qoo, sheet, cfg)
        return summary

    def test_price_up_writes_only_price(self):
        rows = [sheet_row(R=19000, J=19000, M=1998)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998",
                                "ItemQty": "5", "ExpireDate": "2027-12-31"}}
        summary = self._run(rows, items, {"ok": True, "price": 21700, "soldout": False,
                                         "kind": "musinsa"})
        self.assertEqual(summary["price_up"], 1)
        writes = [c for c in self.state.qapi_calls if c["method"] == "ItemsOrder.SetGoodsPriceQty"]
        self.assertEqual(len(writes), 1)
        params = writes[0]["params"]
        self.assertEqual(params["ItemCode"], "1066578311")
        self.assertEqual(params["Price"], "3598")
        self.assertNotIn("Qty", params)                      # 재고는 건드리지 않는다
        for forbidden in ("ItemTitle", "PromotionName", "StandardImage", "Contents"):
            self.assertNotIn(forbidden, params)
        # 시트: R 21700 + M 3598 + J 수식 복구 플래그
        self.assertEqual(len(self.state.sheet_posts), 1)
        upd = self.state.sheet_posts[0]["updates"][0]
        self.assertEqual(upd["row"], 20)
        self.assertEqual(upd["set"]["R"], 21700)
        self.assertEqual(upd["set"]["M"], 3598)
        self.assertTrue(upd["ensure_j"])
        self.assertNotIn("H", upd["set"])
        self.assertNotIn("T", upd["set"])

    def test_soldout_writes_qty_zero(self):
        rows = [sheet_row()]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998", "ItemQty": "9"}}
        summary = self._run(rows, items, {"ok": True, "price": 10000, "soldout": True,
                                          "kind": "musinsa"})
        self.assertEqual(summary["soldout"], 1)
        w = [c for c in self.state.qapi_calls if c["method"] == "ItemsOrder.SetGoodsPriceQty"][0]
        self.assertEqual(w["params"]["Qty"], "0")
        self.assertNotIn("Price", w["params"])
        upd = self.state.sheet_posts[0]["updates"][0]
        self.assertIn("이전재고 9", upd["set"]["AA"])

    def test_restock_after_soldout(self):
        rows = [sheet_row(AA="자동:품절 2026-12-10 (이전재고 12)")]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998", "ItemQty": "0"}}
        summary = self._run(rows, items, {"ok": True, "price": 10000, "soldout": False,
                                          "kind": "musinsa"})
        self.assertEqual(summary["restock"], 1)
        w = [c for c in self.state.qapi_calls if c["method"] == "ItemsOrder.SetGoodsPriceQty"][0]
        self.assertEqual(w["params"]["Qty"], "12")

    def test_dry_run_writes_nothing(self):
        rows = [sheet_row(R=19000, J=19000, M=1998)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998", "ItemQty": "5"}}
        summary = self._run(rows, items, {"ok": True, "price": 21700, "soldout": False,
                                          "kind": "musinsa"}, dry_run=True)
        self.assertEqual(summary["price_up"], 1)
        self.assertFalse([c for c in self.state.qapi_calls
                          if c["method"] == "ItemsOrder.SetGoodsPriceQty"])
        self.assertEqual(self.state.sheet_posts, [])

    def test_page_swap_writes_nothing(self):
        rows = [sheet_row(G="시티브리즈 세론 숏 다운 그레이", R=97400, J=97400)]
        items = {"1066578311": {"ItemTitle": "ポアゼロ毛穴下地", "ItemPrice": "1998", "ItemQty": "5"}}
        summary = self._run(rows, items, {"ok": True, "price": 21700, "soldout": False,
                                          "kind": "musinsa"})
        self.assertEqual(summary["price_up"], 0)
        self.assertEqual(summary["warn"], 1)
        self.assertIn("페이지 갈이", summary["results"][0]["reason"])
        self.assertFalse([c for c in self.state.qapi_calls
                          if c["method"] == "ItemsOrder.SetGoodsPriceQty"])
        self.assertEqual(self.state.sheet_posts, [])

    def test_fetch_fail_writes_nothing(self):
        rows = [sheet_row(R=10000, J=10000)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998", "ItemQty": "5"}}
        summary = self._run(rows, items, {"ok": False, "reason": "프록시 HTTP 429"})
        self.assertEqual(summary["warn"], 1)
        self.assertEqual(self.state.sheet_posts, [])

    def test_no_item_code_skipped(self):
        rows = [sheet_row(T="확인필요", R=10000)]
        summary = self._run(rows, {}, {"ok": True, "price": 10000, "soldout": False})
        self.assertEqual(summary["checked"], 1)
        self.assertEqual(summary["warn"], 0)
        self.assertEqual(summary["no_item_code"], 1)
        self.assertEqual(self.state.sheet_posts, [])

    def test_healthy_row_no_write(self):
        rows = [sheet_row(R=10000, J=10000, M=9998)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "9998", "ItemQty": "5"}}
        summary = self._run(rows, items, {"ok": True, "price": 10000, "soldout": False,
                                          "kind": "musinsa"})
        self.assertEqual(summary["price_up"], 0)
        self.assertEqual(self.state.sheet_posts, [])

    def test_oliveyoung_soldout_never_touches_qoo10(self):
        """올영 품절: 큐텐 재고·가격 모두 그대로, 시트 참고 메모만."""
        rows = [sheet_row(R=11700, J=11700, M=3598, I=13000)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "3598", "ItemQty": "7"}}
        summary = self._run(rows, items, {"ok": True, "price": 13000, "soldout": True,
                                          "kind": "olive_young"}, soldout_mode="notify")
        self.assertEqual(summary["soldout"], 0)
        self.assertEqual(summary["soldout_hold"], 1)
        self.assertFalse([c for c in self.state.qapi_calls
                          if c["method"] == "ItemsOrder.SetGoodsPriceQty"])
        upd = self.state.sheet_posts[0]["updates"][0]
        self.assertIn("참고:올영품절", upd["set"]["AA"])

    def test_oliveyoung_price_up_still_writes_qoo10(self):
        rows = [sheet_row(R=11700, J=11700, M=1998, I=13000)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "1998", "ItemQty": "7"}}
        summary = self._run(rows, items, {"ok": True, "price": 13000, "soldout": False,
                                          "kind": "olive_young"}, soldout_mode="notify")
        self.assertEqual(summary["price_up"], 1)
        w = [c for c in self.state.qapi_calls if c["method"] == "ItemsOrder.SetGoodsPriceQty"]
        self.assertEqual(len(w), 1)
        self.assertIn("Price", w[0]["params"])
        self.assertNotIn("Qty", w[0]["params"])

    def test_sheet_drift_fixed(self):
        # 큐텐 실제가가 시트 M 과 다르면 시트 M 을 실제가로 맞춘다 (가격 변경 없음)
        rows = [sheet_row(R=19000, J=19000, M=1998)]
        items = {"1066578311": {"ItemTitle": "テスト商品", "ItemPrice": "9998", "ItemQty": "5"}}
        summary = self._run(rows, items, {"ok": True, "price": 10000, "soldout": False,
                                          "kind": "musinsa"})
        self.assertEqual(summary["sheet_sync"], 1)
        upd = self.state.sheet_posts[0]["updates"][0]
        self.assertEqual(upd["set"]["M"], 9998)


if __name__ == "__main__":
    unittest.main()
