#!/usr/bin/env python3
"""동기화 사본·데스크탑 스크립트 점검.

`desktop_oy_sync/sync_core.py` 는 `sync_core.py` 의 복사본이어야 한다(한쪽만 고치면 어긋난다).
`desktop_oy_sync/sync_oliveyoung.py` 의 올리브영 HTML 해석도 함께 고정한다.
"""
import hashlib
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "desktop_oy_sync"))

import sync_core as core  # noqa: E402
import sync_oliveyoung as oy  # noqa: E402


def digest(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


class CopyTest(unittest.TestCase):
    def test_core_copy_identical(self):
        a = digest(os.path.join(ROOT, "sync_core.py"))
        b = digest(os.path.join(ROOT, "desktop_oy_sync", "sync_core.py"))
        self.assertEqual(a, b, "sync_core.py 와 desktop_oy_sync/sync_core.py 가 다릅니다 — 복사하세요")

    def test_same_module_in_both_paths(self):
        self.assertTrue(hasattr(core, "target_sale_price"))
        self.assertTrue(hasattr(core, "Qoo10"))


OY_HTML = '''<html><body>
<div data-qa-name="text-product-title"><h3 class="x">릴리바이레드 스윗 라이어 밀키 틴트 3종</h3></div>
<div class="GoodsDetailInfo_price-box-wrap__ud6ru"><s data-qa-name="text-product-original-price"><span>13,000</span><span>원</span></s>
<em><span>26</span><span>%</span></em>
<button><span data-qa-name="text-product-discount-price"><span>9,500</span><span>원</span></span></button>
<div class="PopupBenefits_popup-benefits"><ul>
<li><span>판매가</span><span>13,000원</span></li>
<li><span>세일 (26.11.29 ~ 26.12.30)</span><span>-3,500원</span></li>
<li class="optimized"><span>최적가</span><span>9,500원</span></li>
</ul></div></div>
<script>{"status\\":\\"20\\",\\"statusName\\":\\"정상\\",\\"soldOutFlag\\":false}</script>
</body></html>'''

OY_SOLDOUT = OY_HTML.replace('\\"soldOutFlag\\":false', '\\"soldOutFlag\\":true')
OY_STOPPED = OY_HTML.replace('\\"statusName\\":\\"정상\\"', '\\"statusName\\":\\"품절\\"')
OY_404 = '<html><body>주소가 잘못 입력되었거나, 판매종료 또는 중지되어 해당 상품을 찾을 수 없어요.</body></html>'
OY_BLOCKED = '<html><head><title>잠시만 기다려 주세요 - 올리브영</title></head><body></body></html>'


class OliveYoungParseTest(unittest.TestCase):
    def test_normal_page(self):
        r = oy.parse_oy_html(OY_HTML)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["price"], 9500)          # 최적가(쿠폰 적용 최저가)
        self.assertEqual(r["original"], 13000)      # 정가
        self.assertFalse(r["soldout"])
        self.assertIn("밀키 틴트", r["title"])

    def test_soldout_flag(self):
        r = oy.parse_oy_html(OY_SOLDOUT)
        self.assertTrue(r["ok"])
        self.assertTrue(r["soldout"])

    def test_status_not_normal(self):
        r = oy.parse_oy_html(OY_STOPPED)
        self.assertFalse(r["ok"])
        self.assertTrue(r["soldout"])

    def test_not_found(self):
        r = oy.parse_oy_html(OY_404)
        self.assertFalse(r["ok"])
        self.assertIn("판매종료", r["reason"])

    def test_blocked(self):
        r = oy.parse_oy_html(OY_BLOCKED)
        self.assertFalse(r["ok"])
        self.assertIn("차단", r["reason"])

    def test_markdown_fallback(self):
        md = ("*   회원가입\n*   판매가 13,000원\n*   세일 -3,500원\n*   최적가 9,500원\n")
        r = oy.parse_oy_text(md)
        self.assertTrue(r["ok"])
        self.assertEqual(r["price"], 9500)

    def test_no_price(self):
        r = oy.parse_oy_html("<html><body><div>아무 내용</div></body></html>")
        self.assertFalse(r["ok"])
        self.assertIn("가격", r["reason"])


class GoodsNoTest(unittest.TestCase):
    def test_extract(self):
        row = {"Q": "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000203735&utm_source=x"}
        self.assertEqual(oy.extract_goods_no(row), "A000000203735")

    def test_missing(self):
        self.assertEqual(oy.extract_goods_no({"Q": "https://www.oliveyoung.co.kr/main"}), "")


if __name__ == "__main__":
    unittest.main()
