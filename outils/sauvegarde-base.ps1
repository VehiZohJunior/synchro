# SYNCHRO - sauvegarde de la vraie base (Cloudflare D1) sur ce PC.
# Lancee chaque jour par le Planificateur de taches Windows (tache « SYNCHRO - sauvegarde base »).
# On peut aussi la lancer a la main :  powershell -ExecutionPolicy Bypass -File outils\sauvegarde-base.ps1
# Le fichier contient des donnees personnelles de clients : il va dans SYNCHRO-SECRET, jamais dans Git.
# On garde les 30 dernieres sauvegardes automatiques (environ un mois). Les sauvegardes faites
# avant une migration (synchro-avant-*.sql) ne sont jamais effacees.
# En plus, Cloudflare garde automatiquement 7 jours d'historique (Time Travel) : retour possible a n'importe quelle minute.

$ErrorActionPreference = 'Stop'
$projet = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$secret = Join-Path $env:USERPROFILE 'Desktop\DOSSIER CODAGE\SYNCHRO-SECRET'
$dossier = Join-Path $secret 'sauvegardes-base'
New-Item -ItemType Directory -Force $dossier | Out-Null
$journal = Join-Path $dossier 'journal-sauvegardes.txt'
$fichier = Join-Path $dossier ('synchro-' + (Get-Date -Format 'yyyy-MM-dd_HHmm') + '.sql')

Set-Location $projet
# Lancee par Windows sans fenetre, wrangler exige une cle d'acces Cloudflare (droit D1 Modifier, creee par le fondateur).
# Elle est gardee dans SYNCHRO-SECRET\cle-sauvegarde.txt (une seule ligne), jamais dans Git.
$cle = Join-Path $secret 'cle-sauvegarde.txt'
if (Test-Path $cle) {
  $env:CLOUDFLARE_API_TOKEN = (Get-Content $cle -TotalCount 1).Trim()
  $env:CLOUDFLARE_ACCOUNT_ID = '895957966679e7d7c0bbc49f2463877d'  # identifiant du compte (pas un secret)
}
$env:WRANGLER_HIDE_BANNER = 'true'
try {
  # wrangler ecrit des avertissements sur la sortie d'erreur : seul le code de retour compte.
  $ErrorActionPreference = 'Continue'
  # Le detail de la derniere execution est garde dans derniere-execution.txt (utile en cas d'echec).
  & npx wrangler d1 export synchro --remote --output "$fichier" *> (Join-Path $dossier 'derniere-execution.txt')
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($code -ne 0) { throw "wrangler a echoue (code $code)" }
  if (-not (Test-Path $fichier) -or (Get-Item $fichier).Length -lt 1000) { throw 'fichier de sauvegarde absent ou vide' }
  $ko = [Math]::Round((Get-Item $fichier).Length / 1KB)
  Add-Content -Encoding utf8 $journal ((Get-Date -Format 'yyyy-MM-dd HH:mm') + " OK  $ko Ko  " + (Split-Path -Leaf $fichier))
  Get-ChildItem $dossier -Filter 'synchro-20*.sql' | Sort-Object Name -Descending | Select-Object -Skip 30 | Remove-Item -Force
} catch {
  Add-Content -Encoding utf8 $journal ((Get-Date -Format 'yyyy-MM-dd HH:mm') + " ECHEC  " + $_.Exception.Message)
  exit 1
}
