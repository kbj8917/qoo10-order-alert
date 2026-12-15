"""`.env.example` 검사 — 코드가 실제로 읽는 환경변수 키와 100% 일치하는지.

새 환경변수를 코드에 추가하면서 .env.example 을 잊으면 이 테스트가 깨진다.
"""
import os
import re
import unittest

import qoo10_alert as qa

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ENV_EXAMPLE = os.path.join(ROOT, "desktop_order_bot", ".env.example")

# qoo10_alert.py 가 읽는 키 (env("X") / os.environ.get("X")).
# sync_core.py·sync_musinsa.py 는 별도 모듈이라 대상이 아니다.
CODE_KEYS = {
    "QOO10_SAK",
    "QOO10_API_KEY",
    "QOO10_USER_ID",
    "QOO10_PASSWORD",
    "LOOKBACK_DAYS",
    "QOO10_STATUSES",
    "SHEET_WEBHOOK_URL",
    "QOO10_FEE_RATE",
    "QOO10_INTL_SHIP_KRW",
    "LIVE_PRICE_TIMEOUT",
    "NAVER_CLIENT_ID",
    "NAVER_CLIENT_SECRET",
    "NAVER_SCRAPE_FALLBACK",
    "PRICE_LOOKUP",
    "TELEGRAM_BOT_TOKEN",
    "TELEGRAM_CHAT_ID",
    "DISCORD_WEBHOOK_URL",
    "STATE_FILE",
    "SAK_CACHE_KEY",
    "INTERVAL_MINUTES",
}

# 다중 계정 키는 `account_env_names(i)`가 만드는 이름(QOO10_2_API_KEY …)이라
# 위 정규식 검사에는 안 잡힌다. 코드가 지원하는 계정 범위에서 이름을 모아 확인한다.
MULTI_ACCOUNT_KEYS = {
    name
    for index in range(1, qa.MAX_ACCOUNTS + 1)
    for name in qa.account_env_names(index).values()
} - CODE_KEYS


def _example_keys():
    keys = []
    with open(ENV_EXAMPLE, encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if s.startswith("#"):
                s = s[1:].strip()
            if "=" not in s:
                continue
            k = s.split("=", 1)[0].strip()
            if re.fullmatch(r"[A-Z0-9_]+", k):
                keys.append(k)
    return keys


class EnvExampleTest(unittest.TestCase):
    def test_example_exists(self):
        self.assertTrue(os.path.exists(ENV_EXAMPLE), ENV_EXAMPLE)

    def test_all_code_keys_documented(self):
        documented = set(_example_keys())
        missing = (CODE_KEYS | MULTI_ACCOUNT_KEYS) - documented
        self.assertEqual(missing, set(), f".env.example 에 없는 키: {sorted(missing)}")

    def test_no_unknown_keys(self):
        extra = set(_example_keys()) - (CODE_KEYS | MULTI_ACCOUNT_KEYS)
        self.assertEqual(extra, set(), f"코드가 읽지 않는 키: {sorted(extra)}")

    def test_no_secret_values(self):
        with open(ENV_EXAMPLE, encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if s.startswith("#") or "=" not in s:
                    continue
                k, v = s.split("=", 1)
                self.assertEqual(v.strip(), "", f"{k.strip()} 에 값이 들어 있습니다")

    def test_code_keys_still_match_source(self):
        """코드에서 키를 새로 읽거나 이름을 바꾸면 위 목록도 갱신하게 한다."""
        with open(os.path.join(ROOT, "qoo10_alert.py"), encoding="utf-8") as f:
            src = f.read()
        found = set(re.findall(r"env\(\"([A-Z0-9_]+)\"", src))
        found |= set(re.findall(r"os\.environ\.get\(\"([A-Z0-9_]+)\"", src))
        found.discard("GITHUB_ACTIONS")    # Actions 런타임이 넣는 값 — 사용자가 채우지 않음
        found.discard("S")                 # Actions secrets JSON — 로컬에서는 .env 로 대체
        self.assertEqual(found, CODE_KEYS)


if __name__ == "__main__":
    unittest.main()
