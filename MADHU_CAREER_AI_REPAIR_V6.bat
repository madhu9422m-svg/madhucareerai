@echo off
setlocal
cd /d "%~dp0"
echo MADHU CAREER AI V6.1 Email + Admin Repair
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0apply_v6.ps1"
if errorlevel 1 (
  echo.
  echo UPDATE FAILED. Check MADHU_V6_UPDATE_LOG.txt and validation logs.
  pause
  exit /b 1
)
echo.
echo Update completed. Read README_V6_EMAIL_SETUP.txt.
pause
