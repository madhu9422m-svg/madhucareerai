@echo off
setlocal EnableExtensions
chcp 65001 >nul
title MADHU CAREER AI - Admin Control Center Update (Fixed)
set "ROOT=%~dp0"
echo ==========================================================
echo MADHU CAREER AI - ADMIN CONTROL CENTER UPDATE
echo ==========================================================
if not exist "%ROOT%package.json" (
  echo ERROR: package.json not found.
  echo Extract the complete update ZIP directly into your MADHU_CAREER_AI project root.
  pause
  exit /b 1
)
if not exist "%ROOT%payload\app\admin\layout.tsx" (
  echo ERROR: payload is missing. Extract the complete update ZIP again.
  pause
  exit /b 1
)
echo.
echo Creating backup and copying update files...
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%INSTALL_MADHU_ADMIN_UPDATE.ps1"
if errorlevel 1 (
  echo.
  echo ERROR: Backup or file copy failed. Do not delete your backup folder.
  pause
  exit /b 2
)
echo.
echo Running TypeScript validation...
if not exist "%ROOT%node_modules\.bin\tsc.cmd" (
  echo TypeScript compiler not found.
  echo Run npm.cmd install from this project folder, then run this BAT again.
  pause
  exit /b 3
)
call "%ROOT%node_modules\.bin\tsc.cmd" --noEmit
if errorlevel 1 (
  echo.
  echo WARNING: TypeScript validation failed. Update files were copied.
  echo Keep the backup folder and send the error output.
  pause
  exit /b 4
)
echo.
echo SUCCESS: Update files copied and TypeScript validation passed.
echo.
echo Next: restart with npm.cmd run dev and open http://localhost:3000/admin
echo Review supabase\admin_control_center.sql before running it in Supabase SQL Editor.
echo SQL is NOT executed automatically. Do not paste API keys into ChatGPT.
pause
