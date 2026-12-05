import io
import json
import os
import tempfile
import unittest
import urllib.error
from unittest import mock

import qoo10_alert as qa


class _FakeResponse:
    def __init__(self, body=b'{"ok":true}'):
        self._body = body

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class PostRetryTest(unittest.TestCase):
    def test_retries_on_502_and_succeeds(self):
        err = urllib.error.HTTPError("https://api.telegram.org/botx/sendMessage", 502, "Bad Gateway", {}, io.BytesIO(b""))
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=[err, err, _FakeResponse(b'{"ok":true}')]) as m_open, \
             mock.patch("qoo10_alert.time.sleep"):
            res = qa.post("https://api.telegram.org/botx/sendMessage", {"chat_id": "1", "text": "hi"})
        self.assertEqual(res, b'{"ok":true}')
        self.assertEqual(m_open.call_count, 3)

    def test_retries_on_timeout_and_succeeds(self):
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=[TimeoutError("timed out"), _FakeResponse(b"ok")]) as m_open, \
             mock.patch("qoo10_alert.time.sleep"):
            res = qa.post("https://api.telegram.org/botx/sendMessage", {"chat_id": "1", "text": "hi"})
        self.assertEqual(res, b"ok")
        self.assertEqual(m_open.call_count, 2)

    def test_does_not_retry_on_400(self):
        err = urllib.error.HTTPError("https://api.telegram.org/botx/sendMessage", 400, "Bad Request", {}, io.BytesIO(b""))
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=err) as m_open, \
             mock.patch("qoo10_alert.time.sleep"):
            with self.assertRaises(urllib.error.HTTPError):
                qa.post("https://api.telegram.org/botx/sendMessage", {"chat_id": "1", "text": "hi"})
        self.assertEqual(m_open.call_count, 1)


class QapiRetryTest(unittest.TestCase):
    def test_qapi_retries_on_timeout(self):
        ok_body = json.dumps({"ResultCode": 0, "ResultObject": "SAK123"}).encode("utf-8")
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=[TimeoutError("read timed out"), _FakeResponse(ok_body)]) as m_open, \
             mock.patch("qoo10_alert.time.sleep"):
            data = qa.qapi("CertificationAPI.CreateCertificationKey", "KEY", user_id="u", pwd="p")
        self.assertEqual(data["ResultObject"], "SAK123")
        self.assertEqual(m_open.call_count, 2)


class SplitTextTest(unittest.TestCase):
    def test_splits_long_message_under_limit(self):
        lines = [f"line-{i:03d} " + ("x" * 90) for i in range(60)]
        text = "\n".join(lines)
        chunks = qa._split_telegram_text(text, limit=1000)
        self.assertGreater(len(chunks), 1)
        for c in chunks:
            self.assertLessEqual(len(c), 1000)
        self.assertEqual("\n".join(chunks), text)


class PartialFailureIsolationTest(unittest.TestCase):
    def test_failed_order_is_not_marked_seen(self):
        with tempfile.TemporaryDirectory() as td:
            state_path = os.path.join(td, "seen_orders.json")
            with open(state_path, "w", encoding="utf-8") as f:
                json.dump({"seen": ["100"], "statuses": {"100": "2"}, "dates": {}, "claims": {}}, f)

            orders = {
                "100": {"orderNo": "100", "_status": "2", "orderDate": "2026-12-05 18:00:00"},
                "201": {"orderNo": "201", "_status": "2", "orderDate": "2026-12-05 19:00:00", "itemCode": "111"},
                "202": {"orderNo": "202", "_status": "2", "orderDate": "2026-12-05 19:01:00", "itemCode": "222"},
            }
            calls = []

            def fake_notify(text, photo_url=""):
                calls.append(text)
                if "201" in text and "신규 주문" in text:
                    raise RuntimeError("telegram error")

            with mock.patch.dict(os.environ, {"STATE_FILE": state_path}), \
                 mock.patch("qoo10_alert.fetch_orders", return_value=orders), \
                 mock.patch("qoo10_alert.fetch_sheet_context", return_value={}), \
                 mock.patch("qoo10_alert.fetch_jpy_krw_rate", return_value=9.0), \
                 mock.patch("qoo10_alert.pricing_for", return_value={}), \
                 mock.patch("qoo10_alert.fetch_item_image", return_value=""), \
                 mock.patch("qoo10_alert.translate_ja_to_ko", return_value=""), \
                 mock.patch("qoo10_alert.notify", side_effect=fake_notify):
                qa.check_once("SAK")

            with open(state_path, encoding="utf-8") as f:
                saved = json.load(f)
            self.assertIn("202", saved["seen"])
            self.assertNotIn("201", saved["seen"])


if __name__ == "__main__":
    unittest.main()
