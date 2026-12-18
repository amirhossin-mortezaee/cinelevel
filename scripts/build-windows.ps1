# Builds the Windows desktop package:
#   build-win/CineLevel.exe  (tiny launcher + static server, .NET Framework 4.x, no install needed)
#   build-win/www/           (offline PWA bundle)
#   release/CineLevel-Windows.zip
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

& node scripts/build-target.mjs www ./
if ($LASTEXITCODE -ne 0) { throw 'web build failed' }

$out = Join-Path $root 'build-win'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Path $out | Out-Null
Copy-Item (Join-Path $root 'www') (Join-Path $out 'www') -Recurse

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
$exe = Join-Path $out 'CineLevel.exe'
$icon = Join-Path $root 'public\favicon.ico'

& $csc /nologo /target:winexe /optimize+ /platform:anycpu /win32icon:$icon /out:$exe `
    /r:System.dll /r:System.Core.dll /r:System.Management.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll `
    (Join-Path $root 'launcher\CineLevel.cs')
if ($LASTEXITCODE -ne 0) { throw 'launcher compile failed' }

$release = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $release | Out-Null
$zip = Join-Path $release 'CineLevel-Windows.zip'
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $out '*') -DestinationPath $zip -CompressionLevel Optimal

Get-ChildItem $out | Select-Object Name, Length
Get-Item $zip | Select-Object FullName, Length
