@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo 드라이런: 조회와 계산만 하고 큐텐·시트는 바꾸지 않습니다.
echo (처음 한 번은 --limit 20 으로 20건만 확인해 보세요)
echo.

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo [!] 파이썬을 찾지 못했습니다. python.org 에서 설치하고 PATH 를 체크해 주세요.
  pause
  exit /b 1
)

%PY% sync_oliveyoung.py --dry-run --limit 20 %*
echo.
pause
