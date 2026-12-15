@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "TASK=Pickle_Qoo10_Alert"
set "PYTHONUTF8=1"

echo ============================================================
echo   큐텐 주문 알림 봇 - 집 PC 5분 자동 실행 설치
echo ============================================================
echo.

rem ---------- 1) 파이썬 확인 ----------
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo  [X] 파이썬을 찾지 못했습니다.
  echo      https://www.python.org/downloads/ 에서 설치하고
  echo      설치 첫 화면의 "Add python.exe to PATH" 를 체크하세요.
  goto :fail
)
for /f "delims=" %%v in ('%PY% --version 2^>^&1') do echo  [OK] Python %%v  [%PY%]

rem ---------- 2) 필요한 패키지 ----------
echo.
echo  [1/4] 필요한 패키지 설치 - requirements.txt
%PY% -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 echo  [i] 패키지 설치 경고 - 이 봇은 표준 라이브러리만 쓰므로 그대로 진행합니다.

rem ---------- 3) .env 확인 ----------
echo.
if exist ".env" goto :envcheck
if exist ".env.env" (
  ren ".env.env" ".env"
  echo  [i] .env.env 이름을 .env 로 바꿔 두었습니다.
  goto :envcheck
)
if exist ".env.example" copy /y ".env.example" ".env" >nul
echo  [X] .env 파일이 없어 .env.example 을 .env 로 복사해 두었습니다.
echo      메모장으로 .env 를 열어 값을 채운 뒤 이 파일을 다시 실행하세요.
goto :fail

:envcheck
set "MISS="
set "HAVE_SAK="
findstr /R /C:"^QOO10_SAK=." ".env" >nul 2>nul && set "HAVE_SAK=1"
if not defined HAVE_SAK (
  for %%K in (QOO10_API_KEY QOO10_USER_ID QOO10_PASSWORD) do (
    findstr /R /C:"^%%K=." ".env" >nul 2>nul || set "MISS=!MISS! %%K"
  )
)
if defined MISS (
  echo  [X] .env 에 비어 있는 필수 값이 있습니다:!MISS!
  echo      메모장으로 .env 를 열어 값을 채워 주세요.
  goto :fail
)
echo  [OK] .env 필수 값 확인됨
findstr /R /C:"^TELEGRAM_BOT_TOKEN=." ".env" >nul 2>nul || echo  [i] 텔레그램 토큰이 비어 있습니다. 알림을 받으려면 TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID 를 채우세요.

rem ---------- 4) 작업 스케줄러 등록 ----------
echo.
echo  [2/4] 작업 스케줄러에 5분마다 자동 실행 등록 - 창은 뜨지 않습니다
schtasks /Create /TN "%TASK%" /TR "wscript.exe \"%~dp0run_hidden.vbs\"" /SC MINUTE /MO 5 /F
if errorlevel 1 (
  echo  [X] 등록에 실패했습니다.
  echo      이 파일을 마우스 오른쪽 클릭 후 "관리자 권한으로 실행" 으로 다시 시도하세요.
  goto :fail
)

echo.
echo  [3/4] 실행 조건 다듬기 - 15분 넘게 걸리면 종료, 이미 도는 중이면 겹쳐 시작하지 않음
powershell -NoProfile -ExecutionPolicy Bypass -Command "try{$t=Get-ScheduledTask -TaskName '%TASK%';$t.Settings.ExecutionTimeLimit='PT15M';$t.Settings.MultipleInstances='IgnoreNew';$t.Settings.StartWhenAvailable=$true;$t.Settings.DisallowStartIfOnBatteries=$false;$t.Settings.StopIfGoingOnBatteries=$false;Set-ScheduledTask -TaskName '%TASK%' -Settings $t.Settings|Out-Null;exit 0}catch{exit 1}" >nul 2>nul
if errorlevel 1 echo  [i] 실행 조건 다듬기는 건너뜁니다. 등록 자체는 정상입니다.

echo.
echo  [4/4] 지금 한 번 실행해서 확인합니다 - 20초 기다립니다
schtasks /Run /TN "%TASK%"
timeout /t 20 /nobreak >nul
echo.
echo  ----- logs\bot.log 마지막 15줄 -----
powershell -NoProfile -Command "if(Test-Path 'logs\bot.log'){Get-Content 'logs\bot.log' -Tail 15 -Encoding UTF8}else{'아직 로그가 없습니다. run_test.bat 으로 먼저 확인해 보세요.'}"
echo  -----------------------------------
echo.
echo  [OK] 설치가 끝났습니다. 이제 5분마다 자동으로 주문을 확인합니다.
echo       - 등록 확인 : schtasks /Query /TN "%TASK%"
echo       - 지금 실행 : schtasks /Run /TN "%TASK%"
echo       - 기록 보기 : logs\bot.log
echo       - 자동 실행 끄기 : remove_schedule.bat
echo.
echo  * 알림이 두 번 오면 GitHub Actions 의 같은 봇이 함께 도는 것입니다.
echo    GitHub 저장소 Actions 탭에서 그 워크플로를 Disable 해 주세요.
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal
exit /b 0

:fail
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal
exit /b 1
