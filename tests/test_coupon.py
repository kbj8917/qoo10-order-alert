#!/usr/bin/env python3
"""coupon_line() 단위 테스트 — 메가와리 쿠폰 사용 여부 표시.

실측 근거(2026-12-01, 75일 779건):
- `discount` = 구매자가 적용한 메가와리 20% 쿠폰 할인액 (같은 상품에서 20% 주문과 0% 주문이 섞임)
- `total` = orderPrice × orderQty − discount (쿠폰 할인 반영됨)
- `Cart_Discount_Qoo10` = 큐텐 부담 카트쿠폰 (셀러 수취액 영향 없음)
- `Cart_Discount_Seller`/`SellerDiscount` = 판매자 부담 (실측 전건 0)
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import qoo10_alert as qa  # noqa: E402


def order(**kw):
    base = {"orderNo": "TEST", "orderQty": 1, "orderPrice": 1998,
            "discount": 0, "total": 1998, "ShippingRate": 590,
            "shippingRateType": "Charge", "_status": "2"}
    base.update(kw)
    return base


class CouponLineTest(unittest.TestCase):
    def test_mega_coupon_used(self):
        # 판매가 1,998 × 20% = 400 (단가 반올림) → total 1,598
        line = qa.coupon_line(order(discount=400, total=1598))
        self.assertIn("메가와리 쿠폰 -¥400", line)
        self.assertIn("20%", line)
        self.assertIn("셀러 200 / Qoo10보전 200", line)

    def test_mega_coupon_used_multiple_qty(self):
        # 2,398 × 5 = 11,990, 20% = 2,400 → 20.02%도 메가와리로 본다
        line = qa.coupon_line(order(orderPrice=2398, orderQty=5, discount=2400, total=9590))
        self.assertIn("메가와리 쿠폰 -¥2,400", line)
        self.assertIn("셀러 1,200 / Qoo10보전 1,200", line)

    def test_mega_coupon_not_used_full_price(self):
        line = qa.coupon_line(order(discount=0, total=1998))
        self.assertIn("메가와리 쿠폰 미사용", line)
        self.assertIn("정가 결제", line)
        self.assertNotIn("사용 -", line)

    def test_other_discount_is_not_mega(self):
        # 메가와리 이전 판매자 10% 할인 (실측 58건)
        line = qa.coupon_line(order(discount=200, total=1798))
        self.assertIn("메가와리 쿠폰 미사용", line)
        self.assertIn("다른 할인 -¥200", line)
        self.assertIn("10%", line)

    def test_qoo10_cart_coupon_is_shown_as_no_seller_burden(self):
        line = qa.coupon_line(order(discount=500, total=1998, Cart_Discount_Qoo10=500))
        # 카트쿠폰은 total을 바꾸지 않으므로 정가 결제(=메가 미사용)로 표시된다
        self.assertIn("메가와리 쿠폰 미사용", line)
        self.assertIn("큐텐쿠폰 -¥500", line)
        self.assertIn("셀러부담 없음", line)

    def test_mega_and_qoo10_coupon_together(self):
        line = qa.coupon_line(order(discount=400, total=1598, Cart_Discount_Qoo10=300))
        self.assertIn("메가와리 쿠폰 -¥400", line)
        self.assertIn("큐텐쿠폰 -¥300", line)

    def test_shop_coupon_shown(self):
        line = qa.coupon_line(order(discount=0, total=1998, Cart_Discount_Seller=100))
        self.assertIn("샵쿠폰 -¥100", line)

    def test_uppercase_field_names(self):
        line = qa.coupon_line({"OrderPrice": 1998, "OrderQty": 1, "Discount": 400,
                               "Total": 1598, "CartDiscountQoo10": 0})
        self.assertIn("메가와리 쿠폰 -¥400", line)

    def test_no_price_returns_empty(self):
        self.assertEqual(qa.coupon_line({"orderNo": "X", "total": 1598}), "")

    def test_card_places_coupon_line_after_amount(self):
        card = qa.format_order(order(discount=400, total=1598), limit=0)
        lines = card.split("\n")
        amount_i = next(i for i, l in enumerate(lines) if l.startswith("금액: "))
        self.assertTrue(lines[amount_i + 1].startswith("🎟 메가와리 쿠폰"))
        self.assertIn("금액: ¥1,598 + 배송 ¥590", card)

    def test_caption_within_limit_with_coupon_line(self):
        card = qa.format_order(order(discount=400, total=1598,
                                     itemTitle="가" * 300, option="나" * 200))
        self.assertLessEqual(len(card), qa.CAPTION_LIMIT)
        self.assertIn("메가와리 쿠폰", card)


if __name__ == "__main__":
    unittest.main()
