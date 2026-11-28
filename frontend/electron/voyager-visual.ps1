# Windows PowerShell 5.1. OCR runs on-device, on caller-selected client areas.
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class VoyagerVisual {
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int L,T,R,B; }
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h,out Rect r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,System.Text.StringBuilder text,int capacity);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out Point p);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h,uint flag);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h,int cmd);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h,uint m,IntPtr w,IntPtr l,uint flags,uint timeout,out IntPtr result);
    public static uint Dpi(IntPtr h) { uint dpi=GetDpiForWindow(h); return dpi==0 ? 96 : dpi; }
    public static bool Active(IntPtr h) {
        IntPtr root=GetAncestor(h,2), foreground=GetForegroundWindow();
        return root!=IntPtr.Zero && foreground!=IntPtr.Zero &&
            (foreground==root || foreground==GetWindow(root,4)) && IsWindowVisible(h) && IsWindowEnabled(h);
    }
    public static bool BlueText(Bitmap bitmap,Rectangle rect) {
        rect=Rectangle.Intersect(rect,new Rectangle(Point.Empty,bitmap.Size));
        int blue=0;
        for (int y=rect.Top;y<rect.Bottom;y++) for (int x=rect.Left;x<rect.Right;x++) {
            Color c=bitmap.GetPixel(x,y);
            if (c.B>68 && c.B-c.R>28 && c.G-c.R>18) blue++;
        }
        return blue>=Math.Max(6,rect.Width*rect.Height/20);
    }
    public static Rectangle ClientBounds(IntPtr h) {
        IntPtr old=SetThreadDpiAwarenessContext(new IntPtr(-4));
        try { Rect r; return GetClientRect(h,out r) ? Rectangle.FromLTRB(r.L,r.T,r.R,r.B) : Rectangle.Empty; }
        finally { SetThreadDpiAwarenessContext(old); }
    }
    static string WindowClass(IntPtr h) {
        var text=new System.Text.StringBuilder(160);
        GetClassName(h,text,text.Capacity);
        return text.ToString();
    }
    static bool At(IntPtr h,Point p,bool market) {
        IntPtr hit=WindowFromPoint(p);
        if (hit==h) return true;
        if (!market || hit==IntPtr.Zero) return false;
        // The caller validated this WPF child and its signed Lumi shell via VisualMarketHwnd.
        // Lumi's own Chromium renderer can own the hit-test surface for the visible child.
        IntPtr shell=GetAncestor(h,2);
        IntPtr slot=GetParent(h);
        if (shell==h || shell==IntPtr.Zero || GetAncestor(hit,2)!=shell || WindowClass(slot)!="Static" ||
            !WindowClass(h).StartsWith("HwndWrapper[",StringComparison.Ordinal) ||
            WindowClass(shell)!="Chrome_WidgetWin_1" || WindowClass(hit)!="Chrome_RenderWidgetHostHWND") return false;
        uint shellPid,renderPid,slotPid;
        return GetWindowThreadProcessId(shell,out shellPid)!=0 &&
            GetWindowThreadProcessId(slot,out slotPid)!=0 && shellPid==slotPid &&
            GetWindowThreadProcessId(hit,out renderPid)!=0 && shellPid==renderPid;
    }
    public static Bitmap Capture(IntPtr h,Rectangle region) {
        return Capture(h,region,false);
    }
    public static Bitmap Capture(IntPtr h,Rectangle region,bool market) {
        IntPtr old=SetThreadDpiAwarenessContext(new IntPtr(-4));
        try {
            if (!IsWindowVisible(h) || !IsWindowEnabled(h) || region.Width<=0 || region.Height<=0 ||
                !ClientBounds(h).Contains(region)) return null;
            Point p=region.Location;
            if (!ClientToScreen(h,ref p)) return null;
            // Refuse overlaid windows, popups and clipped surfaces. Never use a desktop-wide capture.
            int[] xs={0,region.Width/2,region.Width-1}, ys={0,region.Height/2,region.Height-1};
            foreach(int x in xs) foreach(int y in ys)
                if (!At(h,new Point(p.X+x,p.Y+y),market)) return null;
            var bitmap=new Bitmap(region.Width,region.Height,PixelFormat.Format32bppArgb);
            try {
                using(var g=Graphics.FromImage(bitmap)) g.CopyFromScreen(p,Point.Empty,region.Size);
                return bitmap;
            } catch { bitmap.Dispose(); throw; }
        } finally { SetThreadDpiAwarenessContext(old); }
    }
    public static byte[] EnlargedPixels(Bitmap original,Rectangle crop,int scale,bool darkRail) {
        int width=crop.Width*scale,height=crop.Height*scale;
        using(var large=new Bitmap(width,height,PixelFormat.Format32bppArgb)) {
            using(var g=Graphics.FromImage(large)) {
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode=PixelOffsetMode.HighQuality;
                g.DrawImage(original,new Rectangle(0,0,width,height),crop,GraphicsUnit.Pixel);
            }
            var bits=large.LockBits(new Rectangle(0,0,width,height),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
            try {
                var bytes=new byte[width*height*4];
                Marshal.Copy(bits.Scan0,bytes,0,bytes.Length);
                if (darkRail) for (int i=0;i<bytes.Length;i+=4) {
                    // The selected rail label is blue on charcoal, too dark for normal OCR.
                    byte value=(byte)(Math.Max(bytes[i],Math.Max(bytes[i+1],bytes[i+2]))<84 ? 255 : 0);
                    bytes[i]=bytes[i+1]=bytes[i+2]=value; bytes[i+3]=255;
                }
                return bytes;
            } finally { large.UnlockBits(bits); }
        }
    }
    public static bool Click(IntPtr h,Point point) {
        return Click(h,point,0,false);
    }
    public static bool Click(IntPtr h,Point point,int dwellMs,bool market) {
        if (dwellMs<0 || dwellMs>100) return false;
        IntPtr old=SetThreadDpiAwarenessContext(new IntPtr(-4));
        try {
            Point screen=point;
            if (!Active(h) || GetAsyncKeyState(1)<0 || GetAsyncKeyState(2)<0 || GetAsyncKeyState(4)<0 ||
                !ClientBounds(h).Contains(point) ||
                !ClientToScreen(h,ref screen) || !At(h,screen,market)) return false;
            // WPF's hit testing also reads the physical pointer. All button messages
            // go directly to this HWND. A desktop-wide click could land in another app.
            Point before,current;
            if (!GetCursorPos(out before) || !SetCursorPos(screen.X,screen.Y)) return false;
            try {
                var param=new IntPtr((point.Y<<16)|(point.X & 0xffff));
                IntPtr result;
                if (!At(h,screen,market) || !GetCursorPos(out current) || current!=screen ||
                    SendMessageTimeout(h,0x200,IntPtr.Zero,param,2,350,out result)==IntPtr.Zero) return false;
                // WPF delivers routed pointer events on its dispatcher between Windows messages.
                if (dwellMs>0) System.Threading.Thread.Sleep(dwellMs);
                if (!At(h,screen,market) || !GetCursorPos(out current) || current!=screen ||
                    SendMessageTimeout(h,0x201,new IntPtr(1),param,2,350,out result)==IntPtr.Zero) return false;
                if (dwellMs>0) System.Threading.Thread.Sleep(dwellMs);
                bool released=SendMessageTimeout(h,0x202,IntPtr.Zero,param,2,350,out result)!=IntPtr.Zero;
                if (dwellMs>0) System.Threading.Thread.Sleep(dwellMs);
                return released;
            } finally {
                if (GetCursorPos(out current) && current==screen) SetCursorPos(before.X,before.Y);
            }
        } finally { SetThreadDpiAwarenessContext(old); }
    }
}
'@

