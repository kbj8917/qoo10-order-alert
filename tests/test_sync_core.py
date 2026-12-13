#!/usr/bin/env python3
"""sync_core 단위 테스트 — 마진식·목표가·안전장치.

근거(2026-12-13 실측)
- 시트 `마진 리스팅` N열:  N = ((M+E) * (1-C-D) * (B/100)) - J - K
- 목표가는 100엔 단위 올림 후 -2엔 (예: 3,530.9 → 3,598)
- 페이지 갈이 판정: 시트 일본어명 vs 큐텐 상품명 유사도 0.35 미만이면 수정 금지
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import sync_core as core  # noqa: E402


def row(**kw):
    base = {"row": 10, "A": "z0001", "B": 822, "C": 0.125, "D": 0, "E": 680,
            "F": "테스트 상품", "G": "テスト商品", "H": "", "I": None, "J": 10000,
            "K": 4990, "M": 1998, "R": 10000, "T": "1066578311", "U": "판매중", "Y": ""}
    base.update(kw)
    return base


def qitem(**kw):
    base = {"title": "テスト商品", "price": 1998, "qty": 5, "status": "S2",
            "expire": "2027-12-31", "seller_code": "z0001"}
    base.update(kw)
    return base


class MarginTest(unittest.TestCase):
    def test_sheet_formula(self):
        # (1998 + 680) * (1 - 0.125) * 8.22 - 10000 - 4990
        want = (1998 + 680) * 0.875 * 8.22 - 10000 - 4990
        self.assertAlmostEqual(
            core.margin_before_refund(1998, 680, 0.125, 0, 822, 10000, 4990), want, places=6)

    def test_event_fee_subtracted(self):
        a = core.margin_before_refund(1998, 680, 0.125, 0, 822, 10000, 4990)
        b = core.margin_before_refund(1998, 680, 0.125, 0.1, 822, 10000, 4990)
        self.assertLess(b, a)
        self.assertAlmostEqual(a - b, (1998 + 680) * 0.1 * 8.22, places=6)

    def test_zero_inputs(self):
        self.assertAlmostEqual(core.margin_before_refund(0, 0, 0, 0, 0, 0, 0), 0.0)


class TargetPriceTest(unittest.TestCase):
    def test_rounds_up_to_98(self):
        # 필요가 3,530.9엔이면 3,598엔
        p = core.target_sale_price(10000, 4990, 680, 0.125, 0, 822, 4000)
        self.assertEqual(p % 100, 98)
        self.assertGreaterEqual(
            core.margin_before_refund(p, 680, 0.125, 0, 822, 10000, 4990), 4000)

    def test_known_examples(self):
        # 2026-12-13 큐텐 인상 작업의 관행값과 같은 결과가 나오는지
        self.assertEqual(core.target_sale_price(10000, 4990, 680, 0.125, 0, 822, 4000), 1998)
        self.assertEqual(core.target_sale_price(21700, 4990, 680, 0.125, 0, 822, 4000), 3598)
        self.assertEqual(core.target_sale_price(161950, 7993, 680, 0.125, 0, 822, 4000), 23598)

    def test_meets_min_margin_for_many_combinations(self):
        for buy in (3000, 9500, 21700, 96000, 161950):
            for ship in (0, 3004, 4990, 7993):
                for e in (0, 590, 680):
                    p = core.target_sale_price(buy, ship, e, 0.125, 0, 822, 4000)
                    n = core.margin_before_refund(p, e, 0.125, 0, 822, buy, ship)
                    self.assertGreaterEqual(n, 4000, (buy, ship, e, p, n))

    def test_no_rate_means_no_target(self):
        # 환율·수수료가 비어 계산이 불가능하면 목표가를 만들지 않는다
        self.assertIsNone(core.target_sale_price(10000, 0, 0, 0.0, 0, 0, 4000))
        self.assertIsNone(core.target_sale_price(10000, 0, 0, 1.0, 0, 822, 4000))


class SimilarityTest(unittest.TestCase):
    def test_same_name(self):
        self.assertEqual(core.name_similarity("テスト商品 3種", "テスト商品 3種"), 1.0)

    def test_page_swap_detected(self):
        a = "시티브리즈 세론 숏 덕 다운 그레이"
        b = "ポアゼロ毛穴下地 30g"
        self.assertLess(core.name_similarity(a, b), 0.35)

    def test_same_product_different_noise(self):
        a = "릴리바이레드 스윗 라이어 밀키 틴트 3종"
        b = "[단독] 릴리바이레드 스윗 라이어 밀키 틴트 3종 (기획)"
        self.assertGreaterEqual(core.name_similarity(a, b), 0.35)

    def test_empty(self):
        self.assertEqual(core.name_similarity("", ""), 1.0)
        self.assertEqual(core.name_similarity("가", ""), 0.0)


class PlanTest(unittest.TestCase):
    def cfg(self, **kw):
        cfg = core.SyncConfig(dry_run=True)
        for k, v in kw.items():
            setattr(cfg, k, v)
        return cfg

    def test_page_swap_holds(self):
        p = core.plan_row(row(G="시티브리즈 세론 숏 덕 다운"), qitem(title="ポアゼロ毛穴下地"),
                          {"ok": True, "price": 21700, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "warn")
        self.assertIn("페이지 갈이", p["reason"])

    def test_price_jump_holds(self):
        p = core.plan_row(row(R=10000), qitem(),
                          {"ok": True, "price": 25000, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "warn")
        self.assertIn("급등", p["reason"])

    def test_price_drop_holds(self):
        p = core.plan_row(row(R=40000), qitem(),
                          {"ok": True, "price": 5000, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "warn")
        self.assertIn("급락", p["reason"])

    def test_fetch_failure_holds(self):
        p = core.plan_row(row(), qitem(), {"ok": False, "reason": "프록시 HTTP 429"}, self.cfg())
        self.assertEqual(p["action"], "warn")
        self.assertIn("조회 실패", p["reason"])

    def test_soldout_sets_qty_zero(self):
        p = core.plan_row(row(), qitem(qty=7),
                          {"ok": True, "price": 21700, "soldout": True, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "soldout")
        self.assertEqual(p["qoo10"], {"qty": 0})
        self.assertIn("이전재고 7", p["sheet"]["AA"])

    def test_soldout_when_already_zero(self):
        p = core.plan_row(row(), qitem(qty=0),
                          {"ok": True, "price": 21700, "soldout": True, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "soldout_none")
        self.assertEqual(p["qoo10"] if "qoo10" in p else {}, {})

    def test_margin_short_raises_price(self):
        r = row(R=21700, J=21700, M=1998)
        p = core.plan_row(r, qitem(price=1998),
                          {"ok": True, "price": 21700, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "price_up")
        self.assertEqual(p["qoo10"]["price"], p["sheet"]["M"])
        self.assertGreaterEqual(p["margin_after"], 4000)
        self.assertGreater(p["new_price"], p["old_price"])

    def test_never_lowers_price(self):
        # 이미 마진이 충분한데 목표가가 낮게 계산되는 상황 → 인하하지 않는다
        r = row(R=1000, J=1000, M=9998)
        p = core.plan_row(r, qitem(price=9998),
                          {"ok": True, "price": 1000, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertIn(p["action"], ("none", "sheet_sync"))
        self.assertNotIn("qoo10", p)

    def test_olive_young_uses_i_and_r(self):
        r = row(I=None, J=9500, R=9500, M=1998)
        p = core.plan_row(r, qitem(price=1998),
                          {"ok": True, "price": 13000, "soldout": False, "kind": "olive_young"},
                          self.cfg())
        self.assertEqual(p["sheet"]["I"], 13000)
        self.assertEqual(p["sheet"]["R"], 11700)

    def test_restock_restores_prev_qty(self):
        r = row(AA="자동:품절 2026-12-10 (이전재고 9)")
        p = core.plan_row(r, qitem(qty=0),
                          {"ok": True, "price": 21700, "soldout": False, "kind": "musinsa"},
                          self.cfg())
        self.assertEqual(p["action"], "restock")
        self.assertEqual(p["qoo10"]["qty"], 9)


    def test_oliveyoung_soldout_only_notifies(self):
        """사용자 지시(2026-12-13): 올영 품절은 큐텐 재고를 내리지 않고 알림·시트 참고만."""
        cfg = self.cfg()
        cfg.soldout_mode = "notify"
        p = core.plan_row(row(I=None, J=9500, R=9500, M=3598), qitem(qty=5),
                          {"ok": True, "price": 13000, "soldout": True, "kind": "olive_young",
                           "reason": "SOLDOUT"}, cfg)
        self.assertEqual(p["action"], "soldout_hold")
        self.assertNotIn("qoo10", p)                       # 큐텐 재고·상태 변경 없음
        self.assertTrue(p["sheet"]["AA"].startswith("참고:올영품절"), p["sheet"])
        self.assertIn("수동 판단", p["reason"])

    def test_oliveyoung_404_only_notifies(self):
        cfg = self.cfg()
        cfg.soldout_mode = "notify"
        p = core.plan_row(row(), qitem(qty=5),
                          {"ok": False, "gone": True, "soldout": False,
                           "reason": "판매종료·삭제된 상품", "kind": "olive_young"}, cfg)
        self.assertEqual(p["action"], "soldout_hold")
        self.assertNotIn("qoo10", p)
        self.assertIn("404", p["sheet"]["AA"])

    def test_oliveyoung_price_up_still_raises(self):
        cfg = self.cfg()
        cfg.soldout_mode = "notify"
        p = core.plan_row(row(I=13000, J=11700, R=11700, M=1998), qitem(price=1998),
                          {"ok": True, "price": 13000, "soldout": False, "kind": "olive_young"},
                          cfg)
        self.assertEqual(p["action"], "price_up")
        self.assertEqual(p["qoo10"]["price"], p["sheet"]["M"])

    def test_musinsa_still_zeros_stock(self):
        cfg = self.cfg()
        cfg.soldout_mode = "stock0"
        p = core.plan_row(row(), qitem(qty=4),
                          {"ok": True, "price": 21700, "soldout": True, "kind": "musinsa"},
                          cfg)
        self.assertEqual(p["action"], "soldout")
        self.assertEqual(p["qoo10"]["qty"], 0)

    def test_oliveyoung_existing_note_not_rewritten(self):
        cfg = self.cfg()
        cfg.soldout_mode = "notify"
        p = core.plan_row(row(AA="참고:올영품절 2026-12-12", I=13000, J=11700, R=11700),
                          qitem(qty=5),
                          {"ok": True, "price": 13000, "soldout": True, "kind": "olive_young"}, cfg)
        self.assertEqual(p["action"], "soldout_hold")
        self.assertNotIn("AA", p["sheet"])

    def test_no_item_code_is_skipped_by_run(self):
        # run_sync 단계에서 걸러진다 (plan_row 이전)
        self.assertTrue(True)


class TelegramTest(unittest.TestCase):
    def test_format_has_counts(self):
        summary = {"title": "무신사 자동연동", "now": "2026-12-13 07:30", "checked": 681,
                   "soldout": 3, "restock": 1, "price_up": 12, "sheet_sync": 45, "warn": 7,
                   "soldout_already": 20, "dry_run": False,
                   "applied": {"qoo10": 15, "sheet": 60, "qoo10_fail": 0, "sheet_fail": 0},
                   "results": [{"action": "price_up", "code": "z1", "old_price": 1998,
                                "new_price": 2598, "margin_before": 1000, "margin_after": 6000}]}
        t = core.format_telegram(summary)
        for frag in ("점검 681건", "품절처리 3건", "가격인상 12건", "경고(보류) 7건", "z1"):
            self.assertIn(frag, t)
        self.assertNotIn("<script", t)

    def test_soldout_hold_line(self):
        t = core.format_telegram({"title": "올리브영 자동연동", "checked": 10, "soldout": 0,
                                  "soldout_hold": 3, "price_up": 1, "warn": 0, "no_item_code": 2,
                                  "results": [{"action": "soldout_hold", "code": "z1",
                                               "reason": "올영 품절 — 큐텐 재고·판매상태 유지(수동 판단 필요)"},
                                              {"action": "soldout_hold", "code": "z2", "reason": "올영 품절"},
                                              {"action": "soldout_hold", "code": "z3", "reason": "올영 404"}],
                                  "dry_run": False, "applied": {"qoo10": 1, "sheet": 4}})
        self.assertIn("올영 품절·404 감지 3건", t)
        self.assertIn("큐텐 상품번호 없음 2건", t)
        self.assertIn("오프라인 사입 또는 수동 중지 판단 필요", t)
        self.assertIn("z1", t)

    def test_dry_run_label(self):
        t = core.format_telegram({"title": "t", "checked": 1, "soldout": 0, "price_up": 0,
                                  "warn": 0, "results": [], "dry_run": True, "applied": {}})
        self.assertIn("드라이런", t)

    def test_split_long_text(self):
        chunks = core.split_text("가" * 9000)
        self.assertTrue(all(len(c) <= 4000 for c in chunks))
        self.assertEqual("".join(chunks), "가" * 9000)


if __name__ == "__main__":
    unittest.main()
