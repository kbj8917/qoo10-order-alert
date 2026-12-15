"""다중 큐텐 계정(예: 빙고 + 비바글로우) 지원 테스트.

고정하는 것:
  1) 기존 단일 계정 환경변수(QOO10_API_KEY·QOO10_USER_ID·QOO10_PASSWORD·QOO10_SAK)만 있을 때
     설정·상태 파일·알림 문구가 지금까지와 똑같이 동작한다(하위 호환).
  2) QOO10_2_* / QOO10_3_* 로 2·3번째 계정을 붙일 수 있고, 알림에 [라벨] 이 붙는다.
  3) seen 주문 중복 체크와 판매자키(_sak) 캐시가 계정별로 섞이지 않는다.
  4) 한 계정의 인증·조회 실패가 다른 계정 알림을 막지 않고 실패 요약만 남긴다.
"""
import json
import os
import tempfile
import unittest
from unittest import mock

import qoo10_alert as qa

BASE_ENV = {
    "QOO10_API_KEY": "KEY1",
    "QOO10_USER_ID": "quf8917",
    "QOO10_PASSWORD": "pw1",
}
SECOND_ENV = {
    "QOO10_2_LABEL": "비바글로우",
    "QOO10_2_API_KEY": "KEY2",
    "QOO10_2_USER_ID": "quf89171",
    "QOO10_2_PASSWORD": "pw2",
}


def order(no="1234", **kw):
    o = {"orderNo": no, "itemCode": "1044741588", "itemTitle": "テスト商品",
         "orderQty": "1", "total": "1998", "ShippingRate": "0", "_status": "2",
         "orderDate": "2026-12-15 10:00:00"}
    o.update(kw)
    return o


class LoadAccountsTest(unittest.TestCase):
    def test_single_legacy_account_is_one_account(self):
        with mock.patch.dict(os.environ, BASE_ENV, clear=True):
            accounts = qa.load_accounts()
        self.assertEqual(len(accounts), 1)
        self.assertEqual(accounts[0]["index"], 1)
        self.assertEqual(accounts[0]["key"], "quf8917")
        self.assertFalse(accounts[0]["label_explicit"])
        # 라벨을 직접 정하지 않은 단일 계정은 지금처럼 알림에 계정 표기를 붙이지 않는다
        self.assertEqual(qa.account_message_label(accounts[0], multi=False), "")

    def test_sak_only_account_counts(self):
        with mock.patch.dict(os.environ, {"QOO10_SAK": "SAK1"}, clear=True):
            accounts = qa.load_accounts()
        self.assertEqual([a["index"] for a in accounts], [1])
        self.assertEqual(accounts[0]["sak"], "SAK1")

    def test_no_credentials_is_empty(self):
        with mock.patch.dict(os.environ, {"QOO10_USER_ID": "만있음"}, clear=True):
            self.assertEqual(qa.load_accounts(), [])

    def test_two_accounts_with_labels(self):
        env = dict(BASE_ENV, **SECOND_ENV)
        env["QOO10_LABEL"] = "빙고"
        with mock.patch.dict(os.environ, env, clear=True):
            accounts = qa.load_accounts()
        self.assertEqual([a["index"] for a in accounts], [1, 2])
        self.assertEqual([a["tag"] for a in accounts], ["빙고", "비바글로우"])
        self.assertEqual([a["key"] for a in accounts], ["quf8917", "quf89171"])
        # 다중 계정이면 두 계정 모두 알림에 라벨이 붙는다
        self.assertEqual([qa.account_message_label(a, multi=True) for a in accounts],
                         ["빙고", "비바글로우"])

    def test_second_account_sak_only(self):
        env = {"QOO10_SAK": "SAK1", "QOO10_2_LABEL": "비바글로우", "QOO10_2_SAK": "SAK2"}
        with mock.patch.dict(os.environ, env, clear=True):
            accounts = qa.load_accounts()
        self.assertEqual(len(accounts), 2)
        self.assertEqual(accounts[1]["sak"], "SAK2")
        self.assertEqual(accounts[1]["tag"], "비바글로우")

    def test_empty_number_is_skipped(self):
        env = dict(BASE_ENV)
        env.update({"QOO10_3_LABEL": "셋째", "QOO10_3_API_KEY": "K3",
                    "QOO10_3_USER_ID": "u3", "QOO10_3_PASSWORD": "p3"})
        with mock.patch.dict(os.environ, env, clear=True):
            accounts = qa.load_accounts()
        self.assertEqual([a["index"] for a in accounts], [1, 3])

    def test_second_account_does_not_borrow_first_sak(self):
        """1번 계정의 QOO10_SAK 가 2번째 계정 키로 새어 들어가면 안 된다."""
        env = {"QOO10_SAK": "SAK1", "QOO10_2_API_KEY": "K2",
               "QOO10_2_USER_ID": "u2", "QOO10_2_PASSWORD": "p2"}
        with mock.patch.dict(os.environ, env, clear=True):
            accounts = qa.load_accounts()
            self.assertEqual(qa.get_seller_key(account=accounts[0], multi=True), "SAK1")
            self.assertEqual(qa._account_sak_from_env(accounts[1]), "")
            with tempfile.TemporaryDirectory() as td:
                path = os.path.join(td, "seen_orders.json")
                with mock.patch("qoo10_alert.qapi",
                                return_value={"ResultObject": "SAK2"}) as m_qapi:
                    self.assertEqual(qa.get_seller_key(path, accounts[1], True), "SAK2")
                # 2번째 계정은 자기 자격 증명(K2/u2/p2)으로 발급받는다
                self.assertEqual(m_qapi.call_args.kwargs.get("user_id"), "u2")

    def test_max_accounts_constant_is_documented_range(self):
        self.assertGreaterEqual(qa.MAX_ACCOUNTS, 2)
        names = qa.account_env_names(qa.MAX_ACCOUNTS)
        self.assertEqual(names["api_key"], f"QOO10_{qa.MAX_ACCOUNTS}_API_KEY")
        self.assertEqual(qa.account_env_names(1)["api_key"], "QOO10_API_KEY")


