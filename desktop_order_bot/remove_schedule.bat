@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "TASK=Pickle_Qoo10_Alert"

echo ============================================================
echo   큐텐 주문 알림 봇 - 자동 실행 해제
echo ============================================================
echo.
schtasks /End /TN "%TASK%" >nul 2>nul
schtasks /Delete /TN "%TASK%" /F
if errorlevel 1 (
  echo.
  echo  [i] 등록된 작업이 없거나 삭제하지 못했습니다.
  echo      schtasks /Query /TN "%TASK%" 로 확인해 보세요.
) else (
  echo.
  echo  [OK] 5분 자동 실행을 해제했습니다. 이제 자동으로 돌지 않습니다.
)
echo.
echo  * 폴더와 설정(.env)은 그대로 남아 있습니다. 다시 켜려면 setup_windows.bat 을 실행하세요.
echo  * logs\bot.log 와 seen_orders.json 도 그대로 있습니다.
echo.
echo  창을 닫으려면 아무 키나 누르세요...
pause >nul
endlocal
