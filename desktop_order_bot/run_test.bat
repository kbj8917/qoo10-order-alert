@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

if not exist ".env" (
  echo  [X] .env 파일이 없습니다. .env.example 을 .env 로 복사해 값을 채워 주세요.
  pause
  exit /b 1
)

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo  [X] Python 을 찾지 못했습니다. python.org 에서 설치하고 PATH 를 체크하세요.
  pause
  exit /b 1
)

echo.
echo  큐텐 API 연결을 확인하고, 텔레그램으로 테스트 메시지를 한 번 보냅니다.
echo  아무 것도 바꾸지 않습니다. 조회만 합니다.
echo.
%PY% qoo10_alert.py --test
echo.
echo  텔레그램에 "Qoo10 주문 알림 테스트 메시지입니다" 가 왔으면 정상입니다.
echo  (텔레그램을 비워 둔 경우에는 화면에만 출력됩니다)
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal
