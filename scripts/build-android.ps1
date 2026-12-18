# Builds release/CineLevel-Android.apk without Gradle:
#   web build -> assets/www -> aapt2 compile/link -> javac -> d8 -> jar -> zipalign -> apksigner
# Requirements: Node deps installed, Android SDK (build-tools + platform), JDK 17+.
# Optional env: ANDROID_HOME, JAVA_HOME, CINELEVEL_KEYSTORE_PASS.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# --- locate SDK / JDK -------------------------------------------------------
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path $sdk)) { throw "Android SDK not found at $sdk (set ANDROID_HOME)." }

$btRoot = Join-Path $sdk 'build-tools'
if (-not (Test-Path $btRoot)) { throw "build-tools not found under $sdk." }
$bt = Join-Path $btRoot '35.0.0'
if (-not (Test-Path $bt)) {
    $bt = (Get-ChildItem $btRoot -Directory | Sort-Object { [version]($_.Name -replace '[^0-9.].*$', '') } -Descending | Select-Object -First 1).FullName
}
$androidJar = Join-Path $sdk 'platforms\android-35\android.jar'
if (-not (Test-Path $androidJar)) { throw "android-35 platform not found under $sdk\platforms." }

$javaHome = $env:JAVA_HOME
if (-not $javaHome -or -not (Test-Path (Join-Path $javaHome 'bin\javac.exe'))) {
    $candidate = 'C:\Program Files\Android\Android Studio\jbr'
    if (Test-Path (Join-Path $candidate 'bin\javac.exe')) { $javaHome = $candidate }
}
if (-not $javaHome -or -not (Test-Path (Join-Path $javaHome 'bin\javac.exe'))) { throw 'JDK not found (set JAVA_HOME).' }
$env:JAVA_HOME = $javaHome
$env:Path = (Join-Path $javaHome 'bin') + ';' + $env:Path
$javac = Join-Path $javaHome 'bin\javac.exe'
$jar = Join-Path $javaHome 'bin\jar.exe'
$keytool = Join-Path $javaHome 'bin\keytool.exe'

$aapt2 = Join-Path $bt 'aapt2.exe'
$d8 = Join-Path $bt 'd8.bat'
$zipalign = Join-Path $bt 'zipalign.exe'
$apksigner = Join-Path $bt 'apksigner.bat'

# --- 1. web build -----------------------------------------------------------
& node scripts/build-target.mjs www ./
if ($LASTEXITCODE -ne 0) { throw 'web build failed' }

# --- 2. icons + assets ------------------------------------------------------
& powershell -NoProfile -ExecutionPolicy Bypass -File scripts/make_android_icons.ps1
if ($LASTEXITCODE -ne 0) { throw 'icon generation failed' }

$androidDir = Join-Path $root 'android'
$srcDir = Join-Path $androidDir 'src'
$resDir = Join-Path $androidDir 'res'
$manifest = Join-Path $androidDir 'AndroidManifest.xml'
$build = Join-Path $androidDir 'build'
$assets = Join-Path $androidDir 'assets'
$gen = Join-Path $androidDir 'gen'
foreach ($d in @($build, $assets, $gen)) {
    if (Test-Path $d) { Remove-Item $d -Recurse -Force }
}
New-Item -ItemType Directory -Force -Path $build, (Join-Path $assets 'www') | Out-Null
Copy-Item (Join-Path $root 'www\*') (Join-Path $assets 'www') -Recurse -Force

# --- 3. aapt2 compile + link (resources, manifest, assets/www) --------------
& $aapt2 compile --dir $resDir -o (Join-Path $build 'res.zip')
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

$unsigned = Join-Path $build 'unsigned.apk'
& $aapt2 link `
    -o $unsigned `
    -I $androidJar `
    --manifest $manifest `
    -R (Join-Path $build 'res.zip') `
    --java $gen `
    --min-sdk-version 24 `
    --target-sdk-version 34 `
    --version-code 3 `
    --version-name '3.0.0' `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

