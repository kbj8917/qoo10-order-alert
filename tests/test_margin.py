#!/usr/bin/env python3
"""margin_line() / 금액 표기 단위 테스트.

실측한 Qoo10 ShippingBasic.GetShippingInfo_v2 금액 구조를 고정한다.
- total = 단가 × 수량 − 판매자 할인 (고객 결제 배송비 미포함, 수량 합계)
- ShippingRate = 고객이 별도 결제한 배송비 (shippingRateType=Charge)
정산 기준은 시트 '마진 리스팅' N열과 같은 (total + ShippingRate).
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import qoo10_alert as qa  # noqa: E402

RATE = 8.3689


def order(**kw):
    base = {"orderNo": "TEST", "orderQty": 1, "orderPrice": 1998,
            "discount": 0, "total": 1998, "ShippingRate": 590,
            "shippingRateType": "Charge", "_status": "2"}
    base.update(kw)
    return base


def listing(**kw):
    base = {"buy_krw": 14900, "shipping_krw": 4990, "fee_rate": 0.16}
    base.update(kw)
    return base


class MarginLineTest(unittest.TestCase):
    def test_customer_shipping_is_in_settlement_base(self):
        """정산 기준은 물건 대금 + 고객 결제 배송비 (시트 N열 수식과 동일)."""
        line = qa.margin_line(order(total=1998, ShippingRate=590), listing(), RATE)
        settle = (1998 + 590) * (1 - 0.16) * RATE
        margin = settle - 14900 - 4990
        self.assertIn(f"예상정산 약 {settle:,.0f}원", line)
        self.assertIn(f"순마진 약 {margin:,.0f}원", line)
        self.assertIn("물건 ¥1,998+배송 ¥590", line)
        # 기존 계산(total만 사용)보다 배송비만큼 크게 나와야 한다
        old = 1998 * (1 - 0.16) * RATE - 14900 - 4990
        self.assertGreater(margin, old)
        self.assertAlmostEqual(margin - old, 590 * (1 - 0.16) * RATE, places=0)

    def test_no_shipping_fee_keeps_item_amount_only(self):
        line = qa.margin_line(order(total=1998, ShippingRate=0), listing(), RATE)
        settle = 1998 * (1 - 0.16) * RATE
        self.assertIn(f"예상정산 약 {settle:,.0f}원", line)
        self.assertIn("(물건 ¥1,998 ", line)

    def test_quantity_uses_line_total_and_multiplies_costs(self):
        """total은 수량 합계 금액이므로 다시 곱하지 않고, 매입가·국제배송비만 수량을 곱한다."""
        o = order(orderQty=5, orderPrice=2398, discount=2400, total=9590, ShippingRate=1170)
        line = qa.margin_line(o, listing(buy_krw=12510, shipping_krw=4990, fee_rate=0.26), RATE)
        settle = (9590 + 1170) * (1 - 0.26) * RATE
        margin = settle - 12510 * 5 - 4990 * 5
        self.assertIn(f"예상정산 약 {settle:,.0f}원", line)
        self.assertIn(f"순마진 약 {margin:,.0f}원", line)
        self.assertIn("물건 ¥9,590+배송 ¥1,170", line)

    def test_without_intl_shipping_uses_clear_label(self):
        line = qa.margin_line(order(), listing(shipping_krw=0), RATE)
        self.assertIn("해외배송비 제외 마진", line)
        self.assertNotIn("순마진", line)

    def test_intl_shipping_shown_in_won(self):
        line = qa.margin_line(order(), listing(shipping_krw=2000), RATE)
        self.assertIn("해외배송 2,000원", line)

    def test_fee_rate_percent_and_fraction(self):
        a = qa.margin_line(order(), listing(fee_rate=0.16), RATE)
        b = qa.margin_line(order(), listing(fee_rate=16), RATE)
        c = qa.margin_line(order(), listing(fee_rate="16%"), RATE)
        self.assertEqual(a, b)
        self.assertEqual(a, c)
        self.assertIn("수수료 16%", a)

    def test_sheet_margin_is_appended(self):
        line = qa.margin_line(order(), listing(margin_krw=6246), RATE)
        self.assertIn("· 시트 마진 6,246원", line)

    def test_string_amounts_are_parsed(self):
        o = order(total="2,158", ShippingRate="590", orderQty="2")
        line = qa.margin_line(o, listing(), RATE)
        settle = (2158 + 590) * (1 - 0.16) * RATE
        self.assertIn(f"예상정산 약 {settle:,.0f}원", line)
        self.assertIn("물건 ¥2,158+배송 ¥590", line)

    def test_missing_listing_or_buy_price_returns_empty(self):
        self.assertEqual(qa.margin_line(order(), None, RATE), "")
        self.assertEqual(qa.margin_line(order(), {"fee_rate": 0.16}, RATE), "")
        self.assertEqual(qa.margin_line(order(), listing(buy_krw=0), RATE), "")

    def test_zero_or_missing_amount_returns_empty(self):
        self.assertEqual(qa.margin_line(order(total=0), listing(), RATE), "")

    def test_negative_shipping_is_ignored(self):
        line = qa.margin_line(order(ShippingRate=-100), listing(), RATE)
        settle = 1998 * (1 - 0.16) * RATE
        self.assertIn(f"예상정산 약 {settle:,.0f}원", line)


class CardAmountTest(unittest.TestCase):
    def test_amount_line_shows_item_and_shipping(self):
        text = qa.format_order(order(total=2158, discount=540, orderPrice=2698),
                               listing=listing(), rate=RATE)
        self.assertIn("금액: ¥2,158 + 배송 ¥590", text)
        self.assertIn("물건 ¥2,158+배송 ¥590", text)

    def test_amount_line_without_shipping(self):
        text = qa.format_order(order(total=1998, ShippingRate=0), listing=listing(), rate=RATE)
        self.assertIn("금액: ¥1,998\n", text)

    def test_caption_stays_within_1024_with_long_title(self):
        o = order(itemTitle="아주 긴 일본어 상품명 " * 20, option="옵션 " * 30)
        text = qa.format_order(o, listing=listing(), rate=RATE)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)


if __name__ == "__main__":
    unittest.main()
