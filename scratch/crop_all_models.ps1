Add-Type -AssemblyName System.Drawing

$srcPath = (Resolve-Path "scratch\all_bike_models.jpg").Path
$bmp = [System.Drawing.Bitmap]::FromFile($srcPath)

$outDir = (Resolve-Path ".").Path + "\public\models"
if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

$brands = @(
    # Row 1
    @{
        brand = "royal-enfield"
        x = 4; y = 4; w = 332; h = 146; hdr = 23
        r1 = @('classic-350', 'hunter-350', 'himalayan-450', 'meteor-350', 'interceptor-650')
        r2 = @('continental-gt-650', 'bullet-350', 'super-meteor-650', 'guerrilla-450', 'shotgun-650')
    },
    @{
        brand = "ktm"
        x = 342; y = 4; w = 338; h = 146; hdr = 23
        r1 = @('duke-390', 'duke-250', 'duke-200', 'duke-125', 'rc-390')
        r2 = @('rc-200', 'adventure-390', 'adventure-250', '890-duke', '1390-super-duke')
    },
    @{
        brand = "yamaha"
        x = 686; y = 4; w = 334; h = 146; hdr = 23
        r1 = @('r15-v4', 'mt-15-v2', 'fz-s-fi', 'fz-x', 'aerox-155')
        r2 = @('rayzr-125', 'r3', 'mt-03', 'tenere-700', 'r1')
    },

    # Row 2
    @{
        brand = "kawasaki"
        x = 4; y = 158; w = 250; h = 146; hdr = 22
        r1 = @('ninja-300', 'ninja-500', 'ninja-650', 'ninja-zx-10r', 'zx-6r')
        r2 = @('z900', 'z650rs', 'versys-650', 'vulcan-s', 'zh2')
    },
    @{
        brand = "bmw-motorrad"
        x = 258; y = 158; w = 250; h = 146; hdr = 22
        r1 = @('g310r', 'g310gs', 's1000rr', 's1000r', 'm1000rr')
        r2 = @('f900gs', 'f900xr', 'r1250gs', 'r1300gs')
    },
    @{
        brand = "triumph"
        x = 512; y = 158; w = 244; h = 146; hdr = 22
        r1 = @('speed-400', 'scrambler-400x', 'trident-660', 'street-triple-765')
        r2 = @('tiger-900', 'tiger-1200', 'rocket-3')
    },
    @{
        brand = "ducati"
        x = 760; y = 158; w = 260; h = 146; hdr = 22
        r1 = @('panigale-v4', 'monster-sp', 'streetfighter-v4', 'multistrada-v4-s')
        r2 = @('scrambler-icon', 'desertx', 'diavel-v4', 'hypermotard-698')
    },

    # Row 3
    @{
        brand = "harley-davidson"
        x = 4; y = 310; w = 250; h = 146; hdr = 22
        r1 = @('x440', 'nightster', 'sportster-s', 'fat-bob-114')
        r2 = @('pan-america-1250', 'low-rider-st', 'breakout-117', 'street-glide')
    },
    @{
        brand = "aprilia"
        x = 258; y = 310; w = 240; h = 146; hdr = 22
        r1 = @('rs-457', 'tuono-457', 'rs-660', 'tuono-660')
        r2 = @('tuareg-660', 'rsv4-factory', 'sr-160', 'sxr-160')
    },
    @{
        brand = "honda"
        x = 502; y = 310; w = 254; h = 146; hdr = 22
        r1 = @('cb350', 'cb200x', 'hornet-20', 'shine', 'unicorn')
        r2 = @('sp-125', 'activa-6g', 'cbr650r', 'transalp-750', 'africa-twin')
    },
    @{
        brand = "bajaj"
        x = 760; y = 310; w = 260; h = 146; hdr = 22
        r1 = @('pulsar-ns200', 'pulsar-n250', 'pulsar-n160', 'pulsar-150', 'dominar-400')
        r2 = @('dominar-250', 'avenger-220', 'freedom-125', 'platina-110', 'chetak-ev')
    },

    # Row 4
    @{
        brand = "tvs"
        x = 4; y = 460; w = 250; h = 116; hdr = 20
        r1 = @('apache-160-4v', 'apache-200-4v', 'apache-rr-310', 'raider-125', 'ronin-225')
        r2 = @('ntorq-125', 'jupiter-125', 'sport', 'radeon', 'iqube')
    },
    @{
        brand = "hero"
        x = 258; y = 460; w = 240; h = 116; hdr = 20
        r1 = @('splendor-plus', 'super-splendor', 'hf-deluxe', 'passion-pro', 'glamour')
        r2 = @('xpulse-200-4v', 'xtreme-125r', 'xtreme-160r', 'karizma-xmr', 'mavrick-440')
    },
    @{
        brand = "suzuki"
        x = 502; y = 460; w = 272; h = 116; hdr = 20
        r1 = @('gixxer-sf-250', 'gixxer-150', 'v-strom-sx', 'hayabusa', 'gsx-8r')
        r2 = @('gsx-s1000gx', 'access-125', 'burgman-street', 'avenis-125')
    },
    @{
        brand = "jawa"
        x = 778; y = 460; w = 242; h = 116; hdr = 20
        r1 = @('jawa-42-fj', 'jawa-350', 'jawa-42-21')
        r2 = @('jawa-300-cl', 'perak', '42-bobber')
    },

    # Row 5
    @{
        brand = "yezdi"
        x = 4; y = 582; w = 250; h = 96; hdr = 18
        r1 = @('roadster-334', 'scrambler', 'adventure', 'roadking', 'roadster-dual')
        r2 = @()
    },
    @{
        brand = "benelli"
        x = 258; y = 582; w = 240; h = 96; hdr = 18
        r1 = @('trk-502x', 'trk-251', 'imperiale-400')
        r2 = @('leoncino-500', '502c', 'tnt-600i')
    },
    @{
        brand = "cfmoto"
        x = 502; y = 582; w = 254; h = 96; hdr = 18
        r1 = @('300nk', '650nk', '650mt', '650gt', '800mt-touring')
        r2 = @()
    },
    @{
        brand = "keeway"
        x = 760; y = 582; w = 260; h = 96; hdr = 18
        r1 = @('v302c', 'k-light-250v', 'sixties-300i', 'vieste-300', 'sr250')
        r2 = @()
    }
)

