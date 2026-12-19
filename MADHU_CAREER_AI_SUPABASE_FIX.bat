@echo off
setlocal
title MADHU CAREER AI - Supabase Fix

set "PROJECT=C:\Users\cmk\Pictures\MADHU_CAREER_AI_Automation_Required\MADHU_CAREER_AI"

if not exist "%PROJECT%\package.json" (
  echo ERROR: MADHU CAREER AI project folder was not found:
  echo %PROJECT%
  pause
  exit /b 1
)

cd /d "%PROJECT%"
set "PATCH=%TEMP%\madhu_career_ai_patch.ps1"

> "%PATCH%" echo $ErrorActionPreference = 'Stop'
>>"%PATCH%" echo $root = 'C:\Users\cmk\Pictures\MADHU_CAREER_AI_Automation_Required\MADHU_CAREER_AI'
>>"%PATCH%" echo $files = @(
>>"%PATCH%" echo   @{ Path = 'lib\required-services.ts'; Old = 'configured: hasRealValue("NEXT_PUBLIC_SUPABASE_URL") ^&^& hasRealValue("SUPABASE_SERVICE_ROLE_KEY")'; New = 'configured: hasRealValue("NEXT_PUBLIC_SUPABASE_URL") ^&^& (hasRealValue("SUPABASE_SERVICE_ROLE_KEY") ^|^| hasRealValue("SUPABASE_SECRET_KEY"))' },
>>"%PATCH%" echo   @{ Path = 'app\api\automation\run\route.ts'; Old = '    if (!process.env.NEXT_PUBLIC_SUPABASE_URL ^|^| !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase server credentials are missing.");' + "`r`n" + '    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);'; New = '    const supabaseServerKey = process.env.SUPABASE_SERVICE_ROLE_KEY ^|^| process.env.SUPABASE_SECRET_KEY;' + "`r`n" + '    if (!process.env.NEXT_PUBLIC_SUPABASE_URL ^|^| !supabaseServerKey) throw new Error("Supabase server credentials are missing.");' + "`r`n" + '    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, supabaseServerKey);' }
>>"%PATCH%" echo )
>>"%PATCH%" echo foreach ($item in $files) {
>>"%PATCH%" echo   $path = Join-Path $root $item.Path
>>"%PATCH%" echo   if (-not (Test-Path -LiteralPath $path)) { throw "Missing file: $($item.Path)" }
>>"%PATCH%" echo   $content = [System.IO.File]::ReadAllText($path)
>>"%PATCH%" echo   if (-not $content.Contains($item.Old)) { throw "Expected code was not found in $($item.Path). No patch was applied to that file." }
>>"%PATCH%" echo }
>>"%PATCH%" echo foreach ($item in $files) {
>>"%PATCH%" echo   $path = Join-Path $root $item.Path
>>"%PATCH%" echo   $backup = "$path.bak"
>>"%PATCH%" echo   Copy-Item -LiteralPath $path -Destination $backup -Force
>>"%PATCH%" echo   $content = [System.IO.File]::ReadAllText($path)
>>"%PATCH%" echo   $content = $content.Replace($item.Old, $item.New)
>>"%PATCH%" echo   [System.IO.File]::WriteAllText($path, $content, [System.Text.UTF8Encoding]::new($false))
>>"%PATCH%" echo   Write-Host "Patched: $($item.Path)"
>>"%PATCH%" echo   Write-Host "Backup:  $($item.Path).bak"
>>"%PATCH%" echo }
>>"%PATCH%" echo Write-Host ''
>>"%PATCH%" echo Write-Host 'Patch completed. Run npm.cmd run build to validate.'
>>"%PATCH%" echo Write-Host 'Restart the development server after the patch.'

echo.
echo Applying the Supabase configuration fix...
powershell -NoProfile -ExecutionPolicy Bypass -File "%PATCH%"
if errorlevel 1 (
  echo.
  echo PATCH FAILED. Existing source files were not intentionally overwritten
  echo unless the patch completed and created their .bak backups.
  pause
  exit /b 1
)

echo.
echo Starting production build validation...
call npm.cmd run build
if errorlevel 1 (
  echo.
  echo Build failed. Keep the .bak backups and share the build error.
  pause
  exit /b 1
)

echo.
echo SUCCESS: Supabase patch applied and build passed.
echo Backups are saved beside the changed files with .bak extensions.
echo Restart the local app with: npm.cmd run dev
echo.
pause
