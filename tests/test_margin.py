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


def settle_krw(o, fee, comp_jpy=0.0):
    """정산금액(원) — 물건 대금에 이용료, 고객 배송비는 10%만 뗀다(QSM 실측)."""
    total = float(o.get("total") or 0)
    ship = float(o.get("ShippingRate") or 0)
    return (total * (1 - fee) + ship * (1 - qa.CUSTOMER_SHIP_FEE_RATE)
            + comp_jpy) * RATE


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
    def test_margin_block_four_lines(self):
        """예상정산 / 내 비용 / 순마진 세 줄 아래에 광고 참고마진 한 줄이 붙는다."""
        lines = qa.margin_line(order(), listing(), RATE).split("\n")
        self.assertEqual(len(lines), 4)
        self.assertTrue(lines[0].startswith("💵 예상정산: "))
        self.assertTrue(lines[1].startswith("🧾 내 비용: "))
        self.assertRegex(lines[2], r"^[📈📉] ")
        self.assertTrue(lines[3].startswith("📣 스마트세일즈5% 별도 시 약 "))

    def test_customer_shipping_is_in_settlement_base(self):
        """정산 기준은 물건 대금 + 고객 결제 배송비, 배송비는 10%만 뗀다(시트 N열 수식과 동일)."""
        line = qa.margin_line(order(total=1998, ShippingRate=590), listing(), RATE)
        settle = (1998 * (1 - 0.16) + 590 * 0.90) * RATE
        margin = settle - 14900 - 4990
        self.assertIn(f"예상정산: {settle:,.0f}원", line)
        self.assertIn(f"순마진: {margin:,.0f}원", line)
        self.assertIn("물건 ¥1,998+배송 ¥590", line)
        # 수수료를 뺀 금액이 1줄 괄호 안에 보여야 한다 (물건 16% + 배송 10%)
        self.assertIn(f"-{(1998 * 0.16 + 590 * 0.10) * RATE:,.0f}원", line)
        self.assertIn("수수료 물건 16%+배송 10%", line)
        # 기존 계산(total만 사용)보다 배송비 90%만큼 크게 나와야 한다
        old = 1998 * (1 - 0.16) * RATE - 14900 - 4990
        self.assertGreater(margin, old)
        self.assertAlmostEqual(margin - old, 590 * 0.90 * RATE, places=0)

    def test_no_shipping_fee_keeps_item_amount_only(self):
        line = qa.margin_line(order(total=1998, ShippingRate=0), listing(), RATE)
        settle = 1998 * (1 - 0.16) * RATE
        self.assertIn(f"예상정산: {settle:,.0f}원", line)
        self.assertIn("(물건 ¥1,998 ", line)
        self.assertNotIn("+배송", line)

    def test_quantity_uses_line_total_and_multiplies_only_buy_price(self):
        """total은 수량 합계 금액이므로 다시 곱하지 않고, 매입가만 수량을 곱한다.

        국제배송비는 합포장 기준으로 주문당 1회만 뺀다(KSE 라이트는 2~3개도 한 건).
        """
        o = order(orderQty=5, orderPrice=2398, discount=2400, total=9590, ShippingRate=1170)
        line = qa.margin_line(o, listing(buy_krw=12510, shipping_krw=4990, fee_rate=0.26), RATE)
        # 메가와리 보전분(할인액 절반 1,200엔)은 수수료를 뗀 뒤 정산에 더해진다
        settle = settle_krw(o, 0.26, comp_jpy=1200)
        buy_total = 12510 * 5
        margin = settle - buy_total - 4990
        self.assertIn(f"예상정산: {settle:,.0f}원", line)
        self.assertIn(f"순마진: +{margin:,.0f}원", line)
        self.assertIn("물건 ¥9,590+배송 ¥1,170+보전 ¥1,200", line)
        # 수량이 2 이상이면 단가×수량 합계로 보여준다
        self.assertIn(f"구매 {buy_total:,.0f}원(12,510×5)", line)
        self.assertIn("국제배송 4,990원(합포장 1회)", line)

    def test_two_units_charge_intl_shipping_once(self):
        """1250340497 실측: 2개 주문에 국제배송비를 2배로 곱해 29,492원이 됐다 → 1회만 뺀다."""
        o = order(orderQty=2, orderPrice=7110, total=14220, ShippingRate=0)
        line = qa.margin_line(o, listing(buy_krw=7110, shipping_krw=7636), RATE)
        self.assertIn("구매 14,220원(7,110×2)", line)
        self.assertIn("국제배송 7,636원", line)
        self.assertIn(f"내 비용: {14220 + 7636:,.0f}원", line)
        self.assertNotIn("15,272", line)

    def test_without_intl_shipping_uses_clear_label(self):
        line = qa.margin_line(order(), listing(shipping_krw=0), RATE)
        self.assertIn("해외배송비 제외 마진", line)
        self.assertNotIn("순마진", line)
        self.assertIn("국제배송 미입력", line)

    def test_intl_shipping_shown_in_won(self):
        line = qa.margin_line(order(), listing(shipping_krw=2000), RATE)
        self.assertIn("국제배송 2,000원", line)

    def test_margin_percent_is_against_settlement(self):
        line = qa.margin_line(order(), listing(), RATE)
        settle = settle_krw(order(total=1998, ShippingRate=590), 0.16)
        margin = settle - 14900 - 4990
        pct = margin / ((1998 + 590) * RATE) * 100
        self.assertIn(f"({pct:.1f}%)", line)

    def test_profit_uses_up_arrow_and_plus_sign(self):
        line = qa.margin_line(order(), listing(buy_krw=8000, shipping_krw=4990, fee_rate=0.26), RATE)
        self.assertIn("📈 순마진: +", line)

    def test_fee_rate_percent_and_fraction(self):
        a = qa.margin_line(order(), listing(fee_rate=0.16), RATE)
        b = qa.margin_line(order(), listing(fee_rate=16), RATE)
        c = qa.margin_line(order(), listing(fee_rate="16%"), RATE)
        self.assertEqual(a, b)
        self.assertEqual(a, c)
        self.assertIn("물건 16%", a)

    def test_sheet_margin_is_appended(self):
        line = qa.margin_line(order(), listing(margin_krw=6246), RATE)
        self.assertIn("· 시트 6,246원", line)

    def test_string_amounts_are_parsed(self):
        o = order(total="2,158", ShippingRate="590", orderQty="2")
        line = qa.margin_line(o, listing(), RATE)
        settle = (2158 * (1 - 0.16) + 590 * 0.90) * RATE
        self.assertIn(f"예상정산: {settle:,.0f}원", line)
        self.assertIn("물건 ¥2,158+배송 ¥590", line)
        self.assertIn("구매 29,800원(14,900×2)", line)

    def test_missing_listing_or_buy_price_returns_empty(self):
        self.assertEqual(qa.margin_line(order(), None, RATE), "")
        self.assertEqual(qa.margin_line(order(), {"fee_rate": 0.16}, RATE), "")
        self.assertEqual(qa.margin_line(order(), listing(buy_krw=0), RATE), "")

    def test_zero_or_missing_amount_returns_empty(self):
        self.assertEqual(qa.margin_line(order(total=0), listing(), RATE), "")

    def test_negative_shipping_is_ignored(self):
        line = qa.margin_line(order(ShippingRate=-100), listing(), RATE)
        settle = 1998 * (1 - 0.16) * RATE
        self.assertIn(f"예상정산: {settle:,.0f}원", line)


