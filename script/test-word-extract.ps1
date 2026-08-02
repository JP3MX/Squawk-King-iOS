# Quick Word COM test for a single PDF
param([string]$PdfPath = "D:\Garmin G5 8.27 Installation Manual.pdf")

$sw = [Diagnostics.Stopwatch]::StartNew()
$word = $null
$doc = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  Write-Output "Opening: $PdfPath"
  $doc = $word.Documents.Open($PdfPath, $false, $true, $false)
  if ($null -eq $doc) { throw "Open returned null" }
  $t = ($doc.Content.Text -replace '\s+', ' ').Trim()
  $doc.Close($false)
  $word.Quit()
  $sw.Stop()
  Write-Output "OK: $($t.Length) chars in $([math]::Round($sw.Elapsed.TotalSeconds, 1))s"
  Write-Output $t.Substring(0, [Math]::Min(200, $t.Length))
} catch {
  $sw.Stop()
  Write-Output "FAIL after $([math]::Round($sw.Elapsed.TotalSeconds, 1))s: $($_.Exception.Message)"
  if ($doc) { try { $doc.Close($false) } catch {} }
  if ($word) { try { $word.Quit() } catch {} }
  exit 1
}