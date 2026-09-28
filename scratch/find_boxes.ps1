Add-Type -AssemblyName System.Drawing

$bmp = [System.Drawing.Bitmap]::FromFile((Resolve-Path "scratch\all_bike_models.jpg"))
$w = $bmp.Width
$h = $bmp.Height

Write-Output "Image size: $w x $h"

# Test sample points to find borders
# Create a debug image where we draw bounding boxes
$debugBmp = [System.Drawing.Bitmap]::new($bmp)
$g = [System.Drawing.Graphics]::FromImage($debugBmp)
$pen = [System.Drawing.Pen]::new([System.Drawing.Color]::Magenta, 2)

# Row 1: RE, KTM, Yamaha
# RE: 0..338, KTM: 340..682, Yamaha: 684..1024, Y: 0..154
$boxes = @(
    # Brand, X, Y, W, H, ColsRow1, ColsRow2, HasTwoRows
    @{ brand="royal-enfield"; x=3; y=3; w=332; h=150; r1=5; r2=5 },
    @{ brand="ktm";           x=340; y=3; w=340; h=150; r1=5; r2=5 },
    @{ brand="yamaha";        x=685; y=3; w=335; h=150; r1=5; r2=5 },

    # Row 2: Kawasaki, BMW, Triumph, Ducati
    @{ brand="kawasaki";      x=3; y=158; w=252; h=148; r1=5; r2=5 },
    @{ brand="bmw-motorrad";  x=258; y=158; w=252; h=148; r1=5; r2=4 },
    @{ brand="triumph";       x=513; y=158; w=243; h=148; r1=4; r2=3 },
    @{ brand="ducati";        x=759; y=158; w=261; h=148; r1=4; r2=4 },

    # Row 3: Harley, Aprilia, Honda, Bajaj
    @{ brand="harley-davidson"; x=3; y=310; w=252; h=146; r1=4; r2=4 },
    @{ brand="aprilia";         x=258; y=310; w=242; h=146; r1=4; r2=4 },
    @{ brand="honda";           x=503; y=310; w=253; h=146; r1=5; r2=5 },
    @{ brand="bajaj";           x=759; y=310; w=261; h=146; r1=5; r2=5 },

    # Row 4: TVS, Hero, Suzuki, Jawa
    @{ brand="tvs";             x=3; y=460; w=252; h=118; r1=5; r2=5 },
    @{ brand="hero";            x=258; y=460; w=242; h=118; r1=5; r2=5 },
    @{ brand="suzuki";          x=503; y=460; w=273; h=118; r1=5; r2=4 },
    @{ brand="jawa";            x=779; y=460; w=241; h=118; r1=3; r2=3 },

    # Row 5: Yezdi, Benelli, CFMoto, Keeway
    @{ brand="yezdi";           x=3; y=582; w=252; h=96; r1=5; r2=0 },
    @{ brand="benelli";         x=258; y=582; w=242; h=96; r1=3; r2=3 },
    @{ brand="cfmoto";          x=503; y=582; w=253; h=96; r1=5; r2=0 },
    @{ brand="keeway";          x=759; y=582; w=261; h=96; r1=5; r2=0 }
)

foreach ($b in $boxes) {
    $rect = [System.Drawing.Rectangle]::new($b.x, $b.y, $b.w, $b.h)
    $g.DrawRectangle($pen, $rect)
    Write-Output "Box: $($b.brand) - ($($b.x), $($b.y), $($b.w), $($b.h))"
}

$g.Dispose()
$pen.Dispose()
$debugBmp.Save((Resolve-Path "scratch") + "\debug_grid.jpg")
$debugBmp.Dispose()
$bmp.Dispose()
Write-Output "Saved debug_grid.jpg"
