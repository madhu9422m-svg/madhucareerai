@echo off
setlocal
title MADHU CAREER AI - Glassmorphism User Page Update
echo ==========================================================
echo MADHU CAREER AI - GLASSMORPHISM USER PAGE UPDATE
echo ==========================================================
echo.
echo Run this BAT from your MADHU_CAREER_AI project root.
echo It backs up the files it changes and validates TypeScript.
echo.
set "ROOT=%CD%"
if not exist "%ROOT%\package.json" (
  echo ERROR: package.json not found.
  echo Open CMD in the MADHU_CAREER_AI project folder and run this BAT there.
  pause
  exit /b 1
)
if not exist "%~dp0INSTALL_MADHU_GLASS_USER.ps1" (
  echo ERROR: Installer PowerShell file is missing. Extract the complete ZIP.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INSTALL_MADHU_GLASS_USER.ps1"
if errorlevel 1 (
  echo.
  echo INSTALLATION FAILED. Review the error above.
  pause
  exit /b 1
)
echo.
pause
