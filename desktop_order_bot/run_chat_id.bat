@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo  [X] Python 을 찾지 못했습니다. python.org 에서 설치하고 PATH 를 체크하세요.
  pause
  exit /b 1
)

echo.
echo  텔레그램에서 내 봇에게 아무 메시지나 한 번 보낸 뒤 이 창을 열어야 합니다.
echo  아래에 chat_id = 숫자 가 나오면 그 숫자를 .env 의 TELEGRAM_CHAT_ID= 에 적으세요.
echo.
%PY% qoo10_alert.py --chat-id
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal
