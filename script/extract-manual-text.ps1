# Extract text from aviation PDF manuals — Word COM with safe cache preservation
$ErrorActionPreference = "Continue"
$catalogPath = Join-Path $PSScriptRoot "..\server\ia-agent\manuals\manuals-catalog.json"
$outDir = Join-Path $PSScriptRoot "..\server\ia-agent\manuals\text"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$catalogJson = Get-Content -LiteralPath $catalogPath -Raw -Encoding UTF8
if ($catalogJson[0] -eq [char]0xFEFF) { $catalogJson = $catalogJson.Substring(1) }
$catalog = $catalogJson | ConvertFrom-Json

$skipCategories = @("shop_records")
$maxMB = 50
$maxChars = 80000

function Test-GoodCache([string]$content) {
  if ($null -eq $content -or $content.Trim().Length -lt 80) { return $false }
  if ($content -match 'EXTRACT_FAILED') { return $false }
  if ($content -match '^#\s*INDEX ONLY') { return $true }
  return $true
}

function Extract-WithWord([string]$pdfPath) {
  $word = $null
  $doc = $null
  try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($pdfPath, $false, $true, $false)
    if ($null -eq $doc) { throw "Word.Documents.Open returned null" }
    $text = ($doc.Content.Text -replace '\s+', ' ').Trim()
    $doc.Close($false)
    $word.Quit()
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
    return $text
  } catch {
    if ($doc) { try { $doc.Close($false) } catch {} }
    if ($word) { try { $word.Quit() } catch {} }
    throw $_
  }
}

$priority = @{
  "avionics" = 1; "engine" = 2; "airframe_cessna" = 3; "airframe_piper" = 4;
  "ignition" = 5; "fuel_carb" = 6; "propeller" = 7; "landing_gear" = 8;
  "inspection_procedures" = 9; "reference_torque" = 10; "airframe_tecnam" = 11;
  "troubleshooting" = 12; "reference_ata" = 13; "general" = 99
}

$docTypePriority = @{ "avionics_manual" = 0; "maintenance_manual" = 1; "ipc_parts" = 2; "component_manual" = 3; "inspection_procedure" = 4 }

$sorted = $catalog.manuals | Where-Object { $_.category -notin $skipCategories } |
  Sort-Object `
    @{ Expression = { if ($docTypePriority.ContainsKey($_.docType)) { $docTypePriority[$_.docType] } else { 50 } } }, `
    @{ Expression = { if ($priority.ContainsKey($_.category)) { $priority[$_.category] } else { 50 } } }, `
    sizeMB

$results = @()
foreach ($m in $sorted) {
  $outFile = Join-Path $outDir (($m.fileName -replace '[^\w\-\.]', '_') + ".txt")
  $entry = [ordered]@{ id = $m.id; fileName = $m.fileName; category = $m.category; fullPath = $m.fullPath; extracted = $false; charCount = 0; note = $null }

  if (Test-Path -LiteralPath $outFile) {
    $existing = Get-Content -LiteralPath $outFile -Raw -Encoding UTF8
    if (Test-GoodCache $existing) {
      $entry.extracted = $true; $entry.charCount = $existing.Length
      $entry.note = if ($existing -match 'INDEX ONLY') { "INDEX_CACHED" } else { "CACHED" }
      $results += [PSCustomObject]$entry
      Write-Output "CACHED | $($m.fileName)"
      continue
    }
  }

  if (-not (Test-Path -LiteralPath $m.fullPath)) {
    $entry.note = "FILE_NOT_FOUND"; $results += [PSCustomObject]$entry; continue
  }

  if ($m.sizeMB -gt $maxMB) {
    "# INDEX ONLY`nFile: $($m.fileName)`nPath: $($m.fullPath)`nCategory: $($m.category)`nDocType: $($m.docType)`nSizeMB: $($m.sizeMB)" | Set-Content $outFile -Encoding UTF8
    $entry.note = "INDEX_ONLY_LARGE"; $results += [PSCustomObject]$entry
    Write-Output "INDEX | $($m.fileName) ($($m.sizeMB) MB)"
    continue
  }

  try {
    $text = Extract-WithWord $m.fullPath
    if ($text.Length -lt 80) { throw "Extracted text too short ($($text.Length) chars)" }
    if ($text.Length -gt $maxChars) { $text = $text.Substring(0, $maxChars) + "`n...[truncated at $maxChars chars]" }
    $text | Set-Content -LiteralPath $outFile -Encoding UTF8
    $entry.extracted = $true; $entry.charCount = $text.Length
    Write-Output "OK | $($m.category) | $($m.fileName) | $($text.Length) chars"
  } catch {
    # Do NOT overwrite existing good cache on failure
    if (Test-Path -LiteralPath $outFile) {
      $prev = Get-Content -LiteralPath $outFile -Raw -Encoding UTF8
      if (Test-GoodCache $prev) {
        $entry.extracted = $true; $entry.charCount = $prev.Length; $entry.note = "KEPT_PREVIOUS"
        $results += [PSCustomObject]$entry
        Write-Output "KEPT | $($m.fileName)"
        continue
      }
    }
    "EXTRACT_FAILED: $($_.Exception.Message)" | Set-Content -LiteralPath $outFile -Encoding UTF8
    $entry.note = $_.Exception.Message
    Write-Output "FAIL | $($m.fileName) | $($_.Exception.Message)"
  }
  $results += [PSCustomObject]$entry
}

$index = [ordered]@{
  version = 2
  generatedAt = (Get-Date).ToUniversalTime().ToString("o")
  extracted = @($results | Where-Object { $_.extracted }).Count
  skipped = @($results | Where-Object { $_.note -match 'INDEX' }).Count
  failed = @($results | Where-Object { $_.note -and $_.note -notmatch 'CACHED|INDEX|KEPT' }).Count
  entries = $results
}
[System.IO.File]::WriteAllText((Join-Path $outDir "..\manuals-index.json"), ($index | ConvertTo-Json -Depth 4), [System.Text.UTF8Encoding]::new($false))
Write-Output "Done. Extracted: $($index.extracted) / $($results.Count), Failed: $($index.failed)"