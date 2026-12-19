$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$Payload = Join-Path $Root "payload"
if (-not (Test-Path (Join-Path $Root "package.json"))) {
    throw "package.json was not found. Extract this update into the MADHU_CAREER_AI project root."
}
if (-not (Test-Path $Payload)) {
    throw "payload folder is missing. Extract the complete update ZIP."
}
$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$Backup = Join-Path $Root ("backup\MADHU_ADMIN_CENTER_FIXED_" + $Stamp)
New-Item -ItemType Directory -Force -Path $Backup | Out-Null

$Files = Get-ChildItem -LiteralPath $Payload -File -Recurse
if ($Files.Count -eq 0) { throw "No update files were found in payload." }

Write-Host "Backing up existing files..."
foreach ($File in $Files) {
    $Relative = $File.FullName.Substring($Payload.Length).TrimStart([char[]]"\/")
    $Destination = Join-Path $Root $Relative
    if (Test-Path -LiteralPath $Destination -PathType Leaf) {
        $BackupFile = Join-Path $Backup $Relative
        $BackupDir = Split-Path -Parent $BackupFile
        New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
        Copy-Item -LiteralPath $Destination -Destination $BackupFile -Force
    }
}
Write-Host "Backup created: $Backup"
Write-Host "Copying update files..."
foreach ($File in $Files) {
    $Relative = $File.FullName.Substring($Payload.Length).TrimStart([char[]]"\/")
    $Destination = Join-Path $Root $Relative
    $DestinationDir = Split-Path -Parent $Destination
    New-Item -ItemType Directory -Force -Path $DestinationDir | Out-Null
    Copy-Item -LiteralPath $File.FullName -Destination $Destination -Force
}
Write-Host "All update files copied successfully."
Write-Host "BACKUP_PATH=$Backup"
