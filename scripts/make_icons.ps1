param([string]$OutDir)

Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Draw-Icon([int]$size, [string]$path, [string]$mode) {
    # mode: 'tile' (rounded transparent corners), 'maskable' (full bleed, safer zone), 'square' (full bleed square)
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $size / 512.0

    # background
    $bgRect = New-Object System.Drawing.RectangleF(0, 0, 512, 512)
    $bg1 = [System.Drawing.ColorTranslator]::FromHtml('#1d2440')
    $bg2 = [System.Drawing.ColorTranslator]::FromHtml('#0a0c14')
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bgRect, $bg1, $bg2, 55)
    if ($mode -eq 'tile') {
        $g.ScaleTransform([float]$s, [float]$s)
        $tile = New-RoundedRectPath 8 8 496 496 112
        $g.FillPath($bgBrush, $tile)
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255), 4)
        $g.DrawPath($pen, $tile)
    } elseif ($mode -eq 'maskable') {
        $g.FillRectangle($bgBrush, 0, 0, $size, $size)
        $g.ScaleTransform([float]($s * 0.78), [float]($s * 0.78))
        $g.TranslateTransform([float]($size * 0.11 / 0.78), [float]($size * 0.11 / 0.78))
    } else {
        $g.FillRectangle($bgBrush, 0, 0, $size, $size)
        $g.ScaleTransform([float]($s * 0.86), [float]($s * 0.86))
        $g.TranslateTransform([float]($size * 0.07 / 0.86), [float]($size * 0.07 / 0.86))
    }

    # soft glow behind the clapperboard
    $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glowPath.AddEllipse(86, 110, 340, 300)
    $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
    $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(60, 246, 196, 83)
    $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 246, 196, 83))
    $g.FillPath($glowBrush, $glowPath)

    # board body
    $gold1 = [System.Drawing.ColorTranslator]::FromHtml('#fde08d')
    $gold2 = [System.Drawing.ColorTranslator]::FromHtml('#f0a93b')
    $boardRect = New-Object System.Drawing.RectangleF(138, 246, 236, 146)
    $boardBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($boardRect, $gold1, $gold2, 90)
    $board = New-RoundedRectPath 138 246 236 146 26
    $g.FillPath($boardBrush, $board)

    # clapper top bar (tilted)
    $barPoints = @(
        (New-Object System.Drawing.PointF(140, 196)),
        (New-Object System.Drawing.PointF(372, 164)),
        (New-Object System.Drawing.PointF(379, 206)),
        (New-Object System.Drawing.PointF(147, 238))
    )
    $barPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $barPath.AddPolygon($barPoints)
    $bar1 = [System.Drawing.ColorTranslator]::FromHtml('#fbe392')
    $bar2 = [System.Drawing.ColorTranslator]::FromHtml('#f6b93f')
    $barBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bgRect, $bar1, $bar2, 0)
    $g.FillPath($barBrush, $barPath)

    # dark stripes on the bar
    $oldClip = $g.Clip
    $g.SetClip($barPath)
    $stripePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(215, 27, 20, 6), 20)
    $stripePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Flat
    $stripePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Flat
    foreach ($x in @(160, 222, 284, 346, 408)) {
        $g.DrawLine($stripePen, [float]$x, 140, [float]($x + 38), 262)
    }
    $g.Clip = $oldClip

    # play triangle on the board (pointing right)
    $play = @(
        (New-Object System.Drawing.PointF(228, 286)),
        (New-Object System.Drawing.PointF(228, 350)),
        (New-Object System.Drawing.PointF(290, 318))
    )
    $playBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#1a1305'))
    $g.FillPolygon($playBrush, $play)

    # small film sprockets dots under the board
    $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 246, 196, 83))
    foreach ($x in @(176, 226, 276, 326)) {
        $g.FillEllipse($dotBrush, [float]($x - 5), 412, 10, 10)
    }

    $g.Dispose()
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Draw-Icon 512 (Join-Path $OutDir 'icon-512.png') 'tile'
Draw-Icon 192 (Join-Path $OutDir 'icon-192.png') 'tile'
Draw-Icon 512 (Join-Path $OutDir 'icon-512-maskable.png') 'maskable'
Draw-Icon 180 (Join-Path $OutDir 'apple-touch-icon.png') 'square'

# favicon.ico (png-in-ico, 256px)
$tmpPng = Join-Path $env:TEMP 'cinelevel-favicon-256.png'
Draw-Icon 256 $tmpPng 'tile'
$pngBytes = [System.IO.File]::ReadAllBytes($tmpPng)
$favPath = Join-Path $OutDir '..\favicon.ico'
$icoPath = [System.IO.Path]::GetFullPath($favPath)
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]1)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([uint16]1)
$bw.Write([uint16]32)
$bw.Write([uint32]$pngBytes.Length)
$bw.Write([uint32]22)
$bw.Write($pngBytes)
$bw.Close()
$fs.Close()
Remove-Item $tmpPng -Force

Get-ChildItem $OutDir | Select-Object Name, Length
Get-Item $icoPath | Select-Object Name, Length
