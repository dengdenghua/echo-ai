# Run with Windows PowerShell 5.1. No system windows, mouse or user accounts are used.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'voyager-visual.ps1')
function Assert($condition,[string]$reason) { if (!$condition) { throw $reason } }
$bitmap = [Drawing.Bitmap]::new(420,230)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$font = [Drawing.Font]::new('Microsoft YaHei',14,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(22,25,33))
    $graphics.TextRenderingHint = 'ClearTypeGridFit'
    $graphics.DrawString('修复失败，请稍后重试！',$font,[Drawing.Brushes]::White,125,70)
    $graphics.DrawString('立即修复',$font,[Drawing.Brushes]::White,168,119)
    Assert (Test-VoyagerRepairPane $bitmap) 'Expected the verified failed-repair state.'
    $graphics.Clear([Drawing.Color]::FromArgb(22,25,33))
    $graphics.DrawString('立即修复',$font,[Drawing.Brushes]::White,168,119)
    Assert (!(Test-VoyagerRepairPane $bitmap)) 'A single repair button cannot identify the vendor dialog.'

    # Feed a recognized rail into the same selection/color checks; OCR confidence
    # and pixels are independent requirements for identifying the active dialog.
    $chat = [Drawing.Rectangle]::new(5,40,25,13)
    $project = [Drawing.Rectangle]::new(5,101,26,13)
    $script:fixtureLines = @(@{Text='对话'; Bounds=$chat},@{Text='项目'; Bounds=$project})
    function Get-VoyagerVisualLines { return $script:fixtureLines }
    $graphics.FillRectangle([Drawing.Brushes]::DeepSkyBlue,$chat)
    Assert ((Get-VoyagerChatControl $bitmap).Selected) 'The selected dialog label was not found.'
    $graphics.FillRectangle([Drawing.Brushes]::White,$chat)
    Assert (!(Get-VoyagerChatControl $bitmap).Selected) 'An unselected control could reopen the vendor dialog.'
    $script:fixtureLines += @{Text='对话'; Bounds=$chat}
    Assert ($null -eq (Get-VoyagerChatControl $bitmap)) 'Multiple matching labels are ambiguous.'
    $script:fixtureLines = @(@{Text='对话'; Bounds=$chat})
    Assert ($null -eq (Get-VoyagerChatControl $bitmap)) 'The neighboring project control is mandatory.'
    'Voyager visual sidebar tests passed.'
} finally {
    $font.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}
