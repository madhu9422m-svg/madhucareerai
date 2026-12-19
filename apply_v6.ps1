$ErrorActionPreference = "Stop"
$ProjectRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$Log = Join-Path $ProjectRoot "MADHU_V6_UPDATE_LOG.txt"
function Write-Log([string]$Message) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $Message"
  Write-Host $line
  Add-Content -LiteralPath $Log -Value $line -Encoding UTF8
}
try {
  Set-Location -LiteralPath $ProjectRoot
  if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot "package.json"))) {
    throw "package.json was not found. Extract this ZIP directly into the MADHU_CAREER_AI folder containing package.json."
  }
  $Payload = Join-Path $ProjectRoot "payload"
  if (!(Test-Path -LiteralPath $Payload -PathType Container)) {
    throw "payload folder is missing. Extract ALL contents of the V6.1 ZIP into the project folder."
  }
  $Files = @(Get-ChildItem -LiteralPath $Payload -Recurse -File)
  if ($Files.Count -eq 0) { throw "payload folder is empty. Re-extract the complete V6.1 ZIP." }

  $stamp = Get-Date -Format "yyyyMMdd_HHmmss"
  $Backup = Join-Path $ProjectRoot "backup\MADHU_V6_1_$stamp"
  New-Item -ItemType Directory -Force -Path $Backup | Out-Null
  Write-Log "Project: $ProjectRoot"
  Write-Log "Backup: $Backup"

  foreach ($file in $Files) {
    $relative = $file.FullName.Substring($Payload.Length).TrimStart([char[]]@('\','/'))
    $destination = Join-Path $ProjectRoot $relative
    $backupPath = Join-Path $Backup $relative
    $parent = Split-Path -Parent $destination
    if (!(Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
    if (Test-Path -LiteralPath $destination) {
      $backupParent = Split-Path -Parent $backupPath
      if (!(Test-Path -LiteralPath $backupParent)) { New-Item -ItemType Directory -Force -Path $backupParent | Out-Null }
      Copy-Item -LiteralPath $destination -Destination $backupPath -Force
    }
    Copy-Item -LiteralPath $file.FullName -Destination $destination -Force
    Write-Log "Updated: $relative"
  }
  Write-Log "Patch copied. .env.local was not included or modified."

  if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot "node_modules"))) {
    Write-Log "node_modules missing. Running npm.cmd install."
    & npm.cmd install 2>&1 | Tee-Object -FilePath (Join-Path $ProjectRoot "MADHU_V6_INSTALL_LOG.txt")
    if ($LASTEXITCODE -ne 0) { throw "npm install failed. See MADHU_V6_INSTALL_LOG.txt" }
  }

  Write-Log "Running TypeScript validation."
  & npm.cmd exec -- tsc --noEmit --pretty false 2>&1 | Tee-Object -FilePath (Join-Path $ProjectRoot "MADHU_V6_TYPESCRIPT_LOG.txt")
  if ($LASTEXITCODE -ne 0) { throw "TypeScript validation failed. See MADHU_V6_TYPESCRIPT_LOG.txt" }
  Write-Log "TypeScript validation passed."

  Write-Log "Running Next.js production build."
  & npm.cmd run build 2>&1 | Tee-Object -FilePath (Join-Path $ProjectRoot "MADHU_V6_BUILD_LOG.txt")
  if ($LASTEXITCODE -ne 0) { throw "Next.js build failed. See MADHU_V6_BUILD_LOG.txt" }
  Write-Log "Production build passed."
  Write-Log "Completed. Follow README_V6_EMAIL_SETUP.txt to configure Google OAuth and Gmail API."
  exit 0
}
catch {
  Write-Log "ERROR: $($_.Exception.Message)"
  exit 1
}
