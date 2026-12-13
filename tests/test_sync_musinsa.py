#!/usr/bin/env python3
"""sync_musinsa.py 단위 테스트 — 무신사 응답 파싱·품절 판정·안전장치.

실측 근거(2026-12-13): GitHub Actions(미국 IP)에서 무신사 상세 API 직접 호출은 403,
r.jina.ai 프록시로 받은 JSON은 `data.goodsPrice.finalPrice`(쿠폰적용 최대혜택가)와
`data.goodsSaleType`(SALE/SOLDOUT/STOP_SALE)·`data.isOutOfStock` 로 판정한다.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import sync_musinsa as ms  # noqa: E402

JINA_BODY = '''Title:

URL Source: https://goods-detail.musinsa.com/api2/goods/6217533

Markdown Content:
{"meta":{"result":"SUCCESS"},"data":{"goodsNo":6217533,"goodsNm":"쉘주얼 손거울",
"goodsPrice":{"salePrice":23000,"normalPrice":30000,"couponPrice":23000,"finalPrice":21850},
"goodsSaleType":"SALE","isOutOfStock":false,"isSale":false,"isSellPeriod":true,"isSalesCountry":true}}
'''


class ParseTest(unittest.TestCase):
    def test_parse_wrapped_json(self):
        d = ms.parse_goods_json(JINA_BODY)
        self.assertEqual(d["data"]["goodsNo"], 6217533)

    def test_parse_plain_json(self):
        d = ms.parse_goods_json('{"meta":{"result":"SUCCESS"},"data":{"goodsNo":1}}')
        self.assertEqual(d["data"]["goodsNo"], 1)

    def test_parse_garbage(self):
        self.assertIsNone(ms.parse_goods_json("Title: 403 Forbidden"))

    def test_pick_price_priority(self):
        goods = {"goodsPrice": {"finalPrice": 21850, "couponPrice": 23000,
                                "salePrice": 23000, "normalPrice": 30000}}
        self.assertEqual(ms.pick_price(goods), 21850)
        self.assertEqual(ms.pick_price({"goodsPrice": {"couponPrice": 0, "salePrice": 23000}}), 23000)
        self.assertIsNone(ms.pick_price({"goodsPrice": {}}))


class ClassifyTest(unittest.TestCase):
    def test_normal(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isOutOfStock": False,
                                     "isSellPeriod": True, "isSalesCountry": True})
        self.assertTrue(ok)
        self.assertFalse(sold)

    def test_stop_sale(self):
        ok, sold, why = ms.classify({"goodsSaleType": "STOP_SALE"})
        self.assertTrue(sold)
        self.assertEqual(why, "STOP_SALE")

    def test_soldout(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SOLDOUT"})
        self.assertTrue(sold)

    def test_out_of_stock_flag(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isOutOfStock": True})
        self.assertTrue(sold)

    def test_is_sale_false_is_not_soldout(self):
        """실측: 상시판매 상품도 isSale/isSellPeriod 가 false 로 내려온다 → 품절 아님."""
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isOutOfStock": False,
                                     "isSale": False, "isSellPeriod": False,
                                     "sellEndDate": None})
        self.assertTrue(ok)
        self.assertFalse(sold)

    def test_sell_end_passed(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isOutOfStock": False,
                                     "sellEndDate": "2026-01-13T11:00:00"})
        self.assertTrue(sold)
        self.assertEqual(why, "판매기간 종료")

    def test_sell_end_future(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isOutOfStock": False,
                                     "sellEndDate": "2999-12-31T23:59:59"})
        self.assertFalse(sold)

    def test_global_only_is_not_ok(self):
        ok, sold, why = ms.classify({"goodsSaleType": "SALE", "isSalesCountry": False})
        self.assertFalse(ok)
        self.assertFalse(sold)
        self.assertIn("해외", why)

    def test_not_dict(self):
        ok, sold, why = ms.classify(None)
        self.assertFalse(ok)


class GoodsNoTest(unittest.TestCase):
    def test_products_url(self):
        self.assertEqual(ms.extract_goods_no(["https://www.musinsa.com/products/6217533"]), "6217533")

    def test_query_style(self):
        self.assertEqual(ms.extract_goods_no(["https://www.musinsa.com/app/goods/5562723?x=1"]), "5562723")

    def test_missing(self):
        self.assertEqual(ms.extract_goods_no(["https://www.musinsa.com/search"]), "")


class BlockTest(unittest.TestCase):
    def test_block_markers(self):
        self.assertTrue(ms.looks_blocked("Sorry, you have been blocked You are unable to access musinsa.com"))
        self.assertTrue(ms.looks_blocked("Access Denied"))
        self.assertTrue(ms.looks_blocked("Too Many Requests"))
        self.assertTrue(ms.looks_blocked("Title: Attention Required! | Cloudflare"))
        self.assertTrue(ms.looks_blocked("Warning: Target URL returned error 403: Forbidden"))
        self.assertFalse(ms.looks_blocked('{"meta":{"result":"SUCCESS"}}'))

    def test_success_resets_streak(self):
        ms.BREAKER.update({"streak": 5, "tripped": False, "blocked": 0})
        self.assertFalse(ms.BREAKER["tripped"])


class FetchTest(unittest.TestCase):
    def cfg(self):
        import sync_core as core
        c = core.SyncConfig(dry_run=True)
        c.fetch_timeout = 5
        c.fetch_retry = 0
        return c

    def test_fetch_success(self):
        orig = ms.core.http_get
        ms.core.http_get = lambda url, **kw: (JINA_BODY, 200)
        try:
            r = ms.fetch_musinsa({"Q": "https://www.musinsa.com/products/6217533"}, self.cfg())
        finally:
            ms.core.http_get = orig
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["price"], 21850)
        self.assertFalse(r["soldout"])
        self.assertEqual(r["title"], "쉘주얼 손거울")

    def test_fetch_blocked(self):
        orig = ms.core.http_get
        ms.core.http_get = lambda url, **kw: ("Title: 403 Forbidden", 200)
        try:
            r = ms.fetch_musinsa({"Q": "https://www.musinsa.com/products/6217533"}, self.cfg())
        finally:
            ms.core.http_get = orig
        self.assertFalse(r["ok"])
        self.assertIn("파싱", r["reason"])

    def test_fetch_no_goods_no(self):
        r = ms.fetch_musinsa({"Q": "https://www.musinsa.com/search?q=x"}, self.cfg())
        self.assertFalse(r["ok"])
        self.assertIn("상품번호", r["reason"])


if __name__ == "__main__":
    unittest.main()
