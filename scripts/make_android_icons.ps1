# Generates legacy launcher icons (mipmap-*dpi/ic_launcher.png) for the APK
# from the full-bleed maskable PWA icon, so launcher masks crop it cleanly.
param(
    [string]$Source = (Join-Path $PSScriptRoot '..\public\icons\icon-512-maskable.png'),
    [string]$ResDir = (Join-Path $PSScriptRoot '..\android\res')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$srcPath = [System.IO.Path]::GetFullPath($Source)
$src = [System.Drawing.Image]::FromFile($srcPath)
try {
    $sizes = [ordered]@{ 'mdpi' = 48; 'hdpi' = 72; 'xhdpi' = 96; 'xxhdpi' = 144; 'xxxhdpi' = 192 }
    foreach ($density in $sizes.Keys) {
        $size = $sizes[$density]
        $dir = Join-Path $ResDir "mipmap-$density"
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        try {
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
            $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#05060C'))
            $g.DrawImage($src, 0, 0, $size, $size)
        } finally {
            $g.Dispose()
        }
        $out = Join-Path $dir 'ic_launcher.png'
        $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    }
} finally {
    $src.Dispose()
}
Write-Output 'Android launcher icons generated.'
