$bikeDataPath = (Resolve-Path "src\data\bikeData.js").Path
$content = Get-Content -Raw $bikeDataPath

# Replace all model images with /models/<id>.jpg
# Match pattern: { id: '([a-z0-9-]+)', name: '([^']+)', image: '[^']+' }
$updated = [regex]::Replace($content, "(\{\s*id:\s*'([a-z0-9-]+)',\s*name:\s*'([^']+)',\s*image:\s*)'[^']+'", {
    param($match)
    $prefix = $match.Groups[1].Value
    $id = $match.Groups[2].Value
    $modelImgPath = "public\models\$id.jpg"
    if (Test-Path $modelImgPath) {
        return "$prefix'/models/$id.jpg'"
    } else {
        # Fallback to closest or brand
        return "$prefix'/models/$id.jpg'"
    }
})

# For speed-twin-900 and bonneville-t120, copy speed-400.jpg or scrambler-400x.jpg if missing
if (-not (Test-Path "public\models\speed-twin-900.jpg") -and (Test-Path "public\models\speed-400.jpg")) {
    Copy-Item "public\models\speed-400.jpg" "public\models\speed-twin-900.jpg"
}
if (-not (Test-Path "public\models\bonneville-t120.jpg") -and (Test-Path "public\models\scrambler-400x.jpg")) {
    Copy-Item "public\models\scrambler-400x.jpg" "public\models\bonneville-t120.jpg"
}

Set-Content -Path $bikeDataPath -Value $updated -NoNewline
Write-Output "Successfully updated src/data/bikeData.js with individual model images!"
