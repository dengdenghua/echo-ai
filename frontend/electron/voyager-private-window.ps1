param(
    [Parameter(Mandatory=$true)][string]$PrivateExe,
    [Parameter(Mandatory=$true)][int]$TargetPid,
    [Parameter(Mandatory=$true)][string]$HostHwnd,
    [Parameter(Mandatory=$true)][int]$HostPid,
    [string]$TargetCreatedFileTime = '',
    [int]$LauncherPid = 0,
    [int]$PrivateLumiPid = 0,
    [string]$LumiCreatedFileTime = ''
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

# Work only with the process handle pinned at startup. Window discovery visits
# its GUI threads, never the desktop's full window list or another application.
$source = @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Automation;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

public sealed partial class VoyagerPrivateHost : IDisposable {
    const int Style = -16, ExStyle = -20;
    const int Child = 0x40000000, Popup = unchecked((int)0x80000000), Visible = 0x10000000;
    const int ClipChildren = 0x02000000, ClipSiblings = 0x04000000;
    const int Chrome = 0x00CF0000, Edge = 0x00000301, ToolWindow = 0x80;
    const uint NoActivate = 0x10, NoZ = 4, NoMove = 2, NoSize = 1, FrameChanged = 0x20, Hide = 0x80;
    const int CloseMessage = 0x10;
    static readonly IntPtr Zero = IntPtr.Zero;
    static readonly IntPtr Physical = new IntPtr(-4);
    static readonly WindowProc DefProc = DefWindowProc;
    static readonly string ClassName = "EchoVoyagerPrivateContainer";
    readonly int targetPid, hostPid;
    readonly IntPtr hostWindow;
    readonly string expected;
    readonly SafeProcessHandle targetProcess, hostProcess;
    Thread ui;
    Control dispatcher;
    IntPtr outer, inner, target;
    IntPtr marketWindow;
    Task pendingMarket;
    int savedStyle, savedExStyle;
    Rect savedRect;
    bool modified, mounted, mixed;
    bool ownedSurface, fixedDialog, shownByHost, originallyTopmost;
    IntPtr originalRegion;
    IntPtr hiddenModal;
    bool clipped;
    Rect clipRect;
    int areaX, areaY, areaW, areaH;
    System.Windows.Forms.Timer surfaceTimer;
    IntPtr eventHook;
    WinEventProc events;
    bool handoffQueued;
    bool disposed;
    string error = "";

    [StructLayout(LayoutKind.Sequential)] struct Rect { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct Point { public int X, Y; }
    [UnmanagedFunctionPointer(CallingConvention.Winapi)] delegate IntPtr WindowProc(IntPtr h, uint m, IntPtr w, IntPtr l);
    delegate bool EnumProc(IntPtr h, IntPtr arg);
    delegate void WinEventProc(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time);
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] struct WindowClass {
        public uint style;
        public WindowProc proc;
        public int classExtra, windowExtra;
        public IntPtr instance, icon, cursor, background;
        public string menu, name;
    }
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr DefWindowProc(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)] static extern ushort RegisterClass(ref WindowClass cls);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)] static extern IntPtr CreateWindowEx(int ex, string cls, string title, int style, int x, int y, int w, int h, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr data);
    [DllImport("user32.dll")] static extern bool DestroyWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min,uint max,IntPtr module,WinEventProc callback,uint pid,uint tid,uint flags);
    [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
    [DllImport("user32.dll")] static extern int GetWindowRgn(IntPtr h, IntPtr region);
    [DllImport("user32.dll")] static extern int SetWindowRgn(IntPtr h, IntPtr region, bool redraw);
    [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);
    [DllImport("gdi32.dll")] static extern int CombineRgn(IntPtr dst, IntPtr first, IntPtr second, int mode);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref Point point);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, int flags);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, int flags);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
    [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SetParent(IntPtr h, IntPtr p);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool EnumThreadWindows(uint tid, EnumProc proc, IntPtr arg);
    [DllImport("user32.dll", EntryPoint="GetWindowLongW")] static extern int GetLong(IntPtr h, int index);
    [DllImport("user32.dll", EntryPoint="SetWindowLongW", SetLastError=true)] static extern int SetLong(IntPtr h, int index, int value);
    [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW", SetLastError=true)] static extern IntPtr SetLongPtr(IntPtr h, int index, IntPtr value);
    [DllImport("kernel32.dll")] static extern void SetLastError(uint error);
    [DllImport("user32.dll", SetLastError=true)] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int height, uint flags);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect rect);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out Rect rect);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr GetWindowDpiAwarenessContext(IntPtr h);
    [DllImport("user32.dll")] static extern bool AreDpiAwarenessContextsEqual(IntPtr a, IntPtr b);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
    [DllImport("user32.dll")] static extern int SetThreadDpiHostingBehavior(int behavior);
    [DllImport("user32.dll")] static extern int GetWindowDpiHostingBehavior(IntPtr h);
    [DllImport("kernel32.dll", SetLastError=true)] static extern SafeProcessHandle OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(SafeProcessHandle process, uint flags, StringBuilder text, ref int length);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(SafeProcessHandle process, uint ms);

    static void Check(bool ok, string code) { if (!ok) throw new InvalidOperationException(code); }
    static bool Running(SafeProcessHandle p) { return p != null && !p.IsInvalid && WaitForSingleObject(p, 0) == 258; }
    static bool Belongs(IntPtr h, int pid) {
        uint id; return h != Zero && IsWindow(h) && GetWindowThreadProcessId(h, out id) != 0 && id == (uint)pid;
    }
    static void SetStyle(IntPtr h, int which, int value) {
        SetLastError(0);
        int old = SetLong(h, which, value);
        Check(old != 0 || Marshal.GetLastWin32Error() == 0, "window_style");
    }
    static void SetOwner(IntPtr h, IntPtr owner) {
        if (IntPtr.Size == 8) SetLongPtr(h, -8, owner);
        else SetLong(h, -8, owner.ToInt32());
        Check(GetWindow(h, 4) == owner, "dialog_owner");
    }
    static bool IsWpfWindow(IntPtr h) {
        var cls = new StringBuilder(150); GetClassName(h, cls, cls.Capacity);
        // The WPF AppDomain portion of HwndWrapper[...] varies by CLR build.
        return cls.ToString().StartsWith("HwndWrapper[", StringComparison.OrdinalIgnoreCase);
    }
    static bool IsLoginWindow(IntPtr h) {
        var title = new StringBuilder(100); GetWindowText(h, title, title.Capacity);
        return IsWpfWindow(h) && String.Equals(title.ToString(), "\u767B\u5F55", StringComparison.Ordinal);
    }
    void Verify() {
        Check(Running(hostProcess) && Belongs(hostWindow, hostPid) && GetAncestor(hostWindow, 2) == hostWindow, "invalid_host");
        Check(Running(targetProcess), "private_process_exited");
        var name = new StringBuilder(32768);
        int count = name.Capacity;
        Check(QueryFullProcessImageName(targetProcess, 0, name, ref count) &&
              String.Equals(Path.GetFullPath(name.ToString()), expected, StringComparison.OrdinalIgnoreCase), "private_path_mismatch");
        if (IsOfficialShell) VerifyCompanion();
    }
    public VoyagerPrivateHost(string file, int pid, string parent, int parentPid, string birth, int launcherPid, int lumiPid, string lumiBirth) {
        bool split = String.Equals(Path.GetFileName(file), "happExe.exe", StringComparison.OrdinalIgnoreCase);
        Check(Path.IsPathRooted(file) && (String.Equals(Path.GetFileName(file), "happ.exe", StringComparison.OrdinalIgnoreCase) || split), "invalid_private_path");
        expected = Path.GetFullPath(file);
        targetPid = pid; hostPid = parentPid;
        hostWindow = new IntPtr(parent.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ?
            long.Parse(parent.Substring(2), NumberStyles.AllowHexSpecifier) : long.Parse(parent, CultureInfo.InvariantCulture));
        Check(pid > 0 && parentPid > 0 && pid != parentPid, "invalid_host");
        targetProcess = OpenProcess(0x101000, false, pid);
        hostProcess = OpenProcess(0x101000, false, parentPid);
        try {
            if (split) OpenOfficialShell(birth,launcherPid,lumiPid,lumiBirth);
            Verify();
            using (var ready = new ManualResetEvent(false)) {
                ui = new Thread(delegate() {
                    try {
                        dispatcher = new Control();
                        IntPtr ignored = dispatcher.Handle;
                        var cls = new WindowClass { proc = DefProc, name = ClassName, instance = GetModuleHandle(null) };
                        Check(RegisterClass(ref cls) != 0, "container_class");
                        // Out of context, scoped to the pinned guest PID. SHOW,
                        // HIDE and DESTROY wake up the owner thread during handoff.
                        events = OnWindowEvent;
                        eventHook = SetWinEventHook(0x8001, 0x8003, Zero, events, (uint)targetPid, 0, 0);
                    } catch { error = "container_init"; }
                    ready.Set();
                    if (error.Length == 0) Application.Run();
                    if (eventHook != Zero) UnhookWinEvent(eventHook);
                    if (dispatcher != null) dispatcher.Dispose();
                });
                ui.IsBackground = true;
                ui.SetApartmentState(ApartmentState.STA);
                ui.Start(); ready.WaitOne();
                Check(error.Length == 0, error);
            }
        } catch { if (companionProcess!=null) companionProcess.Dispose(); targetProcess.Dispose(); hostProcess.Dispose(); throw; }
    }

    static bool IsMarketWindow(IntPtr h) {
        if (!IsWpfWindow(h)) return false;
        var title = new StringBuilder(256);
        GetWindowText(h,title,title.Capacity);
        string value = title.ToString();
        return value.Contains("\u540c\u82b1\u987a") && value.Contains("\u8fdc\u822a");
    }
    IntPtr FindMain(bool marketOnly = false) {
        Verify();
        if (IsOfficialShell) {
            var login = marketOnly ? Zero : FindOfficialLogin();
            return login==Zero ? FindOfficialShell() : login;
        }
        var found = new HashSet<IntPtr>();
        using (var process = Process.GetProcessById(targetPid)) {
            foreach (ProcessThread thread in process.Threads) {
                using (thread) EnumThreadWindows((uint)thread.Id, delegate(IntPtr h, IntPtr unused) {
                    if (Belongs(h, targetPid) && IsWindowVisible(h) && GetWindow(h, 4) == Zero &&
                        (GetLong(h, Style) & Child) == 0 && (GetLong(h, ExStyle) & ToolWindow) == 0 &&
                        (!marketOnly || IsMarketWindow(h)))
                        found.Add(h);
                    return true;
                }, Zero);
            }
        }
        Check(found.Count <= 1, "ambiguous_private_window");
        foreach (var h in found) return h;
        return Zero;
    }
    void OnWindowEvent(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time) {
        if (obj != 0 || child != 0 || !fixedDialog || disposed || handoffQueued) return;
        if (h != target && (ev != 0x8002 || !Belongs(h,targetPid) || GetWindow(h,4) != Zero)) return;
        handoffQueued = true;
        try {
            dispatcher.BeginInvoke((Action)delegate {
                handoffQueued = false;
                try { AdvanceLogin(); } catch (InvalidOperationException) { /* Re-evaluate once the guest's SHOW/HIDE sequence settles. */ }
            });
        } catch (InvalidOperationException) { handoffQueued = false; }
    }
    bool AdvanceLogin() {
        if (!fixedDialog || disposed || !Running(hostProcess)) return false;
        if (IsAttached(target) && IsWindowVisible(target)) return false;
        // The actual market window may be disabled while its own modal is open.
        // An unowned splash or dialog without the product title is not a successor.
        var next = FindMain(true);
        if (next == Zero) return false;
        Release(false);
        try { Attach(next); PositionSurface(); }
        catch { Release(true); throw; }
        return true;
    }
    static IntPtr NewContainer(IntPtr parent) {
        var h = CreateWindowEx(0, ClassName, "", Child | ClipChildren | ClipSiblings, 0, 0, 1, 1, parent, Zero, GetModuleHandle(null), Zero);
        Check(h != Zero, "container_create"); return h;
    }
    static void Under(IntPtr context, Action action) {
        IntPtr old = SetThreadDpiAwarenessContext(context);
        Check(old != Zero, "dpi_unsupported");
        try { action(); } finally { SetThreadDpiAwarenessContext(old); }
    }
    void Attach(IntPtr h) {
        Verify();
        int sourcePid = IsOfficialShell && !IsLoginWindow(h) ? companionPid : targetPid;
        Check(Belongs(h, sourcePid) && GetParent(h) == Zero, "window_changed");
        if (IsOfficialShell && sourcePid==companionPid) { BeginOfficialSlot(h); return; }
        // WPF renders its top-level HwndTarget through DWM. Reparenting the
        // original HWND as WS_CHILD can leave both the login and the market blank.
        if (IsOfficialShell || IsWpfWindow(h)) {
            target = h; ownedSurface = true; fixedDialog = IsLoginWindow(h);
            Under(Physical, delegate { Check(GetWindowRect(h, out savedRect), "window_changed"); });
            savedStyle = GetLong(h, Style); savedExStyle = GetLong(h, ExStyle);
            originallyTopmost = (savedExStyle & 8) != 0;
            modified = true;
            originalRegion = CreateRectRgn(0, 0, 0, 0);
            Check(originalRegion != Zero, "window_region");
            if (GetWindowRgn(h, originalRegion) == 0) { DeleteObject(originalRegion); originalRegion = Zero; }
            if (fixedDialog) ShowWindow(h, 0);
            SetOwner(h, hostWindow);
            // Owned top-level windows stay off the taskbar and in their owner's z-order group.
            SetStyle(h, ExStyle, savedExStyle & ~0x40000);
            Check(SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, NoActivate | NoMove | NoSize | FrameChanged), "dialog_zorder");
            mounted = true;
            shownByHost = IsWindowVisible(h);
            surfaceTimer = new System.Windows.Forms.Timer { Interval = 80 };
            surfaceTimer.Tick += delegate {
                try { if (!AdvanceLogin()) PositionSurface(); } catch { if (IsAttached(target)) { ShowWindow(target, 0); shownByHost = false; } }
            };
            surfaceTimer.Start();
            return;
        }
        var childDpi = CreateDpiContainers(h);
        target = h;
        Under(Physical, delegate { Check(GetWindowRect(h, out savedRect), "window_changed"); });
        savedStyle = GetLong(h, Style); savedExStyle = GetLong(h, ExStyle); modified = true;
        Under(childDpi, delegate {
            Check(Belongs(h, targetPid), "window_changed");
            SetStyle(h, Style, (savedStyle & ~(Popup | Chrome)) | Child);
            SetStyle(h, ExStyle, savedExStyle & ~Edge);
            SetParent(h, inner);
            Check(GetParent(h) == inner, "set_parent");
            mounted = true;
            Check(AreDpiAwarenessContextsEqual(GetWindowDpiAwarenessContext(h), childDpi), "dpi_mismatch");
        });
    }
    IntPtr CreateDpiContainers(IntPtr h) {
        var parentDpi = GetWindowDpiAwarenessContext(hostWindow);
        var childDpi = GetWindowDpiAwarenessContext(h);
        Check(parentDpi != Zero && childDpi != Zero, "dpi_unsupported");
        mixed = !AreDpiAwarenessContextsEqual(parentDpi, childDpi);
        Under(parentDpi, delegate {
            int old = mixed ? SetThreadDpiHostingBehavior(1) : 0;
            Check(!mixed || old >= 0, "mixed_dpi_unsupported");
            try { outer = NewContainer(hostWindow); }
            finally { if (mixed) SetThreadDpiHostingBehavior(old); }
        });
        Check(AreDpiAwarenessContextsEqual(GetWindowDpiAwarenessContext(outer), parentDpi), "dpi_mismatch");
        if (mixed) {
            Check(GetWindowDpiHostingBehavior(outer) == 1, "mixed_dpi_unsupported");
            Under(childDpi, delegate { inner = NewContainer(outer); });
        } else inner = outer;
        Check(AreDpiAwarenessContextsEqual(GetWindowDpiAwarenessContext(inner), childDpi), "dpi_mismatch");
        return childDpi;
    }
    void ClipSurface(Rect box, bool needsClip) {
        if (needsClip == clipped && (!needsClip || box.Equals(clipRect))) return;
        IntPtr region = Zero;
        try {
            if (needsClip) {
                region = CreateRectRgn(box.Left, box.Top, box.Right, box.Bottom);
                Check(region != Zero, "window_region");
                if (originalRegion != Zero) Check(CombineRgn(region, region, originalRegion, 1) != 0, "window_region");
            } else if (originalRegion != Zero) {
                region = CreateRectRgn(0, 0, 0, 0);
                Check(region != Zero && CombineRgn(region, originalRegion, Zero, 5) != 0, "window_region");
            }
            Check(SetWindowRgn(target, region, true) != 0, "window_region");
            region = Zero; // Windows now owns the supplied region.
            clipped = needsClip; clipRect = box;
        } finally { if (region != Zero) DeleteObject(region); }
    }
    void PositionSurface() {
        if (IsShellSurface) { PositionOfficialSlot(); return; }
        if (!ownedSurface || !Belongs(target, SurfacePid) || GetWindow(target, 4) != hostWindow) return;
        bool hostAlive = Running(hostProcess) && Belongs(hostWindow, hostPid);
        // A visible workspace stays painted when an adjacent application has
        // focus. The OS owner group handles occlusion; presenting must not raise it.
        bool show = hostAlive && areaW > 0 && areaH > 0 && IsWindowVisible(hostWindow) && !IsIconic(hostWindow);
        Under(Physical, delegate {
            if (!show) return;
            Rect client, actual;
            Check(GetClientRect(hostWindow, out client), "window_bounds");
            int left = Math.Max(0, areaX), top = Math.Max(0, areaY);
            int width = Math.Min(client.Right, areaX + areaW) - left;
            int height = Math.Min(client.Bottom, areaY + areaH) - top;
            if (width <= 0 || height <= 0) { show = false; return; }
            if (IsIconic(target) || IsZoomed(target)) ShowWindow(target, 4);
            Check(GetWindowRect(target, out actual), "window_bounds");
            int w = fixedDialog ? actual.Right - actual.Left : width;
            int h = fixedDialog ? actual.Bottom - actual.Top : height;
            var area = new Point { X = left, Y = top };
            Check(ClientToScreen(hostWindow, ref area), "window_bounds");
            // On a narrow workspace keep the right-hand sign-in fields reachable.
            int x = area.X + (width >= w ? (width-w)/2 : width-w);
            int y = area.Y + Math.Max(0, (height-h)/2);
            if (actual.Left != x || actual.Top != y || actual.Right-actual.Left != w || actual.Bottom-actual.Top != h) {
                Check(SetWindowPos(target, Zero, x, y, w, h, NoActivate | NoZ), "window_bounds");
                Check(GetWindowRect(target, out actual), "window_bounds");
            }
            // WPF can impose a minimum window size as part of WM_WINDOWPOSCHANGING.
            // A native region keeps rendering and hit testing inside Echo even then.
            var crop = new Rect { Left=Math.Max(0, area.X-actual.Left), Top=Math.Max(0, area.Y-actual.Top),
                Right=Math.Min(actual.Right, area.X+width)-actual.Left, Bottom=Math.Min(actual.Bottom, area.Y+height)-actual.Top };
            ClipSurface(crop, crop.Left != 0 || crop.Top != 0 || crop.Right != actual.Right-actual.Left || crop.Bottom != actual.Bottom-actual.Top);
            if (!fixedDialog && !IsWindowEnabled(target)) {
                var modal = GetWindow(target, 6); // GW_ENABLEDPOPUP of the disabled market window
                Rect popup;
                if (modal != target && Belongs(modal,targetPid) && GetWindow(modal,4) == target &&
                    IsWindowVisible(modal) && GetWindowRect(modal,out popup)) {
                    int px = Math.Max(area.X,Math.Min(popup.Left,area.X+width-(popup.Right-popup.Left)));
                    int py = Math.Max(area.Y,Math.Min(popup.Top,area.Y+height-(popup.Bottom-popup.Top)));
                    if (px != popup.Left || py != popup.Top) SetWindowPos(modal,Zero,px,py,0,0,NoActivate | NoSize | NoZ);
                }
            }
        });
        if (!show && !fixedDialog && !IsWindowEnabled(target)) {
            var modal = GetWindow(target, 6);
            if (modal != target && Belongs(modal,targetPid) && GetWindow(modal,4) == target && IsWindowVisible(modal)) {
                ShowWindow(modal,0); hiddenModal=modal;
            }
        }
        if (show != shownByHost) {
            Check(SetWindowPos(target, Zero, 0, 0, 0, 0, NoActivate | NoZ | NoMove | NoSize | (show ? 0x40u : Hide)), "window_visibility");
            shownByHost = show;
        }
        if (show) RestoreModal();
    }
    void RestoreModal() {
        if (Belongs(hiddenModal,targetPid) && GetWindow(hiddenModal,4) == target && !IsWindowEnabled(target))
            SetWindowPos(hiddenModal,Zero,0,0,0,0,NoActivate | NoZ | NoMove | NoSize | 0x40u);
        hiddenModal=Zero;
    }
    void Bounds(int x, int y, int w, int height) {
        Verify();
        if (ownedSurface) {
            areaX=x; areaY=y; areaW=w; areaH=height;
            if (IsShellSurface) { Check(IsAttached(target),"window_changed"); PositionOfficialSlot(); return; }
            if (AdvanceLogin()) return;
            Check(Belongs(target, SurfacePid) && GetWindow(target, 4) == hostWindow, "window_changed");
            PositionSurface(); return;
        }
        Check(Belongs(target, targetPid) && GetParent(target) == inner, "window_changed");
        if (w == 0 && height == 0) { ShowWindow(outer, 0); return; }
        Under(Physical, delegate {
            Check(SetWindowPos(outer, Zero, x, y, w, height, NoActivate), "container_bounds");
        });
        Under(GetWindowDpiAwarenessContext(target), delegate {
            Rect rect;
            if (mixed) {
                Check(GetClientRect(outer, out rect) && SetWindowPos(inner, Zero, 0, 0, rect.Right, rect.Bottom, NoActivate), "container_bounds");
            }
            Check(GetClientRect(inner, out rect) && SetWindowPos(target, Zero, 0, 0, rect.Right, rect.Bottom, NoActivate | FrameChanged), "window_bounds");
            ShowWindow(target, 8);
            if (mixed) ShowWindow(inner, 8);
        });
        ShowWindow(outer, 8);
    }
    void Release(bool restoreVisible) {
        marketWindow = Zero;
        if (surfaceTimer != null) { surfaceTimer.Stop(); surfaceTimer.Dispose(); surfaceTimer = null; }
        if (IsShellSurface) RestoreOfficialSlot(restoreVisible);
        if (outer != Zero) ShowWindow(outer, 0);
        if (modified && Running(SurfaceProcess) && Belongs(target, SurfacePid) && (!mounted || (ownedSurface ? GetWindow(target,4) == hostWindow : GetParent(target) == inner))) {
            var h = target;
            SetWindowPos(h, Zero, 0, 0, 0, 0, NoZ | NoMove | NoSize | NoActivate | Hide);
            if (ownedSurface) { ClipSurface(new Rect(), false); SetOwner(h, Zero); }
            else if (inner != Zero && GetParent(h) == inner) SetParent(h, Zero);
            SetLong(h, Style, savedStyle & ~Visible);
            SetLong(h, ExStyle, savedExStyle);
            Under(Physical, delegate { SetWindowPos(h, Zero, savedRect.Left, savedRect.Top, savedRect.Right - savedRect.Left,
                savedRect.Bottom - savedRect.Top, FrameChanged | NoZ | NoActivate | Hide); });
            if (ownedSurface && originallyTopmost) SetWindowPos(h, new IntPtr(-1),0,0,0,0,NoActivate|NoMove|NoSize);
            if (restoreVisible && (savedStyle & Visible) != 0) ShowWindow(h, 8);
            if (restoreVisible) RestoreModal();
        }
        if (originalRegion != Zero) { DeleteObject(originalRegion); originalRegion=Zero; }
        modified = mounted = fixedDialog = ownedSurface = shownByHost = clipped = false; target = hiddenModal = Zero;
        if (inner != Zero && inner != outer) DestroyWindow(inner);
        if (outer != Zero) DestroyWindow(outer);
        inner = outer = Zero;
    }
    void Invoke(Action action) {
        Exception failure = null;
        dispatcher.Invoke((Action)delegate { try { action(); } catch (Exception e) { failure = e; } });
        if (failure != null) throw failure;
    }
    public string Execute(string op, int x, int y, int w, int height) {
        if (op == "close") {
            Check(RequestClose(), "close_pending");
            Shutdown(false); return "closed";
        }
        Check(op == "mount" || op == "resize", "invalid_operation");
        Check(w >= 0 && height >= 0 && w <= 65535 && height <= 65535 && ((w == 0) == (height == 0)) && (op != "mount" || w > 0), "invalid_bounds");
        Verify();
        string mode = "";
        Invoke(delegate {
            if (op == "mount" && !Belongs(target, SurfacePid)) {
                bool marketExpected = fixedDialog;
                var watch = Stopwatch.StartNew();
                IntPtr main;
                while ((main = FindMain(marketExpected)) == Zero && watch.ElapsedMilliseconds < 25000) Thread.Sleep(100);
                Check(main != Zero, "private_window_not_found");
                Release(false);
                try { Attach(main); Bounds(x, y, w, height); } catch { Release(true); throw; }
            } else Bounds(x, y, w, height);
            mode = ownedSurface ? (fixedDialog ? "owned_dialog" : "owned_workspace") : mixed ? "mixed_dpi" : "direct";
        });
        return mode;
    }
    public string TargetHwnd { get { return target.ToInt64().ToString(CultureInfo.InvariantCulture); } }
    public bool HasLegacySidebar { get { return !IsOfficialShell; } }
    bool IsAttached(IntPtr h) {
        if (IsShellSurface)
            return mounted && Belongs(target,companionPid) && (h==target || IsInstalledMarket(h));
        return mounted && target == h && Belongs(h, SurfacePid) &&
            (ownedSurface ? GetWindow(h, 4) == hostWindow : GetParent(h) == inner && GetAncestor(h, 2) == hostWindow);
    }
    public string View() {
        Verify();
        if (!IsAttached(target) || !IsWindowEnabled(target)) return "unknown";
        if (IsShellSurface) return OfficialMarket()!=Zero ? "main" : shellLogin ? "login" : "unknown";
        if (fixedDialog && IsLoginWindow(target)) {
            if (!IsWindowVisible(target)) {
                try { if (FindMain() != Zero) return "unknown"; }
                catch (InvalidOperationException) { return "unknown"; }
            }
            return "login";
        }
        // WPF's real market surface can expose zero UI Automation children.
        // Its product title, pinned executable and established Echo owner still identify it.
        return marketWindow == target || (ownedSurface && IsMarketWindow(target)) ? "main" : "unknown";
    }
    static SelectionItemPattern Selection(AutomationElement item) {
        object pattern = null;
        Check(item != null && item.TryGetCurrentPattern(SelectionItemPattern.Pattern, out pattern), "market_tab_unavailable");
        return (SelectionItemPattern)pattern;
    }
    public string VisualMarketHwnd() {
        Verify();
        if (IsOfficialShell && fixedDialog) throw new InvalidOperationException("login_required");
        if (IsShellSurface) {
            var child=OfficialMarket();
            Check(IsAttached(target) && areaW>0 && areaH>0 && child!=Zero && IsWindowEnabled(target) && IsWindowEnabled(child),"market_window_inactive");
            return child.ToInt64().ToString(CultureInfo.InvariantCulture);
        }
        var h = target;
        Check(IsAttached(h) && ownedSurface && GetWindow(h,4)==hostWindow, "window_changed");
        Check(!fixedDialog && IsMarketWindow(h), "login_required");
        Check(areaW>0 && areaH>0 && IsWindowVisible(h) && IsWindowEnabled(h), "market_window_inactive");
        return h.ToInt64().ToString(CultureInfo.InvariantCulture);
    }
    public void NavigateMarketTab(string tab) {
        Check(tab == "intraday" || tab == "candles", "invalid_market_tab");
        var h = IsOfficialShell ? new IntPtr(long.Parse(VisualMarketHwnd(), CultureInfo.InvariantCulture)) : target;
        Verify();
        Check(IsAttached(h), "window_changed");
        Check(!fixedDialog && !IsLoginWindow(h), "login_required");
        Check(IsWindowVisible(h) && IsWindowEnabled(h), "market_window_inactive");
        Check(pendingMarket == null || pendingMarket.IsCompleted, "market_tab_busy");
        var watch = Stopwatch.StartNew();
        // A stalled accessibility provider must not hold up the window host or cause the guest to close.
        pendingMarket = Task.Run(delegate {
            var root = AutomationElement.FromHandle(h);
            var filter = new AndCondition(
                new PropertyCondition(AutomationElement.ProcessIdProperty, targetPid),
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.TabItem),
                new OrCondition(new PropertyCondition(AutomationElement.NameProperty, "\u5206\u65f6"),
                                new PropertyCondition(AutomationElement.NameProperty, "K\u7ebf")));
            AutomationElement trend = null, candle = null;
            foreach (AutomationElement item in root.FindAll(TreeScope.Descendants, filter)) {
                if (!item.Current.IsEnabled || item.Current.IsOffscreen) continue;
                if (item.Current.Name == "\u5206\u65f6") {
                    Check(trend == null, "market_tab_ambiguous"); trend = item;
                } else if (item.Current.Name == "K\u7ebf") {
                    Check(candle == null, "market_tab_ambiguous"); candle = item;
                }
            }
            var trendPattern = Selection(trend); var candlePattern = Selection(candle);
            var group = trendPattern.Current.SelectionContainer;
            var other = candlePattern.Current.SelectionContainer;
            Check(group != null && other != null && group.Current.ProcessId == targetPid &&
                group.Current.ControlType == ControlType.Tab && Automation.Compare(group, other), "market_tab_unavailable");
            Verify();
            Check(IsAttached(h) && IsWindowVisible(h) && IsWindowEnabled(h), "window_changed");
            Check(watch.ElapsedMilliseconds < 3000, "market_tab_timeout");
            var requested = tab == "intraday" ? trendPattern : candlePattern;
            if (!requested.Current.IsSelected) requested.Select();
            while (!requested.Current.IsSelected && watch.ElapsedMilliseconds < 3500) Thread.Sleep(40);
            Check(requested.Current.IsSelected, "market_tab_unconfirmed");
            Check(IsAttached(h), "window_changed");
        });
        try { Check(pendingMarket.Wait(4000), "market_tab_timeout"); }
        catch (AggregateException error) {
            var cause = error.GetBaseException();
            if (cause is ElementNotAvailableException) throw new InvalidOperationException("window_changed");
            if (cause is ElementNotEnabledException || cause is COMException)
                throw new InvalidOperationException("market_tab_unavailable");
            throw;
        }
        marketWindow = h;
    }
    bool RequestClose() {
        if (IsOfficialShell) return RequestOfficialClose();
        if (!Running(targetProcess)) return true;
        bool sent = false;
        Invoke(delegate { sent = PostCloseOnOwnerThread(); });
        if (!sent) return !Running(targetProcess);
        // The foreign UI may synchronously notify our owner while tearing down
        // its HWND. Keep the window dispatcher servicing messages as we wait.
        return WaitForSingleObject(targetProcess,1500) == 0;
    }
    bool PostCloseOnOwnerThread() {
        if (!Running(targetProcess)) return false;
        var h = target;
        if (!Belongs(h, targetPid)) h = FindMain(fixedDialog);
        else if (mounted && (ownedSurface ? GetWindow(h,4) != hostWindow : GetParent(h) != inner)) throw new InvalidOperationException("window_changed");
        else if (ownedSurface && !IsWindowVisible(h)) {
            var replacement = FindMain(fixedDialog);
            if (replacement != Zero) h = replacement;
            // WPF hid its sign-in window before publishing its successor. A
            // close request at this point must not be sent to the retired HWND.
            else if (fixedDialog && shownByHost) return false;
        }
        if (h == Zero) return false;
        if (!IsWindowEnabled(h)) return false;
        Check(PostMessage(h, CloseMessage, Zero, Zero), "close_failed");
        return true;
    }
    public void Dispose() { Shutdown(true); }
    void Shutdown(bool requestClose) {
        if (disposed) return; disposed = true;
        try {
            if (ui != null && ui.IsAlive) {
                // EOF can remove the last UI host. If the application vetoes closure,
                // restore the private window and its original chrome for its user.
                try { if (requestClose && (Belongs(target, SurfacePid) || (Running(hostProcess) && Running(SurfaceProcess)))) RequestClose(); } catch {}
                Invoke(delegate {
                    try { Release(true); } finally { Application.ExitThread(); }
                });
            }
        } finally {
            if (ui != null) ui.Join(1500);
            targetProcess.Dispose(); hostProcess.Dispose();
            if (companionProcess!=null) companionProcess.Dispose();
        }
    }
}
'@
function Error-Code([Exception]$Exception) {
    $cause = $Exception.GetBaseException()
    if ($cause.Message -match '^[a-z][a-z0-9_]{1,60}$') { return $cause.Message }
    return 'native_host_error'
}
function Respond($value) {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject $value))
    [Console]::Out.Flush()
}
$controller = $null
$startupError = $null
$visualLoaded = $false
try {
    . (Join-Path $PSScriptRoot 'voyager-visual.ps1')
    $visualLoaded = $true
} catch {}
try {
    $framework = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'WPF'
    $uiRefs = @('UIAutomationClient.dll','UIAutomationTypes.dll','WindowsBase.dll') | ForEach-Object { Join-Path $framework $_ }
    $source += [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'voyager-official-surface.cs'))
    Add-Type -TypeDefinition $source -ReferencedAssemblies ($uiRefs + @('System.Windows.Forms','System.Drawing','System.Management'))
    $controller = New-Object VoyagerPrivateHost($PrivateExe, $TargetPid, $HostHwnd, $HostPid, $TargetCreatedFileTime, $LauncherPid, $PrivateLumiPid, $LumiCreatedFileTime)
} catch { $startupError = Error-Code $_.Exception }
try {
    while ($null -ne ($line = [Console]::In.ReadLine())) {
        try {
            if ($startupError) { throw $startupError }
            $request = ConvertFrom-Json -InputObject $line
            if ($request.op -eq 'status') {
                Respond @{ok=$true; view=$controller.View()}
                continue
            }
            if ($request.op -eq 'navigateMarketTab') {
                $controller.NavigateMarketTab([string]$request.tab)
                Respond @{ok=$true; view=$controller.View(); tab=$request.tab}
                continue
            }
            if ($request.op -eq 'navigateMarketPage') {
                if (-not $visualLoaded) { throw 'market_page_unavailable' }
                . (Join-Path $PSScriptRoot 'voyager-market-navigation.ps1')
                $changed = Open-VoyagerMarketPage $controller ([string]$request.page)
                Respond @{ok=$true; view='main'; page=$request.page; changed=$changed}
                continue
            }
            if ($request.op -in @('mount', 'resize')) {
                foreach ($key in @('x', 'y', 'width', 'height')) {
                    if ($request.$key -isnot [int] -and $request.$key -isnot [long]) { throw 'invalid_bounds' }
                }
            }
            $mode = $controller.Execute([string]$request.op, [int]$request.x, [int]$request.y, [int]$request.width, [int]$request.height)
            if ($visualLoaded -and $controller.HasLegacySidebar -and $mode -eq 'owned_workspace' -and $request.width -gt 0) {
                Sync-VoyagerSidebar $controller
            }
            $reply = @{ok=$true; mode=$mode; targetHwnd=$controller.TargetHwnd}
            if ($request.op -ne 'close') { $reply.view = $controller.View() }
            Respond $reply
            if ($request.op -eq 'close') { break }
        } catch { Respond @{ok=$false; code=(Error-Code $_.Exception)} }
    }
} finally {
    if ($null -ne $controller) { try { $controller.Dispose() } catch {} }
}
