@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if /i "%~1"=="/silent" (set "SILENT=1") else (set "SILENT=")

if not exist ".env" (
  echo.
  echo [!] .env 파일이 없습니다.
  echo     .env.example 파일을 복사해 이름을 .env 로 바꾸고 값을 채워 주세요.
  echo     자세한 방법은 README_설치방법.md 를 보세요.
  echo.
  if not defined SILENT pause
  exit /b 1
)

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo.
  echo [!] 파이썬을 찾지 못했습니다.
  echo     python.org 에서 파이썬을 설치하고 "Add python.exe to PATH" 를 체크해 주세요.
  echo.
  if not defined SILENT pause
  exit /b 1
)

if defined SILENT (
  if not exist "logs" mkdir "logs"
  %PY% sync_oliveyoung.py --no-telegram >> "logs\oy_sync.log" 2>&1
  exit /b %errorlevel%
)

%PY% sync_oliveyoung.py %*
echo.
pause
endlocal
