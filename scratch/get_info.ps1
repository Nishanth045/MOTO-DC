Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile((Resolve-Path "scratch\all_bike_models.jpg"))
Write-Output "Dimensions: $($img.Width) x $($img.Height)"
$img.Dispose()
