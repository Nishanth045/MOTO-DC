Add-Type -AssemblyName System.Drawing

$srcPath = (Resolve-Path "scratch\all_bike_models.jpg").Path
$bmp = [System.Drawing.Bitmap]::FromFile($srcPath)

$outDir = (Resolve-Path ".").Path + "\public\models"
if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

# Royal Enfield box: x=3, y=3, w=332, h=150
# Header height: 23px -> content y: 26 to 150 (height: 124px)
# 2 rows -> each row height ~62px
# 5 columns -> each col width ~66px

$reModelsRow1 = @('classic-350', 'hunter-350', 'himalayan-450', 'meteor-350', 'interceptor-650')
$reModelsRow2 = @('continental-gt-650', 'bullet-350', 'super-meteor-650', 'guerrilla-450', 'shotgun-650')

for ($i = 0; $i -lt 5; $i++) {
    $x = 4 + [int]($i * 66)
    $y = 26
    $w = 65
    $h = 60
    
    $rect = [System.Drawing.Rectangle]::new($x, $y, $w, $h)
    $crop = $bmp.Clone($rect, $bmp.PixelFormat)
    $dest = "$outDir\$($reModelsRow1[$i]).jpg"
    $crop.Save($dest, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $crop.Dispose()
    Write-Output "Cropped $($reModelsRow1[$i]) -> $dest"
}

for ($i = 0; $i -lt 5; $i++) {
    $x = 4 + [int]($i * 66)
    $y = 87
    $w = 65
    $h = 62
    
    $rect = [System.Drawing.Rectangle]::new($x, $y, $w, $h)
    $crop = $bmp.Clone($rect, $bmp.PixelFormat)
    $dest = "$outDir\$($reModelsRow2[$i]).jpg"
    $crop.Save($dest, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $crop.Dispose()
    Write-Output "Cropped $($reModelsRow2[$i]) -> $dest"
}

$bmp.Dispose()
Write-Output "Royal Enfield test crop complete!"
