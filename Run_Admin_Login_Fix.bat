@echo off
setlocal
title MADHU CAREER AI - Admin Login Fix
cd /d "%~dp0"
echo.
echo ==========================================
echo   MADHU CAREER AI - ADMIN LOGIN PATCH
echo ==========================================
echo.
if not exist "%~dp0Install_Admin_Login_Fix.ps1" (
  echo ERROR: Install_Admin_Login_Fix.ps1 is missing.
  echo Keep both files in the same folder.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install_Admin_Login_Fix.ps1"
set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" (
  echo PATCH FINISHED WITH ERRORS. Read the messages above.
) else (
  echo PATCH COMPLETED.
)
pause
exit /b %RC%
