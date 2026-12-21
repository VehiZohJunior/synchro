# Sauvegarde complète de la base SYNCHRO en ligne (Cloudflare D1) vers le PC.
# Lancer depuis Windows PowerShell :  powershell -ExecutionPolicy Bypass -File outils\sauvegarde-base.ps1
$ErrorActionPreference = "Stop"
$dest = Join-Path $env:USERPROFILE "Desktop\DOSSIER CODAGE\SYNCHRO-SECRET\sauvegardes-base"
New-Item -ItemType Directory -Force $dest | Out-Null
$fichier = Join-Path $dest ("synchro-" + (Get-Date -Format "yyyy-MM-dd_HH-mm") + ".sql")
Set-Location (Split-Path $PSScriptRoot -Parent)
npx wrangler d1 export synchro --remote --output "$fichier"
if (-not (Test-Path $fichier)) { throw "La sauvegarde n'a pas été créée." }
# On garde les 30 sauvegardes les plus récentes.
Get-ChildItem $dest -Filter "synchro-*.sql" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 30 | Remove-Item
Write-Host "Sauvegarde OK : $fichier"
