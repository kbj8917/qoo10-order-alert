"""PC(윈도우) 실행용 경로 처리 — .env 자동 로드, 상태 파일 위치.

작업 스케줄러가 다른 작업 폴더에서 실행해도 스크립트 옆의 `.env` 를 읽고
`seen_orders.json` 을 스크립트 옆에 남기는지 고정한다.
"""
import os
import tempfile
import unittest
from unittest import mock

import qoo10_alert as qa


class DotenvDefaultPathTest(unittest.TestCase):
    def test_reads_env_next_to_script(self):
        with tempfile.TemporaryDirectory() as td:
            env_path = os.path.join(td, ".env")
            with open(env_path, "w", encoding="utf-8") as f:
                f.write("# 주석\n")
                f.write("QOO10_USER_ID=desktop_user\n")
                f.write('TELEGRAM_CHAT_ID="123"\n')
                f.write("빈줄아님=\n")
            with mock.patch.object(qa, "BASE_DIR", td), \
                 mock.patch.dict(os.environ, {}, clear=False):
                os.environ.pop("QOO10_USER_ID", None)
                os.environ.pop("TELEGRAM_CHAT_ID", None)
                qa.load_dotenv()
                self.assertEqual(os.environ.get("QOO10_USER_ID"), "desktop_user")
                self.assertEqual(os.environ.get("TELEGRAM_CHAT_ID"), "123")

    def test_existing_env_wins(self):
        with tempfile.TemporaryDirectory() as td:
            with open(os.path.join(td, ".env"), "w", encoding="utf-8") as f:
                f.write("QOO10_USER_ID=from_file\n")
            with mock.patch.object(qa, "BASE_DIR", td), \
                 mock.patch.dict(os.environ, {"QOO10_USER_ID": "from_shell"}):
                qa.load_dotenv()
                self.assertEqual(os.environ["QOO10_USER_ID"], "from_shell")

    def test_missing_env_is_silent(self):
        with tempfile.TemporaryDirectory() as td, mock.patch.object(qa, "BASE_DIR", td):
            qa.load_dotenv()  # 예외 없이 통과해야 한다


class StatePathTest(unittest.TestCase):
    def test_default_state_file_is_next_to_script(self):
        with mock.patch.object(qa, "BASE_DIR", "/tmp/qq"), \
             mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("STATE_FILE", None)
            self.assertEqual(qa._state_path(), os.path.join("/tmp/qq", "seen_orders.json"))

    def test_relative_state_file_follows_base_dir(self):
        with mock.patch.object(qa, "BASE_DIR", "/tmp/qq"), \
             mock.patch.dict(os.environ, {"STATE_FILE": "cache/seen.json"}):
            self.assertEqual(qa._state_path(), os.path.join("/tmp/qq", "cache/seen.json"))

    def test_absolute_state_file_is_kept(self):
        with tempfile.TemporaryDirectory() as td:
            path = os.path.join(td, "seen_orders.json")
            with mock.patch.dict(os.environ, {"STATE_FILE": path}):
                self.assertEqual(qa._state_path(), path)


if __name__ == "__main__":
    unittest.main()
