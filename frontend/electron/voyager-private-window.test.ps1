# Run with Windows PowerShell 5.1. Both GUI instances are disposable fixtures.
$ErrorActionPreference = 'Stop'
$testRoot = Join-Path ([IO.Path]::GetTempPath()) ('echo-voyager-gui-' + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $testRoot
$fixture = Join-Path $testRoot 'happ.exe'
$helper = Join-Path $PSScriptRoot 'voyager-private-window.ps1'
$shell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$owned = New-Object 'System.Collections.Generic.List[System.Diagnostics.Process]'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class EchoGuiProbe {
    [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr window);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr window, int cmd);
    [DllImport("user32.dll", EntryPoint="GetWindowLongW")] public static extern int GetStyle(IntPtr h,int index);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int cmd);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
    [DllImport("user32.dll")] static extern int GetWindowRgn(IntPtr h,IntPtr region);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int left,int top,int right,int bottom);
    [DllImport("gdi32.dll")] static extern int GetRgnBox(IntPtr region,out Rect rect);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("user32.dll")] public static extern IntPtr GetWindowDpiAwarenessContext(IntPtr window);
    [DllImport("user32.dll")] public static extern bool AreDpiAwarenessContextsEqual(IntPtr a, IntPtr b);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref Point point);
    [StructLayout(LayoutKind.Sequential)] struct Point { public int X,Y; }
    public static bool FillsBounds(IntPtr host, IntPtr child, int x, int y, int w, int h) {
        IntPtr old = SetThreadDpiAwarenessContext(new IntPtr(-4));
        try {
            var p = new Point {X=x, Y=y}; Rect r;
            return ClientToScreen(host, ref p) && GetWindowRect(child, out r) && p.X==r.Left && p.Y==r.Top &&
                   r.Right-r.Left==w && r.Bottom-r.Top==h;
        } finally { SetThreadDpiAwarenessContext(old); }
    }
    public static bool VisibleRegionFills(IntPtr host,IntPtr child,int x,int y,int w,int h) {
        IntPtr old=SetThreadDpiAwarenessContext(new IntPtr(-4));
        IntPtr clip=CreateRectRgn(0,0,0,0);
        try {
            Rect r,region; var point=new Point{X=x,Y=y};
            if (!ClientToScreen(host,ref point) || !GetWindowRect(child,out r)) return false;
            if (GetWindowRgn(child,clip) != 0 && GetRgnBox(clip,out region) != 0)
                return r.Left+region.Left==point.X && r.Top+region.Top==point.Y && region.Right-region.Left==w && region.Bottom-region.Top==h;
            return FillsBounds(host,child,x,y,w,h);
        } finally { DeleteObject(clip); SetThreadDpiAwarenessContext(old); }
    }
    public static void MoveFixture(IntPtr h) { SetWindowPos(h,IntPtr.Zero,-22100,-22100,0,0,0x15); }
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
}
'@
function Assert($ok, [string]$why) { if (!$ok) { throw $why } }
function Start-Owned([string]$exe, [string]$arguments) {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $exe; $info.Arguments = $arguments
    $info.UseShellExecute = $false; $info.CreateNoWindow = $true; $info.WindowStyle = 'Hidden'
    $info.RedirectStandardOutput = $true; $info.RedirectStandardInput = $true
    $process = [System.Diagnostics.Process]::Start($info)
    $owned.Add($process)
    return $process
}
function Next-Line($process) {
    $task = $process.StandardOutput.ReadLineAsync()
    Assert ($task.Wait(32000)) ("GUI fixture or helper did not respond: " + $process.StartInfo.FileName)
    Assert ($null -ne $task.Result) 'GUI fixture or helper exited unexpectedly'
    return $task.Result
}
function Gui([int]$dpi, [string]$veto) {
    $proc = Start-Owned $fixture ("$dpi " + '"' + $veto + '"')
    return @{ process=$proc; hwnd=[IntPtr]([long](Next-Line $proc)) }
}
function Helper($parentGui,$childGui,[string]$image,[int]$owner) {
    $arg = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $helper + '" -PrivateExe "' + $image + '" -TargetPid ' + $childGui.process.Id + ' -HostHwnd ' + $parentGui.hwnd.ToInt64() + ' -HostPid ' + $owner
    return Start-Owned $shell $arg
}
function Send-Command($process, [string]$op, [int]$width=240, [int]$height=160, [string]$tab='') {
    $process.StandardInput.WriteLine((ConvertTo-Json -Compress @{op=$op;x=6;y=9;width=$width;height=$height;tab=$tab}))
    $process.StandardInput.Flush()
    return ((Next-Line $process) | ConvertFrom-Json)
}