class CardAmountTest(unittest.TestCase):
    def test_amount_line_shows_item_and_shipping(self):
        text = qa.format_order(order(total=2158, discount=540, orderPrice=2698),
                               listing=listing(), rate=RATE)
        self.assertIn("금액: ¥2,158 + 배송 ¥590", text)
        self.assertIn("물건 ¥2,158+배송 ¥590", text)
        self.assertIn("\n💵 예상정산: ", text)
        self.assertIn("\n🧾 내 비용: ", text)
        self.assertRegex(text, r"\n[📈📉] 순마진: ")

    def test_amount_line_without_shipping(self):
        text = qa.format_order(order(total=1998, ShippingRate=0), listing=listing(), rate=RATE)
        self.assertIn("금액: ¥1,998\n", text)

    def test_caption_stays_within_1024_with_long_title(self):
        o = order(itemTitle="아주 긴 일본어 상품명 " * 20, option="옵션 " * 30)
        text = qa.format_order(o, listing=listing(), rate=RATE)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)


class UrlParsingTest(unittest.TestCase):
    """시트 H열·Q열·Y열 어디에 URL이 몇 개 들어 있어도 1~2개로 정리한다."""

    def test_two_urls_in_one_cell_by_newline_comma_space(self):
        cell = ("https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A1\n"
                "https://www.musinsa.com/products/7787467")
        self.assertEqual(qa.parse_urls(cell), [
            "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A1",
            "https://www.musinsa.com/products/7787467"])
        self.assertEqual(len(qa.parse_urls("https://a.com/1, https://b.com/2")), 2)
        self.assertEqual(len(qa.parse_urls("https://a.com/1 https://b.com/2")), 2)

    def test_duplicates_and_extra_urls(self):
        self.assertEqual(qa.parse_urls("https://a.com/1 https://a.com/1"), ["https://a.com/1"])
        self.assertEqual(len(qa.parse_urls("https://a.com/1 https://b.com/2 https://c.com/3")), 2)

    def test_trailing_punctuation_is_trimmed(self):
        self.assertEqual(qa.parse_urls("매입처: https://a.com/1)."), ["https://a.com/1"])

    def test_listing_url_fields_are_merged(self):
        listing = {"url": "https://a.com/1", "url2": "https://b.com/2", "urls": ["https://c.com/3"]}
        self.assertEqual(qa.extract_listing_urls(listing), ["https://a.com/1", "https://b.com/2"])

    def test_listing_without_url(self):
        self.assertEqual(qa.extract_listing_urls({"buy_krw": 1000}), [])
        self.assertEqual(qa.extract_listing_urls(None), [])


