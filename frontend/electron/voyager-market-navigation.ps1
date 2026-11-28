# Operate only the original, visible market navigation bar.
# Use code points so Windows PowerShell 5.1 can also load this file as ANSI.
$script:VoyagerMarketLabels = [ordered]@{
    watchlist = -join [char[]](0x81EA, 0x9009)
    stock = -join [char[]](0x4E2A, 0x80A1)
    hkEquities = -join [char[]](0x6E2F, 0x80A1)
}

function Find-VoyagerMarketLabel($lines, [string]$label) {
    $matches = @(
        foreach ($line in $lines) {
            $words = @($line.Words | Sort-Object { $_.Bounds.Left })
            for ($i = 0; $i -lt $words.Count; $i++) {
                $joined = ''
                $box = $words[$i].Bounds
                for ($j = $i; $j -lt $words.Count; $j++) {
                    $word = $words[$j]
                    if ($j -gt $i -and $word.Bounds.Left - $box.Right -gt $box.Height) { break }
                    $joined += ($word.Text -replace '\s','')
                    if (-not $label.StartsWith($joined, [StringComparison]::Ordinal)) { break }
                    $box = [Drawing.Rectangle]::Union($box, $word.Bounds)
                    if ($joined -ceq $label) { $box; break }
                }
            }
        }
    )
    if ($matches.Count -gt 1) { throw 'market_page_unavailable' }
    if ($matches.Count) { return $matches[0] }
}

function Test-VoyagerMarketUnderline([Drawing.Bitmap]$bitmap, [Drawing.Rectangle]$box) {
    # Locate the continuous blue selection line immediately below the text.
    $margin = [int][Math]::Floor($box.Width * 0.15)
    $left = [Math]::Max(0, $box.Left + $margin)
    $right = [Math]::Min($bitmap.Width, $box.Right - $margin)
    $lastRow = [Math]::Min($bitmap.Height, $box.Bottom + [Math]::Ceiling($box.Height * 0.85))
    for ($y = $box.Bottom - 1; $y -lt $lastRow; $y++) {
        $run = 0
        for ($x = $left; $x -lt $right; $x++) {
            $c = $bitmap.GetPixel($x, $y)
            if ($c.B -ge 145 -and $c.G -ge 85 -and $c.G - $c.R -ge 38 -and $c.B - $c.G -ge 24) {
                $run++
                if ($run -ge [Math]::Max(5, ($right - $left) * 0.82)) { return $true }
            } else { $run = 0 }
        }
    }
    return $false
}

function Get-VoyagerMarketBar([Drawing.Bitmap]$bitmap, $lines) {
    $buttons = @{}
    $selected = $null
    $previous = $null
    $contrastLines = $null
    foreach ($entry in $script:VoyagerMarketLabels.GetEnumerator()) {
        $box = Find-VoyagerMarketLabel $lines $entry.Value
        if ($null -eq $box) {
            if ($null -eq $contrastLines) {
                # Selected and inactive titles have different contrast. Reuse the same captured frame.
                $area = [Drawing.Rectangle]::new(0, 0, $bitmap.Width, $bitmap.Height)
                $contrastLines = @(Get-VoyagerVisualLines -Bitmap $bitmap -Region $area -DarkRail)
            }
            $box = Find-VoyagerMarketLabel $contrastLines $entry.Value
            if ($null -eq $box) { throw 'market_page_unavailable' }
        }
        if ($null -ne $previous -and ($box.Left -le $previous.Right -or
            [Math]::Abs($box.Top - $previous.Top) -gt $box.Height / 2 -or
            $box.Left - $previous.Right -gt $box.Height * 10)) { throw 'market_page_unavailable' }
        $buttons[$entry.Key] = $box
        if (Test-VoyagerMarketUnderline $bitmap $box) {
            if ($selected) { throw 'market_page_unconfirmed' }
            $selected = $entry.Key
        }
        $previous = $box
    }
    return @{ Buttons=$buttons; Selected=$selected }
}

function Read-VoyagerMarketBar([IntPtr]$window) {
    $bounds = [VoyagerVisual]::ClientBounds($window)
    $scale = [VoyagerVisual]::Dpi($window) / 96.0
    $left = [int][Math]::Ceiling(12 * $scale)
    $top = [int][Math]::Ceiling(3 * $scale)
    $width = [int][Math]::Min($bounds.Width - $left, [Math]::Ceiling(400 * $scale))
    $height = [int][Math]::Min($bounds.Height - $top, [Math]::Ceiling(40 * $scale))
    if ($width -le 0 -or $height -le 0) { throw 'market_page_unavailable' }
    $strip = [Drawing.Rectangle]::new($left, $top, $width, $height)
    $bitmap = [VoyagerVisual]::Capture($window, $strip, $true)
    if (-not $bitmap) { throw 'market_window_inactive' }
    try {
        $lines = @(Get-VoyagerVisualLines -Bitmap $bitmap -Region ([Drawing.Rectangle]::new(0, 0, $width, $height)))
        $bar = Get-VoyagerMarketBar $bitmap $lines
        $bar.Origin = $strip.Location
        return $bar
    } finally { $bitmap.Dispose() }
}

function Open-VoyagerMarketPage($controller, [string]$page) {
    if (-not $script:VoyagerMarketLabels.Contains($page)) { throw 'invalid_market_page' }
    $window = [IntPtr]::new([long]$controller.VisualMarketHwnd())
    $before = Read-VoyagerMarketBar $window
    if ([long]$controller.VisualMarketHwnd() -ne $window.ToInt64()) { throw 'window_changed' }
    if ($before.Selected -ceq $page) { return $false }
    $box = $before.Buttons[$page]
    $point = [Drawing.Point]::new($before.Origin.X + $box.Left + [int]($box.Width / 2),
        $before.Origin.Y + $box.Top + [int]($box.Height / 2))
    $sent = [VoyagerVisual]::Click($window, $point, 45, $true)
    for ($i = 0; $i -lt 3; $i++) {
        Start-Sleep -Milliseconds 220
        if ([long]$controller.VisualMarketHwnd() -ne $window.ToInt64()) { throw 'window_changed' }
        try { $after = Read-VoyagerMarketBar $window }
        catch {
            if ($_.Exception.Message -notin @('market_page_unavailable','market_window_inactive')) { throw }
            continue
        }
        if ([long]$controller.VisualMarketHwnd() -ne $window.ToInt64()) { throw 'window_changed' }
        if ($after.Selected -ceq $page) { return $true }
    }
    if (-not $sent) { throw 'market_window_inactive' }
    throw 'market_page_unconfirmed'
}