# aapt2 on Windows stores -A asset paths with backslashes, which AssetManager cannot
# open on-device. Inject assets + classes.dex ourselves with proper forward-slash
# ZIP entry names (assets/www/...).
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Add-ZipEntryFromFile([System.IO.Compression.ZipArchive]$zip, [string]$entryName, [string]$filePath) {
    $existing = $zip.GetEntry($entryName)
    if ($existing) { $existing.Delete() }
    $entry = $zip.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Optimal)
    $out = $entry.Open()
    try {
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $out.Write($bytes, 0, $bytes.Length)
    } finally {
        $out.Dispose()
    }
}

# --- 4. javac + d8 ----------------------------------------------------------
$classes = Join-Path $build 'classes'
$dexDir = Join-Path $build 'dex'
New-Item -ItemType Directory -Force -Path $classes, $dexDir | Out-Null
$sources = @(
    (Join-Path $gen 'ir\cinelevel\app\R.java'),
    (Join-Path $srcDir 'ir\cinelevel\app\MainActivity.java')
)
& $javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -classpath $androidJar -d $classes @sources
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

$classesJar = Join-Path $build 'classes.jar'
& $jar --create --file $classesJar -C $classes .
if ($LASTEXITCODE -ne 0) { throw 'jar failed' }

& $d8 --release --lib $androidJar --min-api 24 --output $dexDir $classesJar
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

$withDex = Join-Path $build 'with-dex.apk'
Copy-Item $unsigned $withDex -Force
$assetsRoot = [System.IO.Path]::GetFullPath($assets).TrimEnd('\')
$zip = [System.IO.Compression.ZipFile]::Open($withDex, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    foreach ($f in (Get-ChildItem -Path $assetsRoot -Recurse -File)) {
        $rel = $f.FullName.Substring($assetsRoot.Length + 1).Replace('\', '/')
        Add-ZipEntryFromFile $zip ("assets/" + $rel) $f.FullName
    }
    Add-ZipEntryFromFile $zip 'classes.dex' (Join-Path $dexDir 'classes.dex')
} finally {
    $zip.Dispose()
}

# --- 5. zipalign + sign -----------------------------------------------------
$aligned = Join-Path $build 'aligned.apk'
& $zipalign -f -p 4 $withDex $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

$keystore = Join-Path $androidDir 'cinelevel-release.keystore'
$storePass = $env:CINELEVEL_KEYSTORE_PASS
if (-not $storePass) { $storePass = 'CineLevel-Local-2026' }
if (-not (Test-Path $keystore)) {
    & $keytool -genkeypair -noprompt `
        -keystore $keystore -storetype PKCS12 -alias cinelevel `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass $storePass -keypass $storePass `
        -dname 'CN=CineLevel, OU=CineLevel, O=CineLevel, L=Tehran, C=IR'
    if ($LASTEXITCODE -ne 0) { throw 'keytool failed' }
}

$releaseDir = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
$outApk = Join-Path $releaseDir 'CineLevel-Android.apk'
if (Test-Path $outApk) { Remove-Item $outApk -Force }
& $apksigner sign --ks $keystore --ks-key-alias cinelevel --ks-pass "pass:$storePass" --key-pass "pass:$storePass" --out $outApk $aligned
if ($LASTEXITCODE -ne 0) { throw 'apksigner sign failed' }

& $apksigner verify --verbose --print-certs $outApk
if ($LASTEXITCODE -ne 0) { throw 'apksigner verify failed' }

# --- 6. summary -------------------------------------------------------------
$apk = Get-Item $outApk
Write-Output ''
Write-Output ("APK: {0} ({1:N0} bytes)" -f $apk.FullName, $apk.Length)
& $aapt2 dump badging $outApk | Select-String -Pattern "^package:|^sdkVersion:|^targetSdkVersion:|^application-label:|^launchable-activity:|uses-permission" | ForEach-Object { $_.Line }
