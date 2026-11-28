# Windows PowerShell 5.1. Resolve only the children of this launch, then pin the actual market process.
param(
    [Parameter(Mandatory)][int]$LauncherPid,
    [Parameter(Mandatory)][long]$StartedMs,
    [Parameter(Mandatory)][string]$Market,
    [Parameter(Mandatory)][string]$MarketSha,
    [string]$Lumi, [string]$LumiSha
)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Threading.Tasks;
public static class VoyagerMonitorInput {
    public static Task Watch() { return Task.Run((Action)(() => { Console.In.ReadLine(); })); }
}
'@
function Send-Event($data) {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject $data))
    [Console]::Out.Flush()
}
$marketProcess = $null
$lumiProcess = $null
try {
    $notBefore = [DateTimeOffset]::FromUnixTimeMilliseconds($StartedMs).UtcDateTime
    $session = [Diagnostics.Process]::GetCurrentProcess().SessionId
    $paths = @{$Market = $MarketSha}
    if ($Lumi) { $paths.Add($Lumi, $LumiSha) }
    foreach ($entry in $paths.GetEnumerator()) {
        if ($entry.Value -notmatch '^[a-fA-F0-9]{64}$' -or
            (Get-FileHash -Algorithm SHA256 -LiteralPath $entry.Key).Hash -ine $entry.Value) { throw 'private_file_changed' }
    }
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $marketFoundMs = 0
    $inputClosed = [VoyagerMonitorInput]::Watch()
    while ($timer.ElapsedMilliseconds -lt 18000 -and -not $inputClosed.IsCompleted) {
        $children = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$LauncherPid AND (Name='happExe.exe' OR Name='Lumi.exe')")
        foreach ($candidate in $children) {
            $path = $candidate.ExecutablePath
            if (-not $path -or -not $paths.ContainsKey($path)) { continue }
            if (($path -ieq $Market -and $marketProcess) -or ($path -ieq $Lumi -and $lumiProcess)) { continue }
            try { $process = [Diagnostics.Process]::GetProcessById($candidate.ProcessId) }
            catch [ArgumentException] { continue }
            try {
                $null = $process.Handle
                if ($process.HasExited -or $process.SessionId -ne $session -or $process.MainModule.FileName -ine $path -or
                    $process.StartTime.ToUniversalTime() -lt $notBefore -or
                    [Math]::Abs(($candidate.CreationDate.ToUniversalTime() - $process.StartTime.ToUniversalTime()).TotalMilliseconds) -gt 2) { continue }
                if ($path -ieq $Market) { $marketProcess = $process; $marketFoundMs = $timer.ElapsedMilliseconds }
                else { $lumiProcess = $process }
            } finally { if ($process -ne $marketProcess -and $process -ne $lumiProcess) { $process.Dispose() } }
        }
        if ($marketProcess -and ($lumiProcess -or -not $Lumi -or $timer.ElapsedMilliseconds - $marketFoundMs -ge 3500)) { break }
        Start-Sleep -Milliseconds 150
    }
    if (-not $marketProcess -or $marketProcess.HasExited -or $inputClosed.IsCompleted) { throw 'market_process_unavailable' }
    $ready = @{event='ready'; pid=$marketProcess.Id; created=$marketProcess.StartTime.ToUniversalTime().ToFileTimeUtc().ToString()}
    if ($lumiProcess -and -not $lumiProcess.HasExited) {
        $ready.lumiPid = $lumiProcess.Id
        $ready.lumiCreated = $lumiProcess.StartTime.ToUniversalTime().ToFileTimeUtc().ToString()
    }
    Send-Event $ready
    while (-not $inputClosed.IsCompleted) {
        if ($marketProcess.WaitForExit(500)) { Send-Event @{event='exit'; code=$marketProcess.ExitCode}; break }
    }
} catch { Send-Event @{event='failed'}; exit 1 }
finally {
    if ($marketProcess) { $marketProcess.Dispose() }
    if ($lumiProcess) { $lumiProcess.Dispose() }
}
