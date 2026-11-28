# Windows PowerShell 5.1. Pass a saved full-window reference to also test Chinese OCR.
param([string]$ReferenceImage)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'voyager-visual.ps1')
. (Join-Path $PSScriptRoot 'voyager-market-navigation.ps1')
$bar = [Drawing.Bitmap]::new(400,40)
try {
    $labels = @($script:VoyagerMarketLabels.Values)
    $positions = @(42,100,230)
    $lines = @(for ($i = 0; $i -lt $labels.Count; $i++) {
        $left = $positions[$i]
        $words = @(for ($j = 0; $j -lt $labels[$i].Length; $j++) {
            @{Text=$labels[$i][$j].ToString(); Bounds=[Drawing.Rectangle]::new($left+14*$j,10,14,14)}
        })
        @{ Words=$words }
    })
    if ((Get-VoyagerMarketBar $bar $lines).Selected) { throw 'Missing selection must remain unknown.' }
    foreach ($x in 100..127) { $bar.SetPixel($x,28,[Drawing.Color]::DeepSkyBlue) }
    if ((Get-VoyagerMarketBar $bar $lines).Selected -ne 'stock') { throw 'Incorrect selected title.' }
    $duplicated = @($lines) + @($lines)
    $rejected = $false
    try { $null = Get-VoyagerMarketBar $bar $duplicated } catch { $rejected = $_.Exception.Message -eq 'market_page_unavailable' }
    if (-not $rejected) { throw 'An ambiguous market header must not be accepted.' }
} finally { $bar.Dispose() }
if ($ReferenceImage) {
    $image = [Drawing.Bitmap]::new((Resolve-Path $ReferenceImage).Path)
    $bar = $image.Clone([Drawing.Rectangle]::new(290,89,400,40),$image.PixelFormat)
    try {
        $region = [Drawing.Rectangle]::new(0,0,$bar.Width,$bar.Height)
        $lines = @(Get-VoyagerVisualLines -Bitmap $bar -Region $region)
        $state = Get-VoyagerMarketBar $bar $lines
        if ($state.Selected -ne 'watchlist') { throw 'Reference selection mismatch.' }
        if ($state.Buttons.stock.Left -le $state.Buttons.watchlist.Right) { throw 'Reference title mismatch.' }
    } finally { $bar.Dispose(); $image.Dispose() }
}
Write-Output 'Voyager market navigation checks passed.'