class ShippingEstimateTest(unittest.TestCase):
    """2026-10 KSE 실청구서(156건) 요율로 추정한다: 엔화 요율 × 환율 + 수출목록변환 165원."""

    def test_invoice_rate_to_won(self):
        self.assertEqual(qa.kse_ship_krw(330, 8.32), 2911)    # KSE Light 0.1kg
        self.assertEqual(qa.kse_ship_krw(360, 8.32), 3160)    # KSE Light 0.25kg
        self.assertEqual(qa.kse_ship_krw(525, 8.32), 4533)    # 일반 0.25kg
        self.assertEqual(qa.kse_ship_krw(590, 8.32), 5074)    # 일반 0.5kg
        self.assertEqual(qa.kse_ship_krw(680, 8.32), 5823)    # 일반 0.75kg
        self.assertEqual(qa.kse_ship_krw(910, 8.32), 7736)    # 일반 2.0kg
        # 10월 청구 환율(8.6024)로 계산하면 Light 0.1kg가 실제 청구대로 3,004원
        self.assertEqual(qa.kse_ship_krw(330, 8.6024), 3004)

    def test_light_small_makeup(self):
        self.assertEqual(qa.estimate_intl_shipping("라카 데빌 멜팅 립 틴트 4g"), 2911)
        self.assertEqual(qa.estimate_intl_shipping("클리오 아이라이너"), 2911)
        self.assertEqual(qa.estimate_intl_shipping("롬앤 주시 틴트 미니"), 2911)

    def test_small_compact(self):
        self.assertEqual(qa.estimate_intl_shipping("클리오 킬커버 쿠션"), 4533)
        self.assertEqual(qa.estimate_intl_shipping("더샘 블러셔 팔레트"), 4533)

    def test_makeup_shape_beats_skincare_keyword(self):
        """'마스크 핏 쿠션'이 마스크(스킨케어)로 먼저 빠지지 않고 0.25kg(쿠션)로 잡혀야 한다."""
        self.assertEqual(qa.estimate_intl_shipping("마스크 핏 쿠션"), 4533)
        self.assertEqual(qa.estimate_intl_shipping("아이브로우 펜슬"), 2911)
        self.assertEqual(qa.estimate_intl_shipping("브로우 펜슬"), 2911)
        self.assertEqual(qa.estimate_intl_shipping("수분 크림"), 5074)
        self.assertEqual(qa.estimate_intl_shipping("진정 마스크팩 10매"), 5074)

    def test_skincare(self):
        self.assertEqual(qa.estimate_intl_shipping("유시몰 핸드크림"), 5074)
        self.assertEqual(qa.estimate_intl_shipping("토리든 세럼"), 5074)

    def test_bulk_or_set(self):
        self.assertEqual(qa.estimate_intl_shipping("닥터지 2개 세트"), 5823)
        self.assertEqual(qa.estimate_intl_shipping("히알루론 세럼패드 70매"), 5823)
        self.assertEqual(qa.estimate_intl_shipping("대용량 바디워시"), 5823)

    def test_bulky_goods(self):
        self.assertEqual(qa.estimate_intl_shipping("스탠리 텀블러 473ml"), 5823)
        self.assertEqual(qa.estimate_intl_shipping("노스페이스 아우터"), 7736)

    def test_default_is_0_5kg(self):
        self.assertEqual(qa.estimate_intl_shipping("이름 모를 잡화"), 5074)
        self.assertEqual(qa.estimate_intl_shipping(""), 5074)

    def test_rate_is_applied(self):
        self.assertEqual(qa.estimate_intl_shipping("립 틴트", 8.6024), 3004)


