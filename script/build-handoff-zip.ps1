# Build a sanitized handoff zip for third-party deploy (no secrets / no personal paths)
$ErrorActionPreference = "Stop"

$src = Join-Path $PSScriptRoot ".."
$src = (Resolve-Path $src).Path
$root = Split-Path $src -Parent
$stage = Join-Path $root "_handoff-staging\jp3aviation"
$zip = Join-Path $env:USERPROFILE "Downloads\jp3aviation-handoff.zip"

$excludeDirs = @("node_modules", "dist", "android", ".git", "_handoff-staging")
$excludeFiles = @(".env", "data.db")

$personalManualPatterns = @(
  "CapitalOne", "DirectDeposit", "Eval22", "Shop_Etiquette", "42199861001",
  "Reprise", "STMT_", "Credit Card"
)

function Test-PersonalManual([string]$name) {
  foreach ($p in $personalManualPatterns) {
    if ($name -match [regex]::Escape($p)) { return $true }
  }
  return $false
}

function Sanitize-Text([string]$text) {
  if (-not $text) { return $text }
  $text = $text -replace "joepalmas82@gmail\.com", "YOUR_EMAIL@example.com"
  $text = $text -replace "C:\\Users\\Joepa", "."
  $text = $text -replace "C:/Users/Joepa", "."
  $text = $text -replace "[D-F]:\\[^`"\r\n]+", "./data/local"
  $text = $text -replace "[REDACTED MECHANIC]", "Demo Mechanic"
  $text = $text -replace "Joe Palmas Jr", "Demo Mechanic"
  $text = $text -replace "J\. Palmas", "Demo Mechanic"
  return $text
}

function Filter-ManualJson([string]$path) {
  if (-not (Test-Path $path)) { return }
  $raw = Get-Content $path -Raw -Encoding UTF8
  $data = $raw | ConvertFrom-Json

  if ($data.PSObject.Properties.Name -contains "manuals") {
    $kept = @($data.manuals | Where-Object { -not (Test-PersonalManual $_.fileName) })
    foreach ($m in $kept) {
      if ($m.PSObject.Properties.Name -contains "fullPath") {
        $m.fullPath = if ($m.fileName) { "manuals/$($m.fileName)" } else { "" }
      }
      if ($m.PSObject.Properties.Name -contains "note") {
        $m.note = Sanitize-Text $m.note
      }
    }
    $data.manuals = $kept
    if ($data.stats) {
      $data.stats.totalManuals = $kept.Count
    }
  }

  if ($data.PSObject.Properties.Name -contains "entries") {
    $kept = @()
    foreach ($e in $data.entries) {
      if (Test-PersonalManual $e.fileName) { continue }
      if ($e.PSObject.Properties.Name -contains "fullPath") {
        $e.fullPath = if ($e.fileName) { "manuals/$($e.fileName)" } else { "" }
      }
      if ($e.PSObject.Properties.Name -contains "excerpt") {
        $e.excerpt = Sanitize-Text $e.excerpt
        if ($e.excerpt -match "Reprise Financial|CapitalOne|Payment Due|Account Number") { continue }
      }
      if ($e.PSObject.Properties.Name -contains "note") {
        $e.note = Sanitize-Text $e.note
      }
      $kept += $e
    }
    $data.entries = $kept
    if ($data.total) { $data.total = $kept.Count }
    if ($data.extracted) { $data.extracted = $kept.Count }
  }

  if ($data.PSObject.Properties.Name -contains "scanRoots") {
    $data.scanRoots = @("./manuals", "./data")
  }

  ($data | ConvertTo-Json -Depth 20) | Set-Content $path -Encoding UTF8
}

Write-Host "Staging from $src ..."
Remove-Item (Split-Path $stage -Parent) -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $stage -Force | Out-Null

robocopy $src $stage /E /XD $excludeDirs /XF .env data.db *.db *.db-shm *.db-wal /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null

# Sanitize JSON knowledge indexes
Filter-ManualJson (Join-Path $stage "server\ia-agent\manuals\manuals-catalog.json")
Filter-ManualJson (Join-Path $stage "server\ia-agent\manuals\manuals-index.json")
Filter-ManualJson (Join-Path $stage "server\ia-agent\manuals\manual-knowledge.json")

# Sanitize text-bearing files
$textExtensions = @(".ps1", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".txt", ".yml", ".yaml", ".toml", ".sh")
Get-ChildItem $stage -Recurse -File | Where-Object {
  $textExtensions -contains $_.Extension.ToLower()
} | ForEach-Object {
  $content = Get-Content $_.FullName -Raw -Encoding UTF8
  $sanitized = Sanitize-Text $content
  if ($sanitized -ne $content) {
    Set-Content $_.FullName -Value $sanitized -Encoding UTF8 -NoNewline
  }
}

# Remove extracted text for personal PDFs
Get-ChildItem (Join-Path $stage "server\ia-agent\manuals\text") -File -ErrorAction SilentlyContinue | Where-Object {
  Test-PersonalManual $_.Name
} | Remove-Item -Force

# Ensure .env is not in package
Remove-Item (Join-Path $stage ".env") -Force -ErrorAction SilentlyContinue

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path "$stage\*" -DestinationPath $zip -CompressionLevel Optimal

$sizeMB = [math]::Round((Get-Item $zip).Length / 1MB, 2)
$fileCount = (Get-ChildItem $stage -Recurse -File).Count
Write-Host "Created: $zip"
Write-Host "Files: $fileCount | Size: ${sizeMB} MB"
Write-Host "Excluded: .env, data.db, node_modules, dist, personal financial docs, local paths"