# Trigger a Render deploy for Squawk King IA
# Usage:
#   $env:RENDER_API_KEY = "rnd_..."   # Render Dashboard → Account Settings → API Keys
#   powershell -File script/deploy-render.ps1
# Optional:
#   -ServiceId srv-d951420js32c73f8ibu0
#   -ClearCache

param(
  [string]$ServiceId = "srv-d951420js32c73f8ibu0",
  [ValidateSet("clear", "do_not_clear")]
  [string]$ClearCache = "do_not_clear",
  [string]$CommitId = ""
)

$ErrorActionPreference = "Stop"

if (-not $env:RENDER_API_KEY) {
  Write-Host @"
RENDER_API_KEY is not set.

Manual deploy (no API key):
  1. Open https://dashboard.render.com/web/$ServiceId
  2. Confirm repo: JP3MX/jp3aviation  branch: main
  3. Click Manual Deploy → Deploy latest commit

API deploy:
  `$env:RENDER_API_KEY = 'rnd_...'
  powershell -File script/deploy-render.ps1
"@
  exit 1
}

$body = @{ clearCache = $ClearCache }
if ($CommitId) { $body.commitId = $CommitId }

$json = $body | ConvertTo-Json -Compress
$uri = "https://api.render.com/v1/services/$ServiceId/deploys"

Write-Host "Triggering Render deploy for $ServiceId ..."
$response = Invoke-RestMethod -Method Post -Uri $uri `
  -Headers @{
    Authorization = "Bearer $($env:RENDER_API_KEY)"
    Accept        = "application/json"
    "Content-Type" = "application/json"
  } `
  -Body $json

Write-Host "Deploy queued."
$response | ConvertTo-Json -Depth 6
Write-Host "Monitor: https://dashboard.render.com/web/$ServiceId"
Write-Host "Health:  https://squawk.jp3aviation.com/api/health (after DNS points to Render)"