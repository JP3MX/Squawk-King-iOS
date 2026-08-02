# Run all Squawk King IA training data extraction steps
$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$appRoot = Join-Path $scriptDir ".."

Set-Location -LiteralPath $appRoot
Write-Host "=== Squawk King IA extraction ===" -ForegroundColor Cyan
Write-Host "Working directory: $appRoot" -ForegroundColor DarkGray
Write-Host ""

Write-Host "[1/4] [REDACTED MECHANIC] logbook corpus (from JoePalmasLogbooks.csv)..." -ForegroundColor Green
python (Join-Path $scriptDir "extract-joe-palmas-logbooks.py")
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host ""

Write-Host "[2/4] Aviation manual catalog..." -ForegroundColor Green
& (Join-Path $scriptDir "catalog-manuals.ps1")
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host ""

Write-Host "[3/4] Manual PDF text extraction (Word COM, may take a while)..." -ForegroundColor Green
& (Join-Path $scriptDir "extract-manual-text.ps1")
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host ""

Write-Host "[4/5] Build manual knowledge index..." -ForegroundColor Green
node (Join-Path $scriptDir "build-manual-knowledge.mjs")
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host ""

Write-Host "[5/5] Scrub all names — [REDACTED MECHANIC] only..." -ForegroundColor Green
python (Join-Path $scriptDir "scrub-ia-agent-names.py")
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "=== Extraction complete ===" -ForegroundColor Cyan