try {
    Add-Type -OutputAssembly $fixture -OutputType ConsoleApplication -ReferencedAssemblies System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
class Fixture : Form {
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    protected override bool ShowWithoutActivation { get { return true; } }
    [STAThread] static void Main(string[] args) {
        SetThreadDpiAwarenessContext(new IntPtr(int.Parse(args[0])));
        using (var f = new Fixture()) {
            f.Text="Echo private GUI fixture"; f.StartPosition=FormStartPosition.Manual;
            f.Bounds=new Rectangle(-22000,-22000,400,320);
            f.Shown += delegate { Console.WriteLine(f.Handle.ToInt64()); Console.Out.Flush(); };
            f.FormClosing += delegate(object sender, FormClosingEventArgs e) { e.Cancel=File.Exists(args[1]); };
            Application.Run(f);
        }
    }
}
'@
    $clear = Join-Path $testRoot 'absent'
    $veto = Join-Path $testRoot 'veto'
    $parentGui = Gui -4 $clear
    $decoy = Gui -2 $clear
    foreach ($dpi in @(-4,-2)) {
        $child = Gui $dpi $veto
        $before = [EchoGuiProbe]::GetWindowDpiAwarenessContext($child.hwnd)
        $wrongImage = Helper $parentGui $child (Join-Path $testRoot 'other\happ.exe') $parentGui.process.Id
        Assert ((Send-Command $wrongImage mount).code -eq 'private_path_mismatch') 'Accepted an incorrect private executable path'
        $wrongImage.StandardInput.Close()
        $wrongOwner = Helper $parentGui $child $fixture $decoy.process.Id
        Assert ((Send-Command $wrongOwner mount).code -eq 'invalid_host') 'Accepted a foreign parent'
        $wrongOwner.StandardInput.Close()
        $hostProc = Helper $parentGui $child $fixture $parentGui.process.Id
        $reply = Send-Command $hostProc mount
        Assert $reply.ok ("Mount failed: " + $reply.code)
        $mode = if ($dpi -eq -4) { 'direct' } else { 'mixed_dpi' }
        Assert ($reply.mode -eq $mode) ("Unexpected DPI mode: " + $reply.mode)
        Assert ($reply.targetHwnd -eq $child.hwnd.ToInt64().ToString()) 'Attached a different GUI window'
        Assert ((Send-Command $hostProc status).view -eq 'unknown') 'An unrecognized native window was reported as a market screen'
        Assert ((Send-Command $hostProc navigateMarketTab -tab 'candles').code -eq 'market_tab_unavailable') 'Operated on a window without chart tabs'
        Assert ([EchoGuiProbe]::AreDpiAwarenessContextsEqual($before,[EchoGuiProbe]::GetWindowDpiAwarenessContext($child.hwnd))) 'Changed target DPI awareness'
        $container = [EchoGuiProbe]::GetParent($child.hwnd)
        if ($mode -eq 'mixed_dpi') { $container = [EchoGuiProbe]::GetParent($container) }
        Assert ([EchoGuiProbe]::GetParent($container) -eq $parentGui.hwnd) 'Target is outside the requested host'
        Assert ((Send-Command $hostProc resize 0 0).ok -and ![EchoGuiProbe]::IsWindowVisible($child.hwnd)) 'Hide failed'
        Assert ((Send-Command $hostProc resize 290 190).ok -and [EchoGuiProbe]::IsWindowVisible($child.hwnd)) 'Show failed'
        Assert ([EchoGuiProbe]::FillsBounds($parentGui.hwnd,$child.hwnd,6,9,290,190)) 'The target does not match the physical host rectangle'
        Assert ([EchoGuiProbe]::GetParent($decoy.hwnd) -eq [IntPtr]::Zero) 'Modified the unrelated same-image decoy'
        [IO.File]::WriteAllText($veto,'hold')
        Assert ((Send-Command $hostProc close).code -eq 'close_pending') 'Discarded an application close veto'
        Assert ([EchoGuiProbe]::GetParent($child.hwnd) -ne [IntPtr]::Zero) 'Detached a GUI with an unsaved close veto'
        Remove-Item -LiteralPath $veto
        if ($dpi -eq -4) {
            Assert ((Send-Command $hostProc close).ok) 'Graceful close failed'
        } else {
            $hostProc.StandardInput.Close()
        }
        Assert ($child.process.WaitForExit(4000)) 'Private GUI did not exit on close or EOF'
        Assert ($hostProc.WaitForExit(4000)) 'Helper did not exit'
        Assert (!$decoy.process.HasExited) 'Closed the unrelated same-image decoy'
    }
    $vetoed = Gui -2 $veto
    $lastHost = Helper $parentGui $vetoed $fixture $parentGui.process.Id
    Assert ((Send-Command $lastHost mount).ok) 'Could not mount EOF veto fixture'
    [IO.File]::WriteAllText($veto,'hold')
    $lastHost.StandardInput.Close()
    Assert ($lastHost.WaitForExit(4500)) 'Helper stayed alive after EOF and a close veto'
    Assert (!$vetoed.process.HasExited -and [EchoGuiProbe]::GetParent($vetoed.hwnd) -eq [IntPtr]::Zero -and [EchoGuiProbe]::IsWindowVisible($vetoed.hwnd)) 'EOF with unsaved data lost the private application window'
    Remove-Item -LiteralPath $veto
    $wpfDir = Join-Path $testRoot 'wpf'
    $null = New-Item -ItemType Directory -Path $wpfDir
    $wpf = Join-Path $wpfDir 'happ.exe'
    $framework = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'WPF'
    $refs = @('PresentationCore.dll','PresentationFramework.dll','WindowsBase.dll') | ForEach-Object { Join-Path $framework $_ }
    Add-Type -OutputAssembly $wpf -OutputType ConsoleApplication -ReferencedAssemblies ($refs + 'System.Xaml') -TypeDefinition @'
using System;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Controls;
public class DialogFixture {
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool EnableWindow(IntPtr h, bool enable);
    [STAThread] public static void Main(string[] args) {
        var app = new Application { ShutdownMode=ShutdownMode.OnMainWindowClose };
        var w = new Window { Title="\u767b\u5f55", Width=180, Height=120, Left=-22000, Top=-22000,
            WindowStyle=WindowStyle.None, ResizeMode=ResizeMode.NoResize, Topmost=true, ShowActivated=false,
            ShowInTaskbar=true, WindowStartupLocation=WindowStartupLocation.Manual, Background=Brushes.Teal };
        w.SourceInitialized += delegate { Console.WriteLine(new WindowInteropHelper(w).Handle.ToInt64()); Console.Out.Flush(); };
        if (args.Length > 0) System.Threading.ThreadPool.QueueUserWorkItem(delegate {
            if (args[0] == "hide") {
                if (Console.ReadLine() != "retire") return;
                app.Dispatcher.Invoke((Action)delegate { w.Hide(); Console.WriteLine("retired"); Console.Out.Flush(); });
            }
            if (Console.ReadLine() != "replace") return;
            var tabs = (TabControl)null;
            Window modal = null;
            app.Dispatcher.BeginInvoke((Action)delegate {
                var main = new Window { Title="\u540c\u82b1\u987a\u8fdc\u822a\u7248", Left=-22000, Top=-22000, Width=300, Height=200,
                    WindowStartupLocation=WindowStartupLocation.Manual, ShowActivated=false };
                tabs = new TabControl();
                tabs.Items.Add(new TabItem { Header="\u5206\u65f6" });
                tabs.Items.Add(new TabItem { Header="K\u7ebf" });
                main.Content = tabs;
                app.MainWindow=main; main.Show();
                new Window { Title="Fixture auxiliary window",Width=50,Height=50,Left=-22500,Top=-22500,
                    WindowStartupLocation=WindowStartupLocation.Manual,ShowActivated=false,ShowInTaskbar=false }.Show();
                modal = new Window { Owner=main, Title="Fixture onboarding", Width=110,Height=90,
                    Left=-23500,Top=-23500,WindowStartupLocation=WindowStartupLocation.Manual,ShowActivated=false,ShowInTaskbar=false };
                modal.Show(); EnableWindow(new WindowInteropHelper(main).Handle,false);
                if (args[0] == "destroy") w.Close(); else w.Hide();
                Console.WriteLine(new WindowInteropHelper(main).Handle.ToInt64()); Console.Out.Flush();
                Console.WriteLine(new WindowInteropHelper(modal).Handle.ToInt64()); Console.Out.Flush();
            });
            if (Console.ReadLine() != "dismiss") return;
            app.Dispatcher.BeginInvoke((Action)delegate {
                modal.Close(); EnableWindow(new WindowInteropHelper(app.MainWindow).Handle,true);
                Console.WriteLine("modal-dismissed"); Console.Out.Flush();
            });
            if (Console.ReadLine() != "duplicate") return;
            app.Dispatcher.BeginInvoke((Action)delegate {
                tabs.Items.Add(new TabItem { Header="K\u7ebf" });
                tabs.UpdateLayout();
                Console.WriteLine("duplicate-ready"); Console.Out.Flush();
            });
        });
        app.Run(w);
    }
}
'@
    foreach ($transition in @('destroy','hide')) {
        $popupProcess = Start-Owned $wpf $transition
        $popup = @{process=$popupProcess; hwnd=[IntPtr]([long](Next-Line $popupProcess))}
        $popupHost = Helper $parentGui $popup $wpf $parentGui.process.Id
        $popupReply = Send-Command $popupHost mount 300 200
        Assert ($popupReply.ok -and $popupReply.mode -eq 'owned_dialog') ("Did not preserve top-level WPF composition: " + ($popupReply | ConvertTo-Json -Compress))
        Assert ((Send-Command $popupHost status).view -eq 'login') 'The mounted vendor-style login was not recognized'
        Assert ((Send-Command $popupHost navigateMarketTab -tab 'candles').code -eq 'login_required') 'Navigation was allowed on the login dialog'
        Assert ([EchoGuiProbe]::GetWindow($popup.hwnd,4) -eq $parentGui.hwnd) 'WPF login owner is not the Echo host'
        Assert (([EchoGuiProbe]::GetStyle($popup.hwnd,-16) -band 0x40000000) -eq 0) 'WPF login became a child window'
        Assert (([EchoGuiProbe]::GetStyle($popup.hwnd,-20) -band 0x40008) -eq 0) 'WPF login is globally topmost or has an independent taskbar button'
        Assert ([EchoGuiProbe]::FillsBounds($parentGui.hwnd,$popup.hwnd,66,49,180,120)) 'WPF login was stretched or misplaced'
        Assert ((Send-Command $popupHost resize 64 32).ok -and [EchoGuiProbe]::IsWindowVisible($popup.hwnd)) 'The undersized viewport was blank'
        Assert ([EchoGuiProbe]::VisibleRegionFills($parentGui.hwnd,$popup.hwnd,6,9,64,32)) 'Login leaked beyond the undersized viewport'
        Assert ((Send-Command $popupHost resize 300 200).ok -and [EchoGuiProbe]::VisibleRegionFills($parentGui.hwnd,$popup.hwnd,66,49,180,120)) 'The login remained clipped after restoring the viewport'
        Assert ((Send-Command $popupHost resize 0 0).ok -and ![EchoGuiProbe]::IsWindowVisible($popup.hwnd)) 'Login was visible after hiding workbench'
        if ($transition -eq 'hide') {
            Assert ((Send-Command $popupHost resize 300 200).ok) 'Failed to return to the workspace'
            $popupProcess.StandardInput.WriteLine('retire'); $popupProcess.StandardInput.Flush()
            Assert ((Next-Line $popupProcess) -eq 'retired') 'The fixture did not retire the login surface'
            Assert ((Send-Command $popupHost close).code -eq 'close_pending') 'A retiring sign-in window received WM_CLOSE before its successor appeared'
        }
        $popupProcess.StandardInput.WriteLine('replace')
        $popupProcess.StandardInput.Flush()
        $mainHwnd = [IntPtr]([long](Next-Line $popupProcess))
        $modalHwnd = [IntPtr]([long](Next-Line $popupProcess))
        $deadline=[DateTime]::UtcNow.AddSeconds(2)
        while ([EchoGuiProbe]::GetWindow($mainHwnd,4) -ne $parentGui.hwnd -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 25 }
        Assert ([EchoGuiProbe]::GetWindow($mainHwnd,4) -eq $parentGui.hwnd -and ([EchoGuiProbe]::GetStyle($mainHwnd,-16) -band 0x40000000) -eq 0) 'Market window did not retain its top-level DWM surface'
        if ($transition -eq 'destroy') {
            $deadline=[DateTime]::UtcNow.AddSeconds(2)
            while (([EchoGuiProbe]::IsWindowVisible($mainHwnd) -or [EchoGuiProbe]::IsWindowVisible($modalHwnd)) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 25 }
            Assert (![EchoGuiProbe]::IsWindowVisible($mainHwnd) -and ![EchoGuiProbe]::IsWindowVisible($modalHwnd)) 'A zero-size handoff displayed a separate market window or modal'
            Assert ((Send-Command $popupHost resize 300 200).ok) 'Restoring a hidden handoff failed'
        }
        Assert ([EchoGuiProbe]::GetWindow($modalHwnd,4) -eq $mainHwnd -and [EchoGuiProbe]::IsWindowVisible($modalHwnd)) 'Handoff disturbed the vendor modal'
        Assert ((Send-Command $popupHost close).code -eq 'close_pending') 'Sent close to a disabled market window or dismissed its modal'
        $popupProcess.StandardInput.WriteLine('dismiss'); $popupProcess.StandardInput.Flush()
        Assert ((Next-Line $popupProcess) -eq 'modal-dismissed') 'The fixture modal was prematurely closed'
        Assert (([EchoGuiProbe]::GetStyle($mainHwnd,-20) -band 0x40008) -eq 0) 'Market window is globally topmost or has a taskbar button'
        Assert ([EchoGuiProbe]::IsWindowVisible($mainHwnd) -and [EchoGuiProbe]::FillsBounds($parentGui.hwnd,$mainHwnd,6,9,300,200)) 'Unfocused workspace is blank or incorrectly sized'
        Assert ((Send-Command $popupHost resize 255 175).ok -and [EchoGuiProbe]::VisibleRegionFills($parentGui.hwnd,$mainHwnd,6,9,255,175)) 'The main surface did not resize with Echo'
        [EchoGuiProbe]::MoveFixture($parentGui.hwnd)
        $deadline=[DateTime]::UtcNow.AddSeconds(2)
        while (![EchoGuiProbe]::FillsBounds($parentGui.hwnd,$mainHwnd,6,9,255,175) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 40 }
        Assert ([EchoGuiProbe]::FillsBounds($parentGui.hwnd,$mainHwnd,6,9,255,175)) 'The native market window did not follow its owner'
        $null=[EchoGuiProbe]::ShowWindow($parentGui.hwnd,7)
        $deadline=[DateTime]::UtcNow.AddSeconds(2)
        while ([EchoGuiProbe]::IsWindowVisible($mainHwnd) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 40 }
        Assert (![EchoGuiProbe]::IsWindowVisible($mainHwnd)) 'Minimizing the owner left the market surface visible'
        $null=[EchoGuiProbe]::ShowWindow($parentGui.hwnd,4)
        $deadline=[DateTime]::UtcNow.AddSeconds(2)
        while (![EchoGuiProbe]::IsWindowVisible($mainHwnd) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 40 }
        Assert ([EchoGuiProbe]::IsWindowVisible($mainHwnd)) 'Restoring the workspace left a blank market surface'
        Assert ((Send-Command $popupHost status).view -eq 'main') 'A mounted product-titled market should be recognized before any chart interaction.'
        foreach ($tab in @('candles','intraday')) {
            $selected = Send-Command $popupHost navigateMarketTab -tab $tab
            Assert ($selected.ok -and $selected.view -eq 'main' -and $selected.tab -eq $tab) ("Market tab selection was not verified: " + ($selected | ConvertTo-Json -Compress))
        }
        Assert ((Send-Command $popupHost status).view -eq 'main') 'The verified chart view was not reported'
        $popupProcess.StandardInput.WriteLine('duplicate')
        $popupProcess.StandardInput.Flush()
        Assert ((Next-Line $popupProcess) -eq 'duplicate-ready') 'Could not prepare ambiguous chart tabs'
        Assert ((Send-Command $popupHost navigateMarketTab -tab 'candles').code -eq 'market_tab_ambiguous') 'Duplicate chart tabs were selected'
        Assert ((Send-Command $popupHost navigateMarketTab -tab 'other').code -eq 'invalid_market_tab') 'Accepted an arbitrary tab name'
        Assert ((Send-Command $popupHost close).ok -and $popupProcess.WaitForExit(4000)) 'Could not close the WPF main window'
    }
    . (Join-Path $PSScriptRoot 'voyager-official-fixture.test.ps1')
    Write-Output 'WPF surfaces passed: original composition, viewport clipping, login transition, inactive painting, move and minimize/restore.'
    Write-Output 'Direct and mixed-DPI GUI tests passed, including identity, visibility, close veto and EOF.'
} finally {
    # All recorded PIDs originate from Start-Owned in this isolated fixture.
    foreach ($proc in $owned) {
        try {
            if (!$proc.HasExited) {
                try { $proc.StandardInput.Close() } catch {}
                $null = $proc.CloseMainWindow()
                if (!$proc.WaitForExit(1500)) { $proc.Kill(); $null=$proc.WaitForExit(2000) }
            }
        } finally { $proc.Dispose() }
    }
    $resolved = (Resolve-Path -LiteralPath $testRoot).Path
    $tempDirectory = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
    if ([IO.Path]::GetDirectoryName($resolved) -eq $tempDirectory -and [IO.Path]::GetFileName($resolved) -match '^echo-voyager-gui-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
