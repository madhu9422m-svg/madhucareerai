@echo off
setlocal
cd /d "%~dp0"
echo ==============================================
echo MADHU CAREER AI - Windows dependency and build check
echo ==============================================
echo.
echo Installing dependencies and refreshing package-lock.json...
call npm install
if errorlevel 1 (
  echo.
  echo Dependency installation failed. Check internet access and Node.js/npm installation.
  pause
  exit /b 1
)
echo.
echo Running TypeScript check...
call npm run typecheck
if errorlevel 1 (
  echo.
  echo TypeScript check failed. Review the errors above.
  pause
  exit /b 1
)
echo.
echo Running production build...
call npm run build
if errorlevel 1 (
  echo.
  echo Production build failed. Review the errors above.
  pause
  exit /b 1
)
echo.
echo SUCCESS: dependency install, typecheck and production build completed.
pause
