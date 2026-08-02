# Sync this Desktop master to the single cloud copy (JP3MX/jp3aviation)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if (-not (gh auth status 2>$null)) {
  Write-Host "Run: gh auth login"
  exit 1
}

$clone = Join-Path $env:TEMP "jp3aviation-push-$(Get-Random)"
gh repo clone JP3MX/jp3aviation $clone
Set-Location $clone

# Mirror master source (exclude generated/local secrets)
$exclude = @("node_modules", "dist", ".git", ".env", "data.db", "archive")
Get-ChildItem $root -Force | Where-Object { $exclude -notcontains $_.Name } | ForEach-Object {
  Copy-Item -Recurse -Force $_.FullName (Join-Path $clone $_.Name)
}

git add -A
git status -sb
git commit -m "sync: Desktop SquawkKingIA_MASTER v1.0.5 jp3-palmas-only"
git push origin main
Write-Host "Cloud copy updated: https://github.com/JP3MX/jp3aviation"