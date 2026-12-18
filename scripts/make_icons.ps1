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

function Brush([string]$hex) {
    return New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hex))
}

function Draw-Icon([int]$size, [string]$path, [string]$mode) {
    # mode: 'tile' (rounded transparent corners), 'maskable' (full bleed, safer zone), 'square' (full bleed square)
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $paper = Brush '#f2e7d3'
    $ink = Brush '#191512'
    $red = Brush '#d8392b'
    $gold = Brush '#f2a516'
    $cream = Brush '#fbf5e9'

    $s = $size / 512.0

    if ($mode -eq 'tile') {
        $g.Clear([System.Drawing.Color]::Transparent)
        $g.ScaleTransform([float]$s, [float]$s)
        $tile = New-RoundedRectPath 10 10 492 492 108
        $g.FillPath($paper, $tile)
        $pen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#191512'), 24)
        $g.DrawPath($pen, $tile)
        # content is drawn slightly smaller to sit inside the border
        $g.ScaleTransform([float]0.9, [float]0.9)
        $g.TranslateTransform([float]28.4, [float]28.4)
    } elseif ($mode -eq 'maskable') {
        $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#f2e7d3'))
        $g.FillRectangle($paper, 0, 0, $size, $size)
        $g.ScaleTransform([float]($s * 0.78), [float]($s * 0.78))
        $g.TranslateTransform([float]($size * 0.11 / 0.78), [float]($size * 0.11 / 0.78))
    } else {
        $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#f2e7d3'))
        $g.FillRectangle($paper, 0, 0, $size, $size)
        $g.ScaleTransform([float]($s * 0.86), [float]($s * 0.86))
        $g.TranslateTransform([float]($size * 0.07 / 0.86), [float]($size * 0.07 / 0.86))
    }

    # red ticket card
    $card = New-RoundedRectPath 108 172 296 236 34
    $cardPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#191512'), 20)
    $g.FillPath($red, $card)
    $g.DrawPath($cardPen, $card)

    # clapper top bar (tilted, ink with gold stripes)
    $barPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#191512'), 18)
    $barPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $barPoints = @(
        (New-Object System.Drawing.PointF(98, 162)),
        (New-Object System.Drawing.PointF(406, 116)),
        (New-Object System.Drawing.PointF(414, 170)),
        (New-Object System.Drawing.PointF(106, 216))
    )
    $barPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $barPath.AddPolygon($barPoints)
    $g.FillPath($ink, $barPath)
    $g.DrawPath($barPen, $barPath)
    $oldClip = $g.Clip
    $g.SetClip($barPath)
    foreach ($x0 in @(148, 206, 264, 322, 380)) {
        $w = 15
        $p1 = New-Object System.Drawing.PointF([float]$x0, [float](162 - 0.149 * ($x0 - 98) - 8))
        $p2 = New-Object System.Drawing.PointF([float]($x0 + $w), [float](162 - 0.149 * ($x0 + $w - 98) - 8))
        $p3 = New-Object System.Drawing.PointF([float]($x0 + $w + 22), [float](216 - 0.149 * ($x0 + $w + 22 - 98) + 8))
        $p4 = New-Object System.Drawing.PointF([float]($x0 + 22), [float](216 - 0.149 * ($x0 + 22 - 98) + 8))
        $stripe = @($p1, $p2, $p3, $p4)
        $g.FillPolygon($gold, $stripe)
    }
    $g.Clip = $oldClip

    # play triangle in cream
    $play = @(
        (New-Object System.Drawing.PointF(226, 252)),
        (New-Object System.Drawing.PointF(226, 334)),
        (New-Object System.Drawing.PointF(302, 293))
    )
    $g.FillPolygon($cream, $play)

    # film perforation dots along the bottom of the card
    foreach ($x in @(146, 182, 218)) {
        $g.FillEllipse($gold, [float]($x - 8), 368, 16, 16)
    }

    # gold stamp coin on the corner
    $coin = New-Object System.Drawing.RectangleF(366, 338, 86, 86)
    $coinPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml('#191512'), 16)
    $g.FillEllipse($gold, $coin)
    $g.DrawEllipse($coinPen, $coin)
    $g.FillEllipse($cream, [float]389, 361, 40, 40)
    $g.FillEllipse($red, [float]399, 371, 20, 20)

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
