# Push visual-regression YAML fix to JP3MX/jp3aviation on GitHub
$ErrorActionPreference = "Stop"
$src = Split-Path $PSScriptRoot -Parent
$clone = Join-Path $env:USERPROFILE "jp3aviation-github-push"

if (-not (gh auth status 2>$null)) {
  Write-Host "GitHub CLI not authenticated. Run: gh auth login"
  exit 1
}

if (Test-Path $clone) { Remove-Item -Recurse -Force $clone }
gh repo clone JP3MX/jp3aviation $clone
Set-Location $clone

Copy-Item -Force (Join-Path $src ".github\workflows\visual-regression.yml") ".github\workflows\visual-regression.yml"
New-Item -ItemType Directory -Force -Path ".visual-regression" | Out-Null
Copy-Item -Force (Join-Path $src ".visual-regression\build-email-payload.js") ".visual-regression\build-email-payload.js"

git add .github/workflows/visual-regression.yml .visual-regression/build-email-payload.js
git commit -m "fix: move visual-regression email HTML out of workflow YAML"
git push origin main
Write-Host "Pushed to https://github.com/JP3MX/jp3aviation"