PAGE_JSONLD = """<html><head>
<script type="application/ld+json">{"@type":"Product","offers":[{"price":"8840","priceCurrency":"KRW"}]}</script>
</head><body>\uc0c1\ud488</body></html>"""

PAGE_META = """<html><head>
<meta property="product:price:amount" content="8,840"/>
<meta property="product:price:currency" content="KRW"/>
</head></html>"""

PAGE_SALE = '<html><script>var opt = {"salePrice":8840,"originPrice":12000};</script></html>'

PAGE_BLOCKED = "<html><body>Access Denied</body></html>"


class PagePriceTest(unittest.TestCase):
    def test_jsonld(self):
        self.assertEqual(qa.extract_page_price(PAGE_JSONLD), (8840.0, "KRW", "JSON-LD"))

    def test_meta(self):
        self.assertEqual(qa.extract_page_price(PAGE_META), (8840.0, "KRW", "meta"))

    def test_embedded_sale_price(self):
        self.assertEqual(qa.extract_page_price(PAGE_SALE), (8840.0, "KRW", "salePrice"))

    def test_not_found(self):
        self.assertIsNone(qa.extract_page_price(PAGE_BLOCKED))

    def test_lowest_offer_wins(self):
        page = ('<script type="application/ld+json">{"offers":['
                '{"price":"9900","priceCurrency":"KRW"},'
                '{"price":"7900","priceCurrency":"KRW"}]}</script>')
        self.assertEqual(qa.extract_page_price(page)[0], 7900)


LISTING = {"buy_krw": 8000, "fee_rate": 0.26, "ko_title": "라카 데빌 멜팅 립 틴트",
           "shipping_krw": 4990}
URL_A = "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A1"
URL_B = "https://www.musinsa.com/products/7787467"


def fetcher(mapping):
    """url → (price, status) 가짜 매입처 조회."""
    return lambda url: mapping.get(url, (None, "차단(403)"))


