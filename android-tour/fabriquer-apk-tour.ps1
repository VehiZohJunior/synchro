# SYNCHRO Tour : fabrique l'appli Android de la Tour de contrôle (APK signé) à partir de ce dossier.
# À lancer dans Windows PowerShell :  & "C:\Users\PC MARKET CI\Downloads\synchro\android-tour\fabriquer-apk-tour.ps1"
# Avant une nouvelle version : augmenter versionCode et versionName dans app\build.gradle.
# Appli séparée de l'Espace client (paquet ci.synchrocoaching.tour), signée avec la MÊME clé.
$ErrorActionPreference = "Stop"
$env:JAVA_HOME = "C:\outils-flutter\jdk17"
$env:ANDROID_HOME = "C:\outils-flutter\android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$outils = "$env:ANDROID_HOME\build-tools\36.1.0"
$secret = "C:\Users\PC MARKET CI\Desktop\DOSSIER CODAGE\SYNCHRO-SECRET"
$rangement = "C:\Users\PC MARKET CI\Desktop\DOSSIER CODAGE\SYNCHRO-APK"
$site = Join-Path $PSScriptRoot "..\public"
Set-Location $PSScriptRoot

$gradle = Get-Content "app\build.gradle" -Raw
$numero = [int]([regex]::Match($gradle, 'versionCode\s+(\d+)').Groups[1].Value)
$version = [regex]::Match($gradle, 'versionName\s+"([^"]+)"').Groups[1].Value
Write-Host "Fabrication de SYNCHRO Tour $version (numéro $numero)... (la première fois : plusieurs minutes)" -ForegroundColor Cyan

& .\gradlew.bat assembleRelease --no-daemon
if ($LASTEXITCODE -ne 0) { throw "La fabrication a échoué (voir les lignes ci-dessus)." }

$brut = "app\build\outputs\apk\release\app-release-unsigned.apk"
$aligne = Join-Path $env:TEMP "synchro-tour-aligne.apk"
& "$outils\zipalign.exe" -f -p 4 $brut $aligne
if ($LASTEXITCODE -ne 0) { throw "zipalign a échoué." }

New-Item -ItemType Directory -Force $rangement | Out-Null
$sortie = Join-Path $rangement "synchro-tour-$version.apk"
# Le mot de passe de la clé est lu dans SYNCHRO-SECRET et passé par une variable : il n'est jamais affiché.
$env:SYNCHRO_CLE = (Get-Content "$secret\android-cle.txt" | Select-Object -Last 1).Trim()
& "$outils\apksigner.bat" sign --ks "$secret\synchro-android.jks" --ks-key-alias synchro --ks-pass env:SYNCHRO_CLE --key-pass env:SYNCHRO_CLE --out $sortie $aligne
$code = $LASTEXITCODE
Remove-Item Env:\SYNCHRO_CLE
if ($code -ne 0) { throw "La signature a échoué." }
& "$outils\apksigner.bat" verify $sortie
if ($LASTEXITCODE -ne 0) { throw "La vérification de la signature a échoué." }

# Copie pour le site : le bouton « Installer l'appli » de la Tour apparaît quand android-tour-version.json existe.
Copy-Item $sortie (Join-Path $site "synchro-tour.apk") -Force
$infos = @{ version = $version; numero = $numero; fichier = "/synchro-tour.apk" } | ConvertTo-Json -Compress
[System.IO.File]::WriteAllText((Join-Path $site "android-tour-version.json"), $infos, (New-Object System.Text.UTF8Encoding $false))
Remove-Item $aligne -ErrorAction SilentlyContinue

$taille = [math]::Round((Get-Item $sortie).Length / 1MB, 1)
Write-Host ""
Write-Host "TERMINÉ : SYNCHRO Tour $version ($taille Mo)" -ForegroundColor Green
Write-Host "Rangé dans : $sortie"
Write-Host "Copié pour le site : public\synchro-tour.apk"
