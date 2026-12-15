"""Qoo10 code=-2(システムエラー) 재시도 + 판매자키(sak) 캐시 재사용·무효화 테스트."""
import io
import json
import os
import tempfile
import unittest
import urllib.error
from unittest import mock

import qoo10_alert as qa


class _FakeResponse:
    def __init__(self, body):
        self._body = body

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


def _body(result_code="-2", msg="システムエラー"):
    return json.dumps({"ResultCode": result_code, "ResultMsg": msg}).encode("utf-8")


class QapiCodeMinus2RetryTest(unittest.TestCase):
    def test_retries_twice_on_code_minus2_then_succeeds(self):
        ok = _body("0", "")
        side = [_FakeResponse(_body()), _FakeResponse(_body()), _FakeResponse(ok)]
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=side) as m_open, \
             mock.patch("qoo10_alert.time.sleep") as m_sleep:
            data = qa.qapi("ShippingBasic.GetShippingInfo_v2", "SAK", ShippingStat="2")
        self.assertEqual(str(data["ResultCode"]), "0")
        self.assertEqual(m_open.call_count, 3)
        self.assertEqual([c.args[0] for c in m_sleep.call_args_list], [2.0, 4.0])

    def test_gives_up_after_two_retries(self):
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=[_FakeResponse(_body())] * 3) as m_open, \
             mock.patch("qoo10_alert.time.sleep") as m_sleep:
            with self.assertRaises(RuntimeError) as ctx:
                qa.qapi("ShippingBasic.GetShippingInfo_v2", "SAK", ShippingStat="2")
        self.assertIn("code=-2", str(ctx.exception))
        self.assertEqual(m_open.call_count, 3)
        self.assertEqual([c.args[0] for c in m_sleep.call_args_list], [2.0, 4.0])

    def test_other_error_code_is_not_retried(self):
        with mock.patch("qoo10_alert.urllib.request.urlopen", side_effect=[_FakeResponse(_body("-3", "기타"))]) as m_open:
            with self.assertRaises(RuntimeError):
                qa.qapi("ShippingBasic.GetShippingInfo_v2", "SAK", ShippingStat="2")
        self.assertEqual(m_open.call_count, 1)


class SellerKeyCacheTest(unittest.TestCase):
    def setUp(self):
        self._td = tempfile.TemporaryDirectory()
        self.state = os.path.join(self._td.name, "seen_orders.json")

    def tearDown(self):
        self._td.cleanup()

    def _write(self, data):
        with open(self.state, "w", encoding="utf-8") as f:
            json.dump(data, f)

    def _read(self):
        with open(self.state, encoding="utf-8") as f:
            return json.load(f)

    def test_reuses_cached_sak_without_create_key_call(self):
        self._write({"seen": ["1"], "statuses": {"1": "2"}, "dates": {}, "claims": {},
                     "_sak": "CACHED_SAK", "_sak_ts": "2026-12-15 10:20"})
        env = {"QOO10_API_KEY": "K", "QOO10_USER_ID": "u", "QOO10_PASSWORD": "p"}
        env.pop("QOO10_SAK", None)
        with mock.patch.dict(os.environ, env, clear=False), \
             mock.patch("qoo10_alert.qapi") as m_qapi:
            os.environ.pop("QOO10_SAK", None)
            sak = qa.get_seller_key(self.state)
        self.assertEqual(sak, "CACHED_SAK")
        m_qapi.assert_not_called()

    def test_issues_and_stores_sak_when_cache_empty(self):
        self._write({"seen": ["1"], "statuses": {"1": "2"}, "dates": {}, "claims": {}})
        with mock.patch.dict(os.environ, {"QOO10_API_KEY": "K", "QOO10_USER_ID": "u", "QOO10_PASSWORD": "p"}), \
             mock.patch("qoo10_alert.qapi", return_value={"ResultCode": 0, "ResultObject": "NEW_SAK"}) as m_qapi:
            os.environ.pop("QOO10_SAK", None)
            sak = qa.get_seller_key(self.state)
        self.assertEqual(sak, "NEW_SAK")
        self.assertEqual(m_qapi.call_args.args[0], "CertificationAPI.CreateCertificationKey")
        with mock.patch.dict(os.environ, {"QOO10_PASSWORD": "p"}):
            self.assertEqual(qa._cached_sak(self.state)[0], "NEW_SAK")
        self.assertTrue(self._read()["_sak_ts"])


