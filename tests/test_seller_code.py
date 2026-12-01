#!/usr/bin/env python3
"""판매자상품코드(sellerItemCode) 표시 단위 테스트.

근거(공식 스펙 `ShippingBasic.GetShippingInfo_v2`):
- `ResultObject$$sellerItemCode` = 판매자상품코드 (같은 응답의 `itemCode` = Qoo10 상품번호)
- 셀러가 상품 등록 때 직접 붙이는 관리코드로, 마진 시트 `마진 리스팅` A열과 같은 값이다(예: `z0505`).
- 상품을 나중에 손으로 등록했거나 코드를 안 넣은 상품은 빈 값으로 내려올 수 있다 → 그때는 빈칸을 남기지 않는다.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import qoo10_alert as qa  # noqa: E402

RATE = 8.3689


def setUpModule():
    """번역 API 호출을 끊어 카드 줄 배치를 고정한다(테스트가 외부 응답에 흔들리지 않게)."""
    global _orig_translate
    _orig_translate = qa.translate_ja_to_ko
    qa.translate_ja_to_ko = lambda s: ""


def tearDownModule():
    qa.translate_ja_to_ko = _orig_translate


def order(**kw):
    base = {"orderNo": "TEST", "orderQty": 1, "orderPrice": 1998,
            "discount": 0, "total": 1998, "ShippingRate": 590,
            "shippingRateType": "Charge", "_status": "2",
            "itemCode": "1044741588", "sellerItemCode": "z0505",
            "itemTitle": "マスカラ", "option": "ブラック"}
    base.update(kw)
    return base


def card(o, **kw):
    return qa.format_order(o, **kw)


class SellerCodeFieldTest(unittest.TestCase):
    def test_reads_seller_item_code(self):
        self.assertEqual(qa.seller_item_code(order()), "z0505")

    def test_uppercase_field_name(self):
        o = order()
        o.pop("sellerItemCode")
        o["SellerItemCode"] = "z0444"
        self.assertEqual(qa.seller_item_code(o), "z0444")

    def test_blank_and_missing_are_empty(self):
        self.assertEqual(qa.seller_item_code(order(sellerItemCode="")), "")
        o = order()
        o.pop("sellerItemCode")
        self.assertEqual(qa.seller_item_code(o), "")

    def test_sheet_fallback_when_api_empty(self):
        """API가 비어 있으면 시트 웹훅의 seller_code(A열)를 쓴다."""
        self.assertEqual(
            qa.seller_item_code(order(sellerItemCode=""), {"seller_code": "z0505"}),
            "z0505")

    def test_api_value_wins_over_sheet(self):
        self.assertEqual(
            qa.seller_item_code(order(sellerItemCode="z0505"), {"seller_code": "z9999"}),
            "z0505")

    def test_strips_whitespace(self):
        self.assertEqual(qa.seller_item_code(order(sellerItemCode="  z0505 ")), "z0505")


class ItemCodesLineTest(unittest.TestCase):
    def test_seller_code_and_item_code(self):
        line = qa.item_codes_line(order())
        self.assertEqual(line, "🔖 판매자상품코드 z0505 · 상품번호 1044741588")

    def test_no_awkward_blank_when_seller_code_empty(self):
        line = qa.item_codes_line(order(sellerItemCode=""))
        self.assertEqual(line, "🔖 상품번호 1044741588")
        self.assertNotIn("판매자상품코드", line)
        self.assertNotIn("·", line)

    def test_no_line_when_both_empty(self):
        self.assertEqual(qa.item_codes_line({"orderNo": "TEST"}), "")

    def test_html_escaped(self):
        line = qa.item_codes_line(order(sellerItemCode="a&b"))
        self.assertIn("a&amp;b", line)
        self.assertNotIn("a&b", line)


class CardPlacementTest(unittest.TestCase):
    def test_new_order_card_has_seller_code_line(self):
        text = card(order())
        self.assertIn("🔖 판매자상품코드 z0505 · 상품번호 1044741588", text)

    def test_line_sits_below_option_and_above_qty(self):
        lines = card(order()).split("\n")
        idx = next(i for i, l in enumerate(lines) if l.startswith("🔖 "))
        self.assertTrue(lines[idx - 1].startswith("옵션: "))
        self.assertTrue(lines[idx + 1].startswith("수량: "))

    def test_payment_transition_card(self):
        text = card(order(_status="2"), header="💳 결제완료 (발주 가능!)",
                    status_line="상태: 배송요청(신규) — 입금 확인 완료, 발주 가능")
        self.assertIn("💳 결제완료 (발주 가능!)", text)
        self.assertIn("판매자상품코드 z0505", text)

    def test_cancel_claim_card(self):
        o = order(_status="3")
        o["claimReason"] = "구매자 변심"
        text = card(o, header="❌ 주문 취소/클레임", status_line="클레임: 취소")
        self.assertIn("❌ 주문 취소/클레임", text)
        self.assertIn("판매자상품코드 z0505", text)

    def test_claim_without_order_body_has_no_code_line(self):
        """클레임 API가 주문번호만 준 경우에도 깨지지 않고 코드 줄이 남지 않는다."""
        text = card({"orderNo": "999"}, header="❌ 주문 취소/클레임", status_line="클레임: 취소")
        self.assertNotIn("🔖", text)
        self.assertIn("주문번호: 999", text)

    def test_listing_seller_code_fills_missing_api_value(self):
        text = card(order(sellerItemCode=""), listing={"seller_code": "z0505"})
        self.assertIn("🔖 판매자상품코드 z0505", text)

    def test_caption_limit_with_long_title_and_code(self):
        long_title = "【新作】マスカラ ボリューム" * 12       # 150자 안팎
        long_opt = "ブラック" * 20
        text = card(order(itemTitle=long_title, option=long_opt),
                    listing={"buy_krw": 14900, "shipping_krw": 4990, "fee_rate": 0.16},
                    rate=RATE)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)
        self.assertIn("판매자상품코드 z0505", text)


class SummaryTest(unittest.TestCase):
    def test_summary_shows_seller_code(self):
        text = qa.format_summary([order(), order(orderNo="2")], 2)
        self.assertIn("[z0505]", text)
        self.assertIn("— 2개 발주", text)

    def test_summary_without_code_has_no_brackets(self):
        text = qa.format_summary([order(sellerItemCode="")], 1)
        self.assertIn("• ", text)
        self.assertNotIn("[]", text)
        self.assertNotIn("[", text)


if __name__ == "__main__":
    unittest.main()
