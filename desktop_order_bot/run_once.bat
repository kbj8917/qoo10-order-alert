@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

if /i "%~1"=="/silent" set "SILENT=1"

if not exist ".env" goto :noenv

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY goto :nopy

if not exist "logs" mkdir "logs"
set "LOG=logs\bot.log"
if exist "%LOG%" for %%F in ("%LOG%") do if %%~zF GTR 5000000 move /y "%LOG%" "%LOG%.1" >nul 2>nul

if defined SILENT goto :silent

echo.
echo  [큐텐 주문 알림] 확인을 시작합니다. 신규 주문이 있으면 텔레그램으로 갑니다.
echo.
%PY% qoo10_alert.py %*
set "RC=%errorlevel%"
echo.
if "%RC%"=="0" echo  [OK] 끝났습니다.
if not "%RC%"=="0" echo  [X] 오류 코드 %RC% 입니다. 위 메시지를 확인하세요.
echo  로그 파일: %LOG%
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal & exit /b %RC%

:silent
echo ---- %DATE% %TIME% 시작 ---- >> "%LOG%"
%PY% qoo10_alert.py >> "%LOG%" 2>&1
set "RC=%errorlevel%"
echo ---- %DATE% %TIME% 끝 - exit %RC% ---- >> "%LOG%"
endlocal & exit /b %RC%

:noenv
echo  [X] .env 파일이 없습니다.
echo      .env.example 을 복사해 이름을 .env 로 바꾸고 값을 채워 주세요.
echo      방법은 설치방법.txt 를 보세요.
if not defined SILENT pause
endlocal & exit /b 1

:nopy
echo  [X] 파이썬(python)을 찾지 못했습니다.
echo      python.org 에서 설치할 때 "Add python.exe to PATH" 를 체크하세요.
if not defined SILENT pause
endlocal & exit /b 1