class AccountStateTest(unittest.TestCase):
    def setUp(self):
        self._td = tempfile.TemporaryDirectory()
        self.path = os.path.join(self._td.name, "seen_orders.json")
        self.env = dict(BASE_ENV, **SECOND_ENV)
        self.env_patch = mock.patch.dict(os.environ, self.env, clear=True)
        self.env_patch.start()
        self.accounts = qa.load_accounts()
        self.a1, self.a2 = self.accounts

    def tearDown(self):
        self.env_patch.stop()
        self._td.cleanup()

    def _read(self):
        with open(self.path, encoding="utf-8") as f:
            return json.load(f)

    def _write(self, data):
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(data, f)

    def test_each_account_keeps_its_own_seen_orders(self):
        qa.save_state(self.path, {"seen": ["A1"], "statuses": {"A1": "2"},
                                  "dates": {}, "claims": {}}, self.a1, True)
        qa.save_state(self.path, {"seen": ["B1"], "statuses": {"B1": "2"},
                                  "dates": {}, "claims": {}}, self.a2, True)
        self.assertEqual(qa._state_for_account(self.path, self.a1, True)["seen"], ["A1"])
        self.assertEqual(qa._state_for_account(self.path, self.a2, True)["seen"], ["B1"])
        self.assertNotIn("A1", qa._state_for_account(self.path, self.a2, True)["seen"])

    def test_single_account_keeps_legacy_file_format(self):
        qa.save_state(self.path, {"seen": ["X1"], "statuses": {"X1": "2"},
                                  "dates": {}, "claims": {}})
        saved = self._read()
        self.assertEqual(saved["seen"], ["X1"])
        self.assertNotIn("accounts", saved)

    def test_legacy_file_is_inherited_by_first_account(self):
        self._write({"seen": ["OLD1", "OLD2"], "statuses": {"OLD1": "2"},
                     "dates": {}, "claims": {}, "_sak": "LEGACY_SAK"})
        state = qa._state_for_account(self.path, self.a1, True)
        self.assertEqual(state["seen"], ["OLD1", "OLD2"])
        # 아직 기록이 없는 2번째 계정은 첫 실행으로 본다(과거 주문 폭탄 금지)
        self.assertEqual(qa._state_for_account(self.path, self.a2, True), {})

    def test_second_account_save_does_not_drop_first_account_history(self):
        self._write({"seen": ["OLD1"], "statuses": {"OLD1": "2"}, "dates": {}, "claims": {}})
        qa.save_state(self.path, {"seen": ["NEW2"], "statuses": {"NEW2": "2"},
                                  "dates": {}, "claims": {}}, self.a2, True)
        self.assertEqual(qa._state_for_account(self.path, self.a1, True)["seen"], ["OLD1"])
        self.assertEqual(qa._state_for_account(self.path, self.a2, True)["seen"], ["NEW2"])

    def test_sak_cache_is_separate_per_account(self):
        qa._store_sak(self.path, "SAK_OF_FIRST", self.a1, True)
        qa._store_sak(self.path, "SAK_OF_SECOND", self.a2, True)
        self.assertEqual(qa._cached_sak(self.path, self.a1, True)[0], "SAK_OF_FIRST")
        self.assertEqual(qa._cached_sak(self.path, self.a2, True)[0], "SAK_OF_SECOND")
        raw = json.dumps(self._read())
        self.assertNotIn("SAK_OF_FIRST", raw)   # 평문으로 남기지 않는다
        self.assertNotIn("SAK_OF_SECOND", raw)

    def test_clearing_one_sak_keeps_the_other(self):
        qa._store_sak(self.path, "SAK_OF_FIRST", self.a1, True)
        qa._store_sak(self.path, "SAK_OF_SECOND", self.a2, True)
        qa._clear_sak(self.path, self.a2, True)
        self.assertEqual(qa._cached_sak(self.path, self.a1, True)[0], "SAK_OF_FIRST")
        self.assertEqual(qa._cached_sak(self.path, self.a2, True)[0], "")

    def test_check_once_writes_only_its_own_slice(self):
        self._write({"seen": ["OLD1"], "statuses": {"OLD1": "2"}, "dates": {}, "claims": {}})
        with mock.patch("qoo10_alert.fetch_orders", return_value={}), \
             mock.patch("qoo10_alert.fetch_claims", return_value=({}, True)), \
             mock.patch("qoo10_alert.notify"), \
             mock.patch.object(qa, "_state_path", return_value=self.path):
            qa.check_once("SAK2", account=self.a2, multi=True)
        saved = self._read()
        self.assertIn("accounts", saved)
        self.assertEqual(qa._state_for_account(self.path, self.a1, True)["seen"], ["OLD1"])
        self.assertIn("quf89171", saved["accounts"])

    def test_single_account_run_keeps_legacy_format(self):
        self._write({"seen": ["OLD1"], "statuses": {"OLD1": "2"}, "dates": {}, "claims": {}})
        env = {"QOO10_API_KEY": "KEY1", "QOO10_USER_ID": "quf8917", "QOO10_PASSWORD": "pw1"}
        with mock.patch.dict(os.environ, env, clear=True), \
             mock.patch("qoo10_alert.fetch_orders", return_value={}), \
             mock.patch("qoo10_alert.fetch_claims", return_value=({}, True)), \
             mock.patch("qoo10_alert.notify"), \
             mock.patch.object(qa, "_state_path", return_value=self.path):
            qa.check_once("SAK1")     # account 인자 없음 = 기존 호출 방식
        saved = self._read()
        self.assertEqual(saved["seen"], ["OLD1"])
        self.assertNotIn("accounts", saved)