class ResolvePricingTest(unittest.TestCase):
    def setUp(self):
        self._env = os.environ.get("PRICE_LOOKUP")
        os.environ["PRICE_LOOKUP"] = "1"

    def tearDown(self):
        if self._env is None:
            os.environ.pop("PRICE_LOOKUP", None)
        else:
            os.environ["PRICE_LOOKUP"] = self._env

    def test_single_url_cheaper_than_sheet(self):
        listing = dict(LISTING, url=URL_A)
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=fetcher({URL_A: (7000, "ok")}),
                               naver_fetcher=lambda q: (7500, "ok"))
        self.assertEqual(p["buy_krw"], 7000)
        self.assertIn("URL1 실시간 기준", p["basis"])
        self.assertIn("최저 매입가: 7,000원", p["basis"])
        self.assertIn("시트 8,000", p["basis"])
        self.assertIn("네이버 최저가 7,500", p["basis"])

    def test_two_urls_take_the_lowest(self):
        listing = dict(LISTING, url=URL_A, url2=URL_B)
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=fetcher({URL_A: (7600, "ok"), URL_B: (6900, "ok")}),
                               naver_fetcher=lambda q: (None, "미설정"))
        self.assertEqual(p["buy_krw"], 6900)
        self.assertIn("URL2 실시간 기준", p["basis"])
        self.assertIn("URL1 실시간 7,600", p["basis"])

    def test_blocked_url_falls_back_to_sheet(self):
        listing = dict(LISTING, url=URL_A)
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=fetcher({URL_A: (None, "차단(403)")}),
                               naver_fetcher=lambda q: (None, "미설정"))
        self.assertEqual(p["buy_krw"], 8000)
        self.assertIn("시트 기준", p["basis"])
        self.assertIn("URL1 차단(403)", p["basis"])
        self.assertIn("네이버 미설정", p["basis"])

    def test_naver_can_win(self):
        listing = dict(LISTING, url=URL_A)
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=fetcher({URL_A: (None, "타임아웃")}),
                               naver_fetcher=lambda q: (7200, "ok"))
        self.assertEqual(p["buy_krw"], 7200)
        self.assertIn("네이버 최저가 기준", p["basis"])

    def test_absurdly_low_live_price_is_ignored(self):
        """시트 매입가의 절반보다 싼 실시간 값은 다른 상품을 집은 것으로 보고 버린다."""
        listing = dict(LISTING, url=URL_A)
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=fetcher({URL_A: (1200, "ok")}),
                               naver_fetcher=lambda q: (None, "미설정"))
        self.assertEqual(p["buy_krw"], 8000)
        self.assertIn("URL1 무시(급락)", p["basis"])

    def test_lookup_can_be_turned_off(self):
        os.environ["PRICE_LOOKUP"] = "0"
        listing = dict(LISTING, url=URL_A)
        calls = []
        p = qa.resolve_pricing(order(), listing, RATE,
                               live_fetcher=lambda u: calls.append(u) or (1000, "ok"),
                               naver_fetcher=lambda q: (1000, "ok"))
        self.assertEqual(p["buy_krw"], 8000)
        self.assertEqual(calls, [])

    def test_no_buy_price_at_all(self):
        self.assertIsNone(qa.resolve_pricing(order(), {"fee_rate": 0.26}, RATE,
                                             live_fetcher=lambda u: (None, "실패"),
                                             naver_fetcher=lambda q: (None, "미설정")))

    def test_fetcher_exception_does_not_break_alert(self):
        def boom(_url):
            raise RuntimeError("network down")
        listing = dict(LISTING, url=URL_A)
        p = qa.resolve_pricing(order(), listing, RATE, live_fetcher=boom,
                               naver_fetcher=lambda q: (None, "미설정"))
        self.assertEqual(p["buy_krw"], 8000)
        self.assertIn("URL1 실패", p["basis"])


