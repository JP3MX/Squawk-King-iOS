# Build aviation manual catalog from D: and C:
# In scope: maintenance manuals (AMM/MM/SM/OH), IPCs, parts books, component manuals
$excludeNames = 'appraisal|Nobles|ROG_MAXIMUS|Closed-School|UBAF|Scanner System|Shadow Glenn|tax return|tax compliant|eReceipt|Divorse|zippia|Payoff|direct-deposit|Open Source Software|Nick Divorse|Resume|VER3\.16|ACFrOg'
$scanRoots = @('D:\', 'C:\Users\Joepa\Downloads', 'C:\Users\Joepa\Documents', 'C:\Users\Joepa\OneDrive')
$pdfs = foreach ($root in $scanRoots) {
  if (Test-Path $root) {
    Get-ChildItem -Path $root -Recurse -Filter *.pdf -File -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -notmatch 'node_modules|\.git|Windows\\|Program Files' -and $_.Name -notmatch $excludeNames }
  }
}
$dedup = $pdfs | Group-Object { "$($_.Name.ToLower())|$($_.Length)" } | ForEach-Object { $_.Group | Select-Object -First 1 }

function Get-DocType($name, $dir) {
  $n = "$name $dir".ToLower()
  if ($n -match '\bipc\b|illustrated parts|parts catalog|parts book|parts catalogue') { return 'ipc_parts' }
  if ($n -match 'parts order|parts_order|parts worksheet') { return 'parts_reference' }
  if ($n -match '\bamm\b|_amm_|maintenance manual|mmh_|service manual|overhaul manual|operator.?s manual|o/m\b|line maintenance|sm d\d|service manual d\d|172rmm|d972-13|d2065') { return 'maintenance_manual' }
  if ($n -match 'installation manual|\bim_\b|om_|owners manual|component|bendix|hartzell|marvel|schebler|mccauley|mpc ') { return 'component_manual' }
  if ($n -match '100 hr|50 hr|annual|inspection|checklist') { return 'inspection_procedure' }
  if ($n -match 'garmin|g1000|g5|gfc|avionics|transponder|pma6000') { return 'avionics_manual' }
  if ($n -match 'ad\d|airworthiness|service bulletin|\bsb\b|si\d|lycoming si') { return 'regulatory_reference' }
  if ($n -match 'tappet|logbook|lb\d|^n\d') { return 'shop_records' }
  return 'reference'
}

function Get-SystemCategory($name, $dir, $docType) {
  $n = "$name $dir".ToLower()
  if ($docType -eq 'ipc_parts') {
    if ($n -match 'tecnam|p2006') { return 'ipc_tecnam' }
    if ($n -match 'cleveland|wheel|brake|landing') { return 'ipc_landing_gear' }
    if ($n -match 'cessna|172|152') { return 'ipc_cessna' }
    if ($n -match 'piper|seneca|pa-34|pa34|pa28') { return 'ipc_piper' }
    return 'ipc_general'
  }
  if ($n -match 'lycoming|continental|rotax|912|o-320|lio-360|io-') { return 'engine' }
  if ($n -match 'piper|seneca|pa-34|pa34|pa28|archer') { return 'airframe_piper' }
  if ($n -match 'cessna|172|152') { return 'airframe_cessna' }
  if ($n -match 'tecnam|p2006') { return 'airframe_tecnam' }
  if ($n -match 'garmin|g1000|g5|gfc|ngt-900|pma6000|avionics|g500') { return 'avionics' }
  if ($n -match 'bendix|magneto|mag o-h|ignition') { return 'ignition' }
  if ($n -match 'marvel|carb|schebler') { return 'fuel_carb' }
  if ($n -match 'hartzell|propeller|\bprop\b|mpc') { return 'propeller' }
  if ($n -match 'cleveland|wheel|brake|landing gear|ad2005') { return 'landing_gear' }
  if ($n -match '100 hr|50 hr|annual|inspection|checklist') { return 'inspection_procedures' }
  if ($n -match 'torque') { return 'reference_torque' }
  if ($n -match 'troubleshoot|alternator') { return 'troubleshooting' }
  if ($n -match 'ata-chapter') { return 'reference_ata' }
  return 'general'
}

$items = $dedup | ForEach-Object {
  $docType = Get-DocType $_.Name $_.DirectoryName
  [ordered]@{
    id = [guid]::NewGuid().ToString()
    fileName = $_.Name
    fullPath = $_.FullName
    sizeBytes = $_.Length
    sizeMB = [math]::Round($_.Length / 1MB, 2)
    docType = $docType
    category = Get-SystemCategory $_.Name $_.DirectoryName $docType
    lastModified = $_.LastWriteTimeUtc.ToString('o')
  }
} | Sort-Object docType, category, fileName

$outDir = Join-Path $PSScriptRoot '..\server\ia-agent\manuals'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$catalog = [ordered]@{
  version = 2
  policy = 'Maintenance manuals, IPCs, and parts books are in scope for IA system knowledge'
  generatedAt = (Get-Date).ToUniversalTime().ToString('o')
  scanRoots = $scanRoots
  stats = [ordered]@{
    totalManuals = $items.Count
    byDocType = ($items | Group-Object { $_.docType } | ForEach-Object { [ordered]@{ docType = $_.Name; count = $_.Count } })
    byCategory = ($items | Group-Object { $_.category } | ForEach-Object { [ordered]@{ category = $_.Name; count = $_.Count } })
  }
  manuals = $items
}
$catalogPath = Join-Path $outDir 'manuals-catalog.json'
$utf8 = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($catalogPath, ($catalog | ConvertTo-Json -Depth 6), $utf8)
Write-Output "Wrote $($items.Count) manuals to $catalogPath"
$items | Group-Object docType | Sort-Object Name | ForEach-Object { Write-Output "docType $($_.Name): $($_.Count)" }