$count = 0

foreach ($b in $brands) {
    $contentY = $b.y + $b.hdr
    $contentH = $b.h - $b.hdr
    $hasR2 = ($b.r2.Count -gt 0)
    
    if ($hasR2) {
        $rowH = [int]($contentH / 2)
        
        # Row 1
        $cols1 = $b.r1.Count
        $colW1 = [int]($b.w / $cols1)
        for ($i = 0; $i -lt $cols1; $i++) {
            $modelId = $b.r1[$i]
            $cx = $b.x + ($i * $colW1)
            $cy = $contentY
            $cw = [Math]::Min($colW1, ($bmp.Width - $cx))
            $ch = [Math]::Min($rowH, ($bmp.Height - $cy))
            
            $rect = [System.Drawing.Rectangle]::new($cx, $cy, $cw, $ch)
            $crop = $bmp.Clone($rect, $bmp.PixelFormat)
            $dest = "$outDir\$modelId.jpg"
            $crop.Save($dest, [System.Drawing.Imaging.ImageFormat]::Jpeg)
            $crop.Dispose()
            $count++
        }

        # Row 2
        $cols2 = $b.r2.Count
        $colW2 = [int]($b.w / $cols2)
        for ($i = 0; $i -lt $cols2; $i++) {
            $modelId = $b.r2[$i]
            $cx = $b.x + ($i * $colW2)
            $cy = $contentY + $rowH
            $cw = [Math]::Min($colW2, ($bmp.Width - $cx))
            $ch = [Math]::Min($rowH, ($bmp.Height - $cy))
            
            $rect = [System.Drawing.Rectangle]::new($cx, $cy, $cw, $ch)
            $crop = $bmp.Clone($rect, $bmp.PixelFormat)
            $dest = "$outDir\$modelId.jpg"
            $crop.Save($dest, [System.Drawing.Imaging.ImageFormat]::Jpeg)
            $crop.Dispose()
            $count++
        }
    } else {
        # Single row (e.g. Yezdi, CFMoto, Keeway)
        $cols = $b.r1.Count
        $colW = [int]($b.w / $cols)
        for ($i = 0; $i -lt $cols; $i++) {
            $modelId = $b.r1[$i]
            $cx = $b.x + ($i * $colW)
            $cy = $contentY
            $cw = [Math]::Min($colW, ($bmp.Width - $cx))
            $ch = [Math]::Min($contentH, ($bmp.Height - $cy))
            
            $rect = [System.Drawing.Rectangle]::new($cx, $cy, $cw, $ch)
            $crop = $bmp.Clone($rect, $bmp.PixelFormat)
            $dest = "$outDir\$modelId.jpg"
            $crop.Save($dest, [System.Drawing.Imaging.ImageFormat]::Jpeg)
            $crop.Dispose()
            $count++
        }
    }
}

$bmp.Dispose()
Write-Output "Successfully cropped $count bike models into $outDir!"