class EnrichAndCardTest(unittest.TestCase):
    def test_missing_sheet_shipping_is_estimated(self):
        listing = {"buy_krw": 14900, "fee_rate": 0.16, "shipping_krw": None,
                   "ko_title": "라카 데빌 멜팅 립 틴트"}
        enriched = qa.enrich_listing(order(), listing)
        self.assertEqual(enriched["shipping_krw"], 2911)
        self.assertTrue(enriched["shipping_estimated"])
        line = qa.margin_line(order(), enriched, RATE)
        self.assertIn("국제배송 2,911원(추정)", line)
        self.assertIn("순마진", line)

    def test_zero_sheet_shipping_is_replaced_by_estimate(self):
        listing = {"buy_krw": 14900, "shipping_krw": 0, "ko_title": "세럼"}
        enriched = qa.enrich_listing(order(), listing)
        self.assertEqual(enriched["shipping_krw"], 5074)

    def test_template_default_sheet_value_is_replaced_by_kse_estimate(self):
        """시트 K열이 일괄 기본값 7,636원이면 KSE Light 2,911원으로 보정하고 '(KSE추정)'·1회를 밝힌다."""
        listing = {"buy_krw": 7110, "shipping_krw": 7636,
                   "ko_title": "라카 데빌 멜팅 립 틴트 4g"}
        enriched = qa.enrich_listing(order(orderQty=2, orderPrice=7110, total=14220), listing)
        self.assertEqual(enriched["shipping_krw"], 2911)
        self.assertEqual(enriched["shipping_sheet_krw"], 7636)
        self.assertEqual(enriched["shipping_note"], "KSE추정")
        line = qa.margin_line(order(orderQty=2, orderPrice=7110, total=14220), enriched, RATE)
        self.assertIn("국제배송 2,911원(KSE추정·합포장 1회)", line)
        self.assertIn("내 비용: 17,131원", line)   # 14,220 + 2,911 (2배로 곱하지 않는다)

    def test_template_default_with_skincare_name(self):
        listing = {"buy_krw": 14900, "shipping_krw": 7636, "ko_title": "토리든 세럼"}
        self.assertEqual(qa.enrich_listing(order(), listing)["shipping_krw"], 5074)

    def test_template_default_with_unknown_name_uses_default(self):
        listing = {"buy_krw": 14900, "shipping_krw": 7636, "ko_title": "이름 모를 잡화"}
        self.assertEqual(qa.enrich_listing(order(), listing)["shipping_krw"], 5074)

    def test_custom_sheet_value_beats_estimate(self):
        """사용자가 시트에 직접 넣은 값(7,636이 아닌 값)은 그대로 쓴다."""
        listing = {"buy_krw": 14900, "shipping_krw": 5000, "ko_title": "립 틴트"}
        enriched = qa.enrich_listing(order(), listing)
        self.assertEqual(enriched["shipping_krw"], 5000)
        self.assertFalse(enriched.get("shipping_estimated"))
        self.assertIn("국제배송 5,000원", qa.margin_line(order(), enriched, RATE))

    def test_existing_sheet_shipping_is_kept(self):
        listing = {"buy_krw": 14900, "shipping_krw": 4990, "ko_title": "립 틴트"}
        enriched = qa.enrich_listing(order(), listing)
        self.assertEqual(enriched["shipping_krw"], 4990)
        self.assertFalse(enriched.get("shipping_estimated"))

    def test_margin_line_uses_pricing_buy_price(self):
        line = qa.margin_line(order(), listing(), RATE, pricing={"buy_krw": 7000})
        settle = (1998 * (1 - 0.16) + 590 * 0.90) * RATE
        self.assertIn("구매 7,000원", line)
        self.assertIn(f"순마진: +{settle - 7000 - 4990:,.0f}원", line)

    def test_card_shows_basis_line(self):
        pricing = {"buy_krw": 7000,
                   "basis": "최저 매입가: 7,000원 (URL1 실시간 기준 · 시트 8,000 · 네이버 미설정)"}
        text = qa.format_order(order(), listing=listing(), rate=RATE, pricing=pricing)
        self.assertIn("🏷 최저 매입가: 7,000원", text)
        self.assertIn("순마진", text)

    def test_card_stays_within_caption_limit_with_basis(self):
        o = order(itemTitle="아주 긴 일본어 상품명 " * 20, option="옵션 " * 30)
        pricing = {"buy_krw": 7000, "basis": "최저 매입가: 7,000원 (" + "·" * 40 + ")"}
        text = qa.format_order(o, listing=listing(), rate=RATE, pricing=pricing)
        self.assertLessEqual(len(text), qa.CAPTION_LIMIT)

    def test_prepare_listing_returns_both(self):
        os.environ["PRICE_LOOKUP"] = "0"
        try:
            enriched, pricing = qa.prepare_listing({}, dict(LISTING, url=URL_A), RATE)
        finally:
            os.environ.pop("PRICE_LOOKUP", None)
        self.assertEqual(enriched["shipping_krw"], 4990)
        self.assertEqual(pricing["buy_krw"], 8000)


