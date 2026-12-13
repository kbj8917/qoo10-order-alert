@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "TASK=Pickle_OY_Sync"
set "BAT=%~dp0run_oy_sync.bat"

echo ============================================================
echo  올리브영 자동연동 - 매일 08:30 자동 실행 등록
echo ============================================================
echo.
echo  등록할 명령: "%BAT%" /silent
echo  실행 시각  : 매일 08:30
echo.
echo  * 이 창에서 "관리자 권한"이 필요할 수 있습니다.
echo    (안 되면 이 파일을 마우스 오른쪽 클릭 → 관리자 권한으로 실행)
echo.

schtasks /Create /TN "%TASK%" /TR "\"%BAT%\" /silent" /SC DAILY /ST 08:30 /F
if errorlevel 1 (
  echo.
  echo [!] 등록에 실패했습니다. 위 오류 메시지를 확인해 주세요.
  echo.
  pause
  exit /b 1
)

echo.
echo [OK] 매일 08:30 에 자동으로 실행되도록 등록했습니다.
echo      로그 파일: "%~dp0logs\oy_sync.log"
echo.
echo      * 지금 바로 한 번 시험:  schtasks /Run /TN "%TASK%"
echo      * 등록 취소        :  schtasks /Delete /TN "%TASK%" /F
echo      * PC 가 꺼져 있으면 그날은 실행되지 않습니다.
echo.
pause