function Get-VoyagerVisualLines([Drawing.Bitmap]$Bitmap, [Drawing.Rectangle]$Region, [switch]$DarkRail) {
    if (!$Bitmap -or $Region.Width -le 0 -or $Region.Height -le 0) { return }
    if (!$script:voyagerOcrEngine) {
        Add-Type -AssemblyName System.Runtime.WindowsRuntime
        $null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
        $null = [Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]
        $null = [Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics,ContentType=WindowsRuntime]
        $null = [Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
        $script:voyagerOcrEngine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('zh-Hans-CN'))
        if (!$script:voyagerOcrEngine) { throw 'ocr_language_unavailable' }
        $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
            $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and
            $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
        } | Select-Object -First 1
        $script:voyagerOcrTask = $method.MakeGenericMethod([Windows.Media.Ocr.OcrResult])
    }
    $scale = [Math]::Min(3, [Math]::Floor([Windows.Media.Ocr.OcrEngine]::MaxImageDimension / [Math]::Max($Region.Width,$Region.Height)))
    if ($scale -lt 1) { throw 'ocr_region_too_large' }
    $pixels = [VoyagerVisual]::EnlargedPixels($Bitmap,$Region,$scale,$DarkRail.IsPresent)
    $inputBuffer = [System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($pixels)
    $software = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer($inputBuffer, 'Bgra8', $Region.Width*$scale, $Region.Height*$scale, 'Ignore')
    try {
        $op = $script:voyagerOcrEngine.RecognizeAsync($software)
        $task = $script:voyagerOcrTask.Invoke($null, @($op))
        if (!$task.Wait(2500)) { $op.Cancel(); throw 'ocr_timeout' }
        foreach ($line in $task.Result.Lines) {
            $area = [Drawing.Rectangle]::Empty
            $words = @(foreach ($word in $line.Words) {
                $box = $word.BoundingRect
                $rect = [Drawing.Rectangle]::FromLTRB(
                    $Region.X+[Math]::Floor($box.X/$scale), $Region.Y+[Math]::Floor($box.Y/$scale),
                    $Region.X+[Math]::Ceiling(($box.X+$box.Width)/$scale), $Region.Y+[Math]::Ceiling(($box.Y+$box.Height)/$scale))
                if ($area.IsEmpty) { $area=$rect } else { $area=[Drawing.Rectangle]::Union($area,$rect) }
                @{ Text=$word.Text; Bounds=$rect }
            })
            if ($words.Count) { @{ Text=($line.Text -replace '\s',''); Bounds=$area; Words=$words } }
        }
    } finally { $software.Dispose() }
}

