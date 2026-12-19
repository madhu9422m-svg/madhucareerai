$ErrorActionPreference = "Stop"
$Root = Get-Location
$Payload = Join-Path $PSScriptRoot "payload"
$Required = @(
  (Join-Path $Root "package.json"),
  (Join-Path $Payload "app\dashboard\layout.tsx"),
  (Join-Path $Payload "app\dashboard\theme-toggle.tsx"),
  (Join-Path $Payload "app\globals.css.addition")
)
foreach ($item in $Required) {
  if (-not (Test-Path -LiteralPath $item)) { throw "Required file not found: $item" }
}
$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$Backup = Join-Path $Root "backup\MADHU_GLASS_USER_$Stamp"
New-Item -ItemType Directory -Force -Path $Backup | Out-Null
$Targets = @(
  "app\dashboard\layout.tsx",
  "app\dashboard\theme-toggle.tsx",
  "app\globals.css"
)
Write-Host "Creating backup: $Backup"
foreach ($relative in $Targets) {
  $target = Join-Path $Root $relative
  if (Test-Path -LiteralPath $target) {
    $dest = Join-Path $Backup $relative
    New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
    Copy-Item -LiteralPath $target -Destination $dest -Force
  }
}
try {
  Write-Host "Applying glassmorphism User Page theme..."
  $layoutDest = Join-Path $Root "app\dashboard\layout.tsx"
  Copy-Item -LiteralPath (Join-Path $Payload "app\dashboard\layout.tsx") -Destination $layoutDest -Force
  Copy-Item -LiteralPath (Join-Path $Payload "app\dashboard\theme-toggle.tsx") -Destination (Join-Path $Root "app\dashboard\theme-toggle.tsx") -Force
  $cssPath = Join-Path $Root "app\globals.css"
  $cssText = Get-Content -LiteralPath $cssPath -Raw
  if ($cssText -notmatch "MADHU CAREER AI - GLASSMORPHISM USER THEME") {
    Add-Content -LiteralPath $cssPath -Value "`r`n"
    Get-Content -LiteralPath (Join-Path $Payload "app\globals.css.addition") -Raw | Add-Content -LiteralPath $cssPath
  }
  Write-Host "Running TypeScript validation..."
  & npm.cmd exec tsc -- --noEmit
  if ($LASTEXITCODE -ne 0) { throw "TypeScript validation failed with exit code $LASTEXITCODE" }
  Write-Host ""
  Write-Host "SUCCESS: Glassmorphism User Page theme installed."
  Write-Host "Backup: $Backup"
  Write-Host "Restart the development server: npm.cmd run dev"
  Write-Host "Open: http://localhost:3000/dashboard"
} catch {
  Write-Host ""
  Write-Host "ERROR: $($_.Exception.Message)"
  Write-Host "Restoring original files from backup..."
  foreach ($relative in $Targets) {
    $saved = Join-Path $Backup $relative
    $target = Join-Path $Root $relative
    if (Test-Path -LiteralPath $saved) {
      New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
      Copy-Item -LiteralPath $saved -Destination $target -Force
    } elseif ($relative -eq "app\dashboard\theme-toggle.tsx" -and (Test-Path -LiteralPath $target)) {
      Remove-Item -LiteralPath $target -Force
    }
  }
  throw "Installation rolled back. Original files restored. Backup: $Backup"
}
