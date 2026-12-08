#!/usr/bin/env python3
"""스마트세일즈 5% + 외부광고(외부링크) 1% 참고 마진 단위 테스트.

Qoo10 매뉴얼: 두 수수료는 각각 **상품 결제금액(total, 고객 배송비 제외)**에 부과된다(합산 6%).
`ShippingBasic.GetShippingInfo_v2`는 광고 유입 여부를 내려주지 않으므로, 모든 주문 알림에
'발생하면 이만큼'이라는 참고 마진 한 줄(`📣 스마트세일즈5%+외부1% 시 약 ±N원`)을 병기한다.
계산은 기존 순마진에서 `total × 0.06 × 환율`만큼만 더 뺀 값이다(환율·수수료·원가 계산은 동일).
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


def settle_krw(o, fee=0.16, comp_jpy=0.0):
    """정산금액(원) — 기존 margin_line() 1줄과 같은 식."""
    total = float(o.get("total") or 0)
    ship = float(o.get("ShippingRate") or 0)
    return ((total + ship) * (1 - fee) + comp_jpy) * RATE


def ad_line(o, listing_=None, rate=RATE):
    text = qa.margin_line(o, listing_ or listing(), rate)
    return text.split("\n")[-1]


class AdFeeConstantsTest(unittest.TestCase):
    def test_combined_rate_is_six_percent(self):
        self.assertAlmostEqual(qa.SMART_SALES_RATE, 0.05)
        self.assertAlmostEqual(qa.EXTERNAL_AD_RATE, 0.01)
        self.assertAlmostEqual(qa.AD_FEE_RATE, 0.06)


class AdFeeLineTest(unittest.TestCase):
    def test_fourth_line_of_margin_block(self):
        lines = qa.margin_line(order(), listing(), RATE).split("\n")
        self.assertEqual(len(lines), 4)
        self.assertTrue(lines[3].startswith("📣 스마트세일즈5%+외부1% 시 약 "))
        self.assertIn("원", lines[3])

    def test_value_is_net_margin_minus_six_percent_of_total(self):
        """참고 마진 = 순마진 − total × 6% × 환율 (배송비 590엔은 부과 대상 아님)."""
        o = order(total=1998, ShippingRate=590)
        margin = settle_krw(o) - 14900 - 4990
        ad = 1998 * 0.06 * RATE
        line = ad_line(o)
        self.assertIn(f"{margin - ad:+,.0f}원", line)
        # 순마진(3줄)과 참고마진(4줄)의 차이는 정확히 6% 차감분이다
        three = qa.margin_line(o, listing(), RATE).split("\n")[2]
        self.assertIn(f"{margin:+,.0f}원", three)

    def test_base_excludes_customer_shipping(self):
        """고객 배송비가 붙어도 광고비 기준은 물건 대금(total)뿐 → 두 주문의 차감액이 같다."""
        a = order(total=1998, ShippingRate=590)
        b = order(total=1998, ShippingRate=0)
        ad = 1998 * 0.06 * RATE
        for o in (a, b):
            lines = qa.margin_line(o, listing(), RATE).split("\n")
            margin = settle_krw(o) - 14900 - 4990
            self.assertIn(f"{margin:+,.0f}원", lines[2])
            self.assertIn(f"{margin - ad:+,.0f}원", lines[3])
        self.assertEqual(ad_line(a), "📣 스마트세일즈5%+외부1% 시 약 -2,700원 (적자)")
        self.assertIn("-6,848원", ad_line(b))   # 정산금액이 배송비만큼 작아 순마진도 작다

    def test_mega_coupon_uses_discounted_total(self):
        """메가와리 주문은 할인 반영된 total 기준으로 6%를 뗀다(정가 orderPrice 아님)."""
        o = order(orderPrice=3498, total=2798, discount=700, ShippingRate=0)
        margin = settle_krw(o, comp_jpy=350) - 20000 - 3004
        line = ad_line(o, listing(buy_krw=20000, shipping_krw=3004))
        self.assertIn(f"{margin - 2798 * 0.06 * RATE:+,.0f}원", line)
        self.assertNotIn(f"{margin - 3498 * 0.06 * RATE:+,.0f}원", line)

    def test_multiple_units_total_is_already_summed(self):
        o = order(orderQty=5, orderPrice=2398, discount=2400, total=9590, ShippingRate=1170)
        margin = settle_krw(o, fee=0.26, comp_jpy=1200) - 12510 * 5 - 4990
        line = ad_line(o, listing(buy_krw=12510, fee_rate=0.26))
        self.assertIn(f"{margin - 9590 * 0.06 * RATE:+,.0f}원", line)

    def test_positive_shows_plus_sign_without_marker(self):
        line = ad_line(order(), listing(buy_krw=8000))
        self.assertIn("시 약 +", line)
        self.assertNotIn("적자", line)
        self.assertNotIn("해외배송비 제외", line)

    def test_deficit_is_marked(self):
        """6%가 붙으면 적자로 돌아서는 주문은 부호와 함께 '적자'를 밝힌다."""
        line = ad_line(order(), listing(buy_krw=14900))
        self.assertIn("시 약 -", line)
        self.assertIn("(적자)", line)

    def test_without_intl_shipping_marks_exclusion(self):
        """국제배송비 미입력이면 3줄과 같은 톤으로 '해외배송비 제외'를 밝힌다."""
        line = ad_line(order(), listing(shipping_krw=0))
        self.assertIn("(해외배송비 제외)", line)
        self.assertNotIn("순마진", line)

    def test_deficit_and_exclusion_together(self):
        line = ad_line(order(), listing(buy_krw=17500, shipping_krw=0))
        self.assertIn("(적자 · 해외배송비 제외)", line)

    def test_uses_pricing_buy_price(self):
        """실시간 최저 매입가가 있으면 4줄도 그 매입가 기준 순마진에서 계산한다."""
        o = order()
        margin = settle_krw(o) - 7000 - 4990
        line = qa.margin_line(o, listing(), RATE, pricing={"buy_krw": 7000}).split("\n")[-1]
        self.assertIn(f"{margin - 1998 * 0.06 * RATE:+,.0f}원", line)

    def test_no_margin_line_when_buy_price_missing(self):
        self.assertEqual(qa.margin_line(order(), {"fee_rate": 0.16}, RATE), "")


class AdFeeCardTest(unittest.TestCase):
    def test_card_shows_reference_line_right_below_net_margin(self):
        text = qa.format_order(order(), listing=listing(), rate=RATE, limit=0)
        lines = text.split("\n")
        i = next(i for i, l in enumerate(lines) if l.startswith("📣 "))
        self.assertRegex(lines[i - 1], r"^[📈📉] ")
        self.assertIn("스마트세일즈5%+외부1% 시 약 ", lines[i])

    def test_card_places_reference_before_basis_and_link(self):
        pricing = {"buy_krw": 7000, "basis": "최저 매입가: 7,000원 (시트 기준)"}
        text = qa.format_order(order(), listing=listing(), rate=RATE,
                               pricing=pricing, limit=0)
        lines = text.split("\n")
        i = next(i for i, l in enumerate(lines) if l.startswith("📣 "))
        self.assertTrue(lines[i + 1].startswith("🏷 "))

    def test_worst_case_caption_stays_within_limit(self):
        """가장 긴 조건(긴 제목·옵션·메모·상태·근거·링크·판매자코드)에서도 1024자 이내."""
        o = order(
            itemTitle="【新作】マスカラ ボリュームロング 12g ブラック " * 12,
            option="ブラック×ピンク セット 2個 " * 12,
            shippingMsg="부재 시 경비실에 맡겨 주세요. " * 10,
            sellerItemCode="z0505",
            total=5990, orderPrice=7490, discount=1500, ShippingRate=1230,
        )
        pricing = {"buy_krw": 42000,
                   "basis": "최저 매입가: 42,000원 (URL1 차단(403) · URL2 실시간 45,000 · 시트 46,000 · 네이버 최저가 44,000)"}
        ls = listing(buy_krw=46000, shipping_krw=7736, fee_rate=0.26,
                     url="https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A123456789",
                     url2="https://www.musinsa.com/products/7787467")
        text = qa.format_order(o, bundle_count=3, listing=ls, rate=8.4921,
                               status_line="상태: 배송요청(신규) — 입금 확인 완료, 발주 가능 · " * 4,
                               pricing=pricing)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)
        self.assertIn("📣 스마트세일즈5%+외부1% 시 약 ", text)

    def test_caption_limit_kept_with_max_length_numbers(self):
        """큰 금액(콤마 포함)·적자 표기에서도 줄이 통째로 들어간다."""
        o = order(total=1234567, ShippingRate=98765, orderQty=99,
                  orderPrice=1500000, discount=9999)
        ls = listing(buy_krw=9876543, shipping_krw=123456, fee_rate=0.26)
        text = qa.format_order(o, listing=ls, rate=8.4921)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)
        self.assertRegex(text, r"📣 스마트세일즈5%\+외부1% 시 약 [+-][\d,]+원")


if __name__ == "__main__":
    unittest.main()