function Get-VoyagerChatControl([Drawing.Bitmap]$Rail) {
    $region = [Drawing.Rectangle]::new([Drawing.Point]::Empty,$Rail.Size)
    foreach ($contrast in @($true,$false)) {
        $lines = @(Get-VoyagerVisualLines $Rail $region -DarkRail:$contrast)
        $chat = @($lines | Where-Object Text -eq '对话')
        $project = @($lines | Where-Object Text -eq '项目')
        if ($chat.Count -ne 1 -or $project.Count -ne 1) { continue }
        $item = $chat[0].Bounds
        $next = $project[0].Bounds
        if ($next.Top -le $item.Bottom -or [Math]::Abs($next.Left-$item.Left) -gt $item.Width/3) { continue }
        return @{ Bounds=$item; Selected=[VoyagerVisual]::BlueText($Rail,$item) }
    }
}

function Test-VoyagerRepairPane([Drawing.Bitmap]$Pane) {
    $region = [Drawing.Rectangle]::new([Drawing.Point]::Empty,$Pane.Size)
    $lines = @(Get-VoyagerVisualLines $Pane $region)
    $buttons = @($lines | Where-Object Text -eq '立即修复')
    $failures = @($lines | Where-Object { $_.Text -match '页面加载异常.*修复|修复失败.*稍后重试' })
    if ($buttons.Count -ne 1 -or $failures.Count -ne 1) { return $false }
    $button = $buttons[0].Bounds
    $message = $failures[0].Bounds
    $center = $button.Left + $button.Width/2
    return $button.Top -gt $message.Bottom -and $center -ge $message.Left -and $center -le $message.Right
}

function Sync-VoyagerSidebar($Controller) {
    # The renderer already verifies the current visible viewport every five seconds.
    # Scale the search areas with the market window; only recognized labels may cause a click.
    $now = [DateTime]::UtcNow
    if ($script:voyagerSidebarProbeAfter -gt $now) { return }
    $script:voyagerSidebarProbeAfter = $now.AddSeconds(4)
    try {
        $window = [IntPtr][long]$Controller.VisualMarketHwnd()
        if ($script:voyagerSidebarDone -eq $window -or ![VoyagerVisual]::Active($window)) { return }
        $bounds = [VoyagerVisual]::ClientBounds($window)
        $scale = [VoyagerVisual]::Dpi($window)/96.0
        if ($bounds.Width -lt 360*$scale -or $bounds.Height -lt 300*$scale) { return }
        $railBox = [Drawing.Rectangle]::new([int](3*$scale),[int](39*$scale),[int](38*$scale),[int](244*$scale))
        $rail = [VoyagerVisual]::Capture($window,$railBox)
        if (!$rail) { return }
        try { $control = Get-VoyagerChatControl $rail } finally { $rail.Dispose() }
        if (!$control) { return }
        if (!$control.Selected) { $script:voyagerSidebarDone=$window; return }
        if ($script:voyagerSidebarClicked -eq $window) { return }
        $paneBox = [Drawing.Rectangle]::FromLTRB([int](46*$scale),[int]($bounds.Height*0.34),
            [Math]::Min($bounds.Width-2,[int](465*$scale)),[int]($bounds.Height*0.76))
        $pane = [VoyagerVisual]::Capture($window,$paneBox)
        if (!$pane) { return }
        try { $failed = Test-VoyagerRepairPane $pane } finally { $pane.Dispose() }
        if (!$failed -or $window -ne [IntPtr][long]$Controller.VisualMarketHwnd() -or
            $bounds -ne [VoyagerVisual]::ClientBounds($window)) { return }
        # Reacquire the exact selected label after inspecting the separate error pane.
        $rail = [VoyagerVisual]::Capture($window,$railBox)
        if (!$rail) { return }
        try { $current = Get-VoyagerChatControl $rail } finally { $rail.Dispose() }
        if (!$current -or !$current.Selected -or $current.Bounds -ne $control.Bounds) { return }
        $label = $current.Bounds
        $point = [Drawing.Point]::new($railBox.X+$label.X+$label.Width/2, $railBox.Y+$label.Y+$label.Height/2)
        if (![VoyagerVisual]::Click($window,$point)) { return }
        # Stop acting after one click. A later viewport probe will verify that the original
        # switch is unselected. Never reopen a folded pane during a delayed layout transition.
        $script:voyagerSidebarClicked=$window
    } catch {
        # Offline OCR may be absent from a Windows language installation.
        # Keep the native market displayed and its original controls available.
        $script:voyagerSidebarProbeAfter=[DateTime]::UtcNow.AddSeconds(30)
    }
}