class AccountLabelTest(unittest.TestCase):
    def test_new_order_card_shows_label(self):
        card = qa.format_order(order(), limit=0, account_label="비바글로우")
        self.assertTrue(card.startswith("[비바글로우] 🛒 Qoo10 신규 주문!"), card.splitlines()[0])
        self.assertIn("주문번호: 1234", card)

    def test_summary_shows_label(self):
        text = qa.format_summary([order()], 3, account_label="빙고")
        self.assertTrue(text.startswith("[빙고] 📦 Qoo10 신규 1건"), text.splitlines()[0])

    def test_card_without_label_is_unchanged(self):
        card = qa.format_order(order(), limit=0)
        self.assertTrue(card.startswith("🛒 Qoo10 신규 주문!"), card.splitlines()[0])
        self.assertTrue(qa.format_summary([order()], 1).startswith("📦 Qoo10 신규"))

    def test_caption_limit_still_respected_with_label(self):
        long_title = "とても長い商品名" * 40
        card = qa.format_order(order(itemTitle=long_title), limit=1024, account_label="비바글로우")
        self.assertLessEqual(len(card), 1024)


class MultiAccountRunTest(unittest.TestCase):
    def setUp(self):
        self.env = dict(BASE_ENV, **SECOND_ENV)
        self.accounts = None

    def test_failed_account_does_not_stop_the_other(self):
        with mock.patch.dict(os.environ, self.env, clear=True):
            accounts = qa.load_accounts()
            seen_saks = []

            def fake_key(account=None, multi=False):
                return f"SAK_{account['key']}"

            def fake_check(sak, _retried=False, account=None, multi=False):
                seen_saks.append(account["key"])
                if account["key"] == "quf8917":
                    raise RuntimeError("Qoo10 API 오류 [ShippingBasic.GetShippingInfo_v2] code=401 msg=인증 실패")
                return None

            with mock.patch("qoo10_alert.get_seller_key", side_effect=fake_key), \
                 mock.patch("qoo10_alert.check_once", side_effect=fake_check), \
                 mock.patch("qoo10_alert.notify") as m_notify:
                failures = qa.check_all_accounts(accounts)

        self.assertEqual(seen_saks, ["quf8917", "quf89171"])  # 실패해도 두 번째는 조회
        self.assertEqual([a["key"] for a, _ in failures], ["quf8917"])
        sent = "\n".join(str(c.args[0]) for c in m_notify.call_args_list)
        self.assertIn("큐텐 계정 조회 실패", sent)
        self.assertIn("계정1", sent)          # 라벨이 없으면 계정1로 표기
        self.assertNotIn("비바글로우", sent)   # 실패한 계정만 요약

    def test_single_account_run_does_not_send_failure_summary(self):
        with mock.patch.dict(os.environ, BASE_ENV, clear=True):
            accounts = qa.load_accounts()
            with mock.patch("qoo10_alert.get_seller_key", return_value="SAK"), \
                 mock.patch("qoo10_alert.check_once") as m_check, \
                 mock.patch("qoo10_alert.notify") as m_notify:
                failures = qa.check_all_accounts(accounts)
        self.assertEqual(failures, [])
        m_check.assert_called_once()
        m_notify.assert_not_called()

    def test_missing_credentials_raises(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(RuntimeError):
                qa.check_all_accounts()

    def test_single_account_failure_still_raises(self):
        """계정이 하나뿐이면 예전처럼 실패를 그대로 올린다(Actions 실행 실패·로그 확인)."""
        with mock.patch.dict(os.environ, BASE_ENV, clear=True):
            accounts = qa.load_accounts()
            with mock.patch("qoo10_alert.get_seller_key", return_value="SAK"), \
                 mock.patch("qoo10_alert.check_once", side_effect=RuntimeError("code=401")), \
                 mock.patch("qoo10_alert.notify"):
                with self.assertRaises(RuntimeError):
                    qa.check_all_accounts(accounts)


if __name__ == "__main__":
    unittest.main()