class MegaCompensationTest(unittest.TestCase):
    """메가와리 20% 쿠폰의 Qoo10 보전분(할인액 50%)을 순마진에 반영한다.

    근거: 2026-12-05 QSM 販売精算内訳(대시보드 > 정산관리 > 판매내역) 12-05 주문 20건 실측.
    - 주문 1253052775: 정가 3,498 · 할인 700 · 셀러부담 350 · Qoo10부담 350
      · 메가프로모션보전금 350 · 이용료 98 · 정산금액 3,050 (= 2,798 − 98 + 350)
    - 주문 1253080415: 정가 3,398 · 할인 680 · 보전 340 · 이용료 95 · 정산 2,963
    """

    # QSM 정산 기준과 같은 서비스 이용료율(3.5%)로 맞춰 비교하다
    QSM_FEE = 0.035

    def test_compensation_is_half_of_discount(self):
        info = qa.coupon_info(order(orderPrice=3498, total=2798, discount=700))
        self.assertTrue(info["mega"])
        self.assertAlmostEqual(info["comp"], 350.0, places=6)

    def test_no_compensation_without_mega(self):
        info = qa.coupon_info(order(orderPrice=1998, total=1998, discount=0))
        self.assertEqual(info["comp"], 0.0)

    def test_settlement_matches_qsm_1253052775(self):
        """실측 정산금액 3,050엔과 같은 금액이 나오는지(수수료 3.5% 기준)."""
        o = order(orderPrice=3498, total=2798, discount=700, ShippingRate=0)
        line = qa.margin_line(o, listing(buy_krw=20000, shipping_krw=3004, fee_rate=self.QSM_FEE), RATE)
        settle_jpy = 2798 * (1 - self.QSM_FEE) + 350
        self.assertAlmostEqual(settle_jpy, 3050.07, places=1)
        self.assertIn(f"예상정산: {settle_jpy * RATE:,.0f}원", line)
        self.assertIn("보전 ¥350", line)

    def test_settlement_matches_qsm_1253080415(self):
        o = order(orderPrice=3398, total=2718, discount=680, ShippingRate=0)
        line = qa.margin_line(o, listing(buy_krw=17955, shipping_krw=2911, fee_rate=self.QSM_FEE), RATE)
        settle_jpy = 2718 * (1 - self.QSM_FEE) + 340
        self.assertAlmostEqual(settle_jpy, 2962.87, places=1)   # QSM 표기 2,963은 이용료 95엔 반올림 차이
        self.assertIn(f"예상정산: {settle_jpy * RATE:,.0f}원", line)

    def test_compensation_is_not_reduced_by_fee(self):
        """보전금은 이용료 부과 대상이 아니므로 셀러 몫으로 100% 들어온다."""
        o = order(orderPrice=3498, total=2798, discount=700, ShippingRate=0)
        no_fee = qa.margin_line(o, listing(buy_krw=20000, shipping_krw=3004, fee_rate=0), RATE)
        with_fee = qa.margin_line(o, listing(buy_krw=20000, shipping_krw=3004, fee_rate=0.1), RATE)
        # 수수료가 붙어도 보전분 350엔은 그대로 남는다(깎이는 것은 상품 대금 쪽뿐)
        self.assertIn("보전 ¥350", no_fee)
        self.assertIn("보전 ¥350", with_fee)
        diff_jpy = 2798 * 0.1
        self.assertIn(f"-{diff_jpy * RATE:,.0f}원", with_fee)

    def test_full_price_order_has_no_compensation_text(self):
        line = qa.margin_line(order(total=1998, discount=0), listing(), RATE)
        self.assertNotIn("보전", line)

    def test_coupon_line_states_seller_and_qoo10_shares(self):
        line = qa.coupon_line(order(orderPrice=3498, total=2798, discount=700))
        self.assertIn("셀러 350 / Qoo10보전 350", line)


if __name__ == "__main__":
    unittest.main()
