#!/usr/bin/env bash
# 집 PC(윈도우)용 zip 만들기 — qoo10_alert.py 를 항상 최신 본체에서 복사해 넣는다.
#   사용법: bash desktop_order_bot/build_zip.sh [출력경로]
#   기본 출력: downloads/qoo10_desktop_bot.zip (압축 안에 qoo10_bot/ 폴더 하나로 풀린다)
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
OUT="${1:-$REPO/../downloads/qoo10_desktop_bot.zip}"

mkdir -p "$(dirname "$OUT")"
rm -f "$OUT"

python3 - "$REPO" "$HERE" "$OUT" <<'PY'
import os
import sys
import zipfile

repo, here, out = sys.argv[1:4]
files = [
    (os.path.join(repo, "qoo10_alert.py"), "qoo10_alert.py"),
    (os.path.join(here, ".env.example"), ".env.example"),
    (os.path.join(here, "requirements.txt"), "requirements.txt"),
    (os.path.join(here, "run_once.bat"), "run_once.bat"),
    (os.path.join(here, "run_test.bat"), "run_test.bat"),
    (os.path.join(here, "run_chat_id.bat"), "run_chat_id.bat"),
    (os.path.join(here, "setup_windows.bat"), "setup_windows.bat"),
    (os.path.join(here, "remove_schedule.bat"), "remove_schedule.bat"),
    (os.path.join(here, "run_hidden.vbs"), "run_hidden.vbs"),
    (os.path.join(here, "설치방법.txt"), "설치방법.txt"),
]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for src, arc in files:
        z.write(src, "qoo10_bot/" + arc)
print("created:", out)
with zipfile.ZipFile(out) as z:
    for i in z.infolist():
        print(f"  {i.file_size:>7}  {i.filename}")
PY