class SellerKeyInvalidationTest(unittest.TestCase):
    def setUp(self):
        self._td = tempfile.TemporaryDirectory()
        self.state = os.path.join(self._td.name, "seen_orders.json")

    def tearDown(self):
        self._td.cleanup()

    def test_rejected_cached_sak_is_cleared_and_reissued(self):
        with open(self.state, "w", encoding="utf-8") as f:
            json.dump({"seen": ["100"], "statuses": {"100": "2"}, "dates": {}, "claims": {},
                       "_sak": "DEAD_SAK", "_sak_ts": "2026-12-14 10:00"}, f)

        calls = {"fetch": 0}

        def fake_fetch(sak):
            calls["fetch"] += 1
            if sak == "DEAD_SAK":
                raise RuntimeError("Qoo10 API 오류 [ShippingBasic.GetShippingInfo_v2] code=401 msg=인증 실패")
            return {}

        with mock.patch.dict(os.environ, {"STATE_FILE": self.state, "QOO10_API_KEY": "K",
                                          "QOO10_USER_ID": "u", "QOO10_PASSWORD": "p"}), \
             mock.patch("qoo10_alert.fetch_orders", side_effect=fake_fetch), \
             mock.patch("qoo10_alert.fetch_claims", return_value=({}, True)), \
             mock.patch("qoo10_alert.fetch_jpy_krw_rate", return_value=9.0), \
             mock.patch("qoo10_alert.pricing_for", return_value={}), \
             mock.patch("qoo10_alert.fetch_sheet_context", return_value={}), \
             mock.patch("qoo10_alert.qapi", return_value={"ResultCode": 0, "ResultObject": "NEW_SAK"}), \
             mock.patch("qoo10_alert.notify"):
            os.environ.pop("QOO10_SAK", None)
            qa.check_once("DEAD_SAK")

        self.assertEqual(calls["fetch"], 2)  # 캐시 키 1회 실패 → 새 키로 1회
        with open(self.state, encoding="utf-8") as f:
            saved = json.load(f)
        with mock.patch.dict(os.environ, {"QOO10_PASSWORD": "p"}):
            self.assertEqual(qa._cached_sak(self.state)[0], "NEW_SAK")
        self.assertNotIn("NEW_SAK", json.dumps(saved))  # 평문으로 남기지 않는다(공개 저장소 캐시)
        self.assertIn("100", saved["seen"])

    def test_reissued_sak_failing_again_raises_once(self):
        with open(self.state, "w", encoding="utf-8") as f:
            json.dump({"seen": ["100"], "statuses": {"100": "2"}, "dates": {}, "claims": {},
                       "_sak": "DEAD_SAK"}, f)
        calls = {"fetch": 0}

        def fake_fetch(sak):
            calls["fetch"] += 1
            raise RuntimeError("Qoo10 API 오류 [ShippingBasic.GetShippingInfo_v2] code=401 msg=인증 실패")

        with mock.patch.dict(os.environ, {"STATE_FILE": self.state, "QOO10_API_KEY": "K",
                                          "QOO10_USER_ID": "u", "QOO10_PASSWORD": "p"}), \
             mock.patch("qoo10_alert.fetch_orders", side_effect=fake_fetch), \
             mock.patch("qoo10_alert.qapi", return_value={"ResultCode": 0, "ResultObject": "NEW_SAK"}):
            os.environ.pop("QOO10_SAK", None)
            with self.assertRaises(RuntimeError):
                qa.check_once("DEAD_SAK")
        self.assertEqual(calls["fetch"], 2)


class StatePreservesSakTest(unittest.TestCase):
    def test_sak_is_sealed_in_state_file_and_round_trips(self):
        with tempfile.TemporaryDirectory() as td:
            path = os.path.join(td, "seen_orders.json")
            with mock.patch.dict(os.environ, {"QOO10_PASSWORD": "secret-pw"}):
                qa._store_sak(path, "PLAIN_SAK_VALUE")
                with open(path, encoding="utf-8") as f:
                    raw = f.read()
                self.assertNotIn("PLAIN_SAK_VALUE", raw)
                self.assertTrue(json.loads(raw)["_sak"].startswith("enc:"))
                self.assertEqual(qa._cached_sak(path)[0], "PLAIN_SAK_VALUE")
                # Secrets가 바뀌거나 키가 없으면 복호화 포기 → 빈 값(재발급 경로)
                with mock.patch.dict(os.environ, {"QOO10_PASSWORD": "other-pw"}):
                    self.assertEqual(qa._cached_sak(path)[0], "")

    def test_plain_sak_from_old_file_is_still_accepted(self):
        with tempfile.TemporaryDirectory() as td:
            path = os.path.join(td, "seen_orders.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump({"_sak": "LEGACY_SAK"}, f)
            self.assertEqual(qa._cached_sak(path)[0], "LEGACY_SAK")

    def test_save_state_keeps_private_keys(self):
        with tempfile.TemporaryDirectory() as td:
            path = os.path.join(td, "seen_orders.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump({"seen": ["1"], "statuses": {"1": "2"}, "dates": {}, "claims": {},
                           "_sak": "KEEP_ME", "_sak_ts": "2026-12-15 10:20"}, f)
            qa.save_state(path, {"seen": ["1", "2"], "statuses": {"1": "2", "2": "1"},
                                 "dates": {}, "claims": {}})
            with open(path, encoding="utf-8") as f:
                saved = json.load(f)
            self.assertEqual(saved["_sak"], "KEEP_ME")
            self.assertEqual(saved["_sak_ts"], "2026-12-15 10:20")
            self.assertIn("2", saved["seen"])

    def test_file_with_only_sak_is_still_first_run(self):
        """키만 저장된 상태 파일을 '기존 기록'으로 오인해 과거 주문을 신규 알림하지 않는다."""
        with tempfile.TemporaryDirectory() as td:
            path = os.path.join(td, "seen_orders.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump({"_sak": "SAK_ONLY", "_sak_ts": "2026-12-15 10:00"}, f)
            fresh = (qa.datetime.now(qa.JST) - qa.timedelta(minutes=1)).strftime("%Y-%m-%d %H:%M:%S")
            orders = {"500": {"orderNo": "500", "_status": "2", "orderDate": fresh}}
            with mock.patch.dict(os.environ, {"STATE_FILE": path}), \
                 mock.patch("qoo10_alert.fetch_orders", return_value=orders), \
                 mock.patch("qoo10_alert._notify_new_orders", return_value=[]) as m_notify, \
                 mock.patch("qoo10_alert.notify"):
                qa.check_once("SAK_ONLY")
            m_notify.assert_called_once()  # 첫 실행 경로: 최근 15분 주문만 알림
            with open(path, encoding="utf-8") as f:
                saved = json.load(f)
            self.assertEqual(saved["_sak"], "SAK_ONLY")
            self.assertEqual(saved["seen"], ["500"])


if __name__ == "__main__":
    unittest.main()
