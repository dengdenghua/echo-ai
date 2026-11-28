// Compiled together with voyager-private-window.ps1 by Windows PowerShell.
public sealed partial class VoyagerPrivateHost {
    int companionPid;
    string companionPath;
    SafeProcessHandle companionProcess;
    SafeProcessHandle stripProcess;
    int stripPid;
    IntPtr stripWindow;
    DateTime nextStripProbe;
    bool stripHidden;
    Rect stripOriginal;
    IntPtr embeddedMarket;
    IntPtr officialSlot,originalSlotParent;
    Rect originalSlotRect;
    bool hidAssistant,slotMoved;
    Task openMarketTask;
    DateTime nextMarketProbe;
    volatile bool shellLogin, closingSuite;
    bool IsOfficialShell { get { return companionProcess != null; } }
    bool IsShellSurface { get { return IsOfficialShell && !fixedDialog; } }
    int SurfacePid { get { return IsShellSurface ? companionPid : targetPid; } }
    SafeProcessHandle SurfaceProcess { get { return IsShellSurface ? companionProcess : targetProcess; } }

    [DllImport("kernel32.dll",SetLastError=true)]
    static extern bool GetProcessTimes(SafeProcessHandle h,out long created,out long exited,out long kernel,out long user);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h,EnumProc callback,IntPtr data);
    static void VerifyBirth(SafeProcessHandle process,string recorded) {
        long birth,actual,exited,kernel,user;
        Check(long.TryParse(recorded,NumberStyles.None,CultureInfo.InvariantCulture,out birth) &&
            birth>0 && Running(process) && GetProcessTimes(process,out actual,out exited,out kernel,out user) &&
            actual==birth, "private_process_changed");
    }
    void OpenOfficialShell(string birth,int launcherPid,int lumiPid,string lumiBirth) {
        Check(launcherPid>0 && lumiPid>0 && launcherPid!=lumiPid && launcherPid!=targetPid &&
            lumiPid!=targetPid && lumiPid!=hostPid, "private_process_changed");
        VerifyBirth(targetProcess,birth);
        var bin=new DirectoryInfo(Path.GetDirectoryName(expected));
        Check(bin.Parent!=null && String.Equals(bin.Name,"bin",StringComparison.OrdinalIgnoreCase),"invalid_private_path");
        companionPath=Path.Combine(bin.Parent.FullName,"lumi","Lumi.exe");
        companionPid=lumiPid;
        companionProcess=OpenProcess(0x101000,false,lumiPid);
        VerifyBirth(companionProcess,lumiBirth);
    }
    void VerifyCompanion() {
        var name=new StringBuilder(32768);
        int size=name.Capacity;
        Check(Running(companionProcess),"private_process_exited");
        Check(QueryFullProcessImageName(companionProcess,0,name,ref size) &&
            String.Equals(Path.GetFullPath(name.ToString()),companionPath,StringComparison.OrdinalIgnoreCase),"private_path_mismatch");
    }
    IntPtr FindOfficialShell(bool includeHidden=false) {
        var windows=new List<IntPtr>();
        using (var proc=Process.GetProcessById(companionPid)) foreach(ProcessThread thread in proc.Threads)
            using(thread) EnumThreadWindows((uint)thread.Id,delegate(IntPtr h,IntPtr unused) {
                if (!Belongs(h,companionPid) || GetWindow(h,4)!=Zero || (GetLong(h,Style)&Child)!=0 ||
                    (!includeHidden && !IsWindowVisible(h))) return true;
                var cls=new StringBuilder(128); GetClassName(h,cls,cls.Capacity);
                var title=new StringBuilder(128); GetWindowText(h,title,title.Capacity);
                if (cls.ToString()=="Chrome_WidgetWin_1" && title.ToString()=="\u540c\u82b1\u987aAI") windows.Add(h);
                return true;
            },Zero);
        Check(windows.Count<=1,"ambiguous_private_window");
        return windows.Count==1 ? windows[0] : Zero;
    }
    IntPtr FindOfficialLogin() {
        var windows=new List<IntPtr>();
        using(var proc=Process.GetProcessById(targetPid)) foreach(ProcessThread thread in proc.Threads)
            using(thread) EnumThreadWindows((uint)thread.Id,delegate(IntPtr h,IntPtr unused) {
                if (Belongs(h,targetPid) && GetWindow(h,4)==Zero && IsWindowVisible(h) &&
                    (GetLong(h,Style)&Child)==0 && IsLoginWindow(h)) windows.Add(h);
                return true;
            },Zero);
        Check(windows.Count<=1,"ambiguous_private_window");
        return windows.Count==1 ? windows[0] : Zero;
    }
    bool IsOfficialMarketChild(IntPtr h) {
        return h!=Zero && Belongs(h,targetPid) && (GetLong(h,Style)&Child)!=0 && GetAncestor(h,2)==target &&
            IsMarketWindow(h) && IsWindowVisible(h);
    }
    bool IsInstalledMarket(IntPtr h) {
        return slotMoved && h!=Zero && Belongs(h,targetPid) && IsMarketWindow(h) &&
            Belongs(officialSlot,companionPid) && GetParent(h)==officialSlot && GetParent(officialSlot)==inner &&
            GetAncestor(inner,2)==hostWindow;
    }
    IntPtr OfficialMarket() {
        if (IsInstalledMarket(embeddedMarket)) return embeddedMarket;
        if (IsOfficialMarketChild(embeddedMarket)) return embeddedMarket;
        IntPtr found=Zero; bool ambiguous=false;
        if (Belongs(target,companionPid)) EnumChildWindows(target,delegate(IntPtr h,IntPtr ignored) {
            if (IsOfficialMarketChild(h)) { if (found!=Zero) ambiguous=true; found=h; }
            return !ambiguous;
        },Zero);
        embeddedMarket=ambiguous ? Zero : found;
        return embeddedMarket;
    }

    void BeginOfficialSlot(IntPtr shell) {
        // The Chromium top-level window belongs to the official assistant.
        // Only its plain Win32 Static market container moves into Echo.
        target=shell; ownedSurface=mounted=true; fixedDialog=false;
        surfaceTimer=new System.Windows.Forms.Timer { Interval=150 };
        surfaceTimer.Tick+=delegate {
            try { PositionOfficialSlot(); } catch { if (outer!=Zero) ShowWindow(outer,0); }
        };
        surfaceTimer.Start();
    }
    void AdoptOfficialSlot(IntPtr child) {
        var slot=GetParent(child);
        var cls=new StringBuilder(64); GetClassName(slot,cls,cls.Capacity);
        Check(Belongs(slot,companionPid) && cls.ToString()=="Static" && GetParent(slot)==target &&
            (GetLong(slot,Style)&Child)!=0 && GetParent(child)==slot,"official_slot_unavailable");
        officialSlot=slot; originalSlotParent=target;
        Under(Physical,delegate { Check(GetWindowRect(slot,out originalSlotRect),"window_bounds"); });
        try {
            var dpi=CreateDpiContainers(slot);
            Under(dpi,delegate {
                SetParent(slot,inner);
                slotMoved=GetParent(slot)==inner;
                Check(slotMoved && GetParent(child)==slot,"set_parent");
            });
        } catch {
            RestoreOfficialSlot(true);
            if (inner!=Zero && inner!=outer) DestroyWindow(inner);
            if (outer!=Zero) DestroyWindow(outer);
            outer=inner=Zero;
            throw;
        }
        if (IsWindowVisible(target)) { ShowWindow(target,0); hidAssistant=true; }
    }
    static void SetChildBounds(IntPtr h,IntPtr parent,int x,int y,int width,int height) {
        Rect actual; var origin=new Point{X=x,Y=y};
        Check(GetWindowRect(h,out actual) && ClientToScreen(parent,ref origin),"window_bounds");
        if (actual.Left!=origin.X || actual.Top!=origin.Y || actual.Right-actual.Left!=width || actual.Bottom-actual.Top!=height)
            Check(SetWindowPos(h,Zero,x,y,width,height,NoZ|NoActivate),"window_bounds");
    }
    void PositionOfficialSlot() {
        if (!mounted || disposed || closingSuite || !Running(companionProcess) || !Running(targetProcess)) return;
        bool present=areaW>0 && areaH>0 && IsWindowVisible(hostWindow) && !IsIconic(hostWindow);
        if (!present) { if(outer!=Zero && IsWindowVisible(outer)) ShowWindow(outer,0); UpdateTradeStrip(false); return; }
        if (!slotMoved) {
            var child=OfficialMarket();
            if (child==Zero) {
                if (DateTime.UtcNow>=nextMarketProbe) {
                    var login=FindOfficialLogin();
                    if (login!=Zero) { Release(false); Attach(login); PositionSurface(); return; }
                }
                ActivateOfficialMarket();
                return;
            }
            AdoptOfficialSlot(child);
        }
        if (!IsInstalledMarket(embeddedMarket)) { if(outer!=Zero) ShowWindow(outer,0); return; }
        if (IsWindowVisible(target)) { ShowWindow(target,0); hidAssistant=true; }
        Under(Physical,delegate {
            Rect client; Check(GetClientRect(hostWindow,out client),"window_bounds");
            int x=Math.Max(0,areaX), y=Math.Max(0,areaY);
            int w=Math.Min(client.Right,areaX+areaW)-x,h=Math.Min(client.Bottom,areaY+areaH)-y;
            if(w<=0 || h<=0) { ShowWindow(outer,0); return; }
            SetChildBounds(outer,hostWindow,x,y,w,h);
        });
        Under(GetWindowDpiAwarenessContext(officialSlot),delegate {
            Rect box; Check(GetClientRect(outer,out box),"window_bounds");
            if(mixed) SetChildBounds(inner,outer,0,0,box.Right,box.Bottom);
            Check(GetClientRect(inner,out box),"window_bounds");
            SetChildBounds(officialSlot,inner,0,0,box.Right,box.Bottom);
            Check(GetClientRect(officialSlot,out box),"window_bounds");
            SetChildBounds(embeddedMarket,officialSlot,0,0,box.Right,box.Bottom);
            if(!IsWindowVisible(outer)) ShowWindow(outer,8);
            if(mixed && !IsWindowVisible(inner)) ShowWindow(inner,8);
            if(!IsWindowVisible(officialSlot)) ShowWindow(officialSlot,8);
        });
        UpdateTradeStrip(true);
    }
    void RestoreOfficialSlot(bool showOriginal) {
        ReleaseTradeStrip();
        if(outer!=Zero) ShowWindow(outer,0);
        if(slotMoved && Belongs(officialSlot,companionPid) && GetParent(officialSlot)==inner &&
            Belongs(originalSlotParent,companionPid)) {
            Under(Physical,delegate {
                SetParent(officialSlot,originalSlotParent);
                if(GetParent(officialSlot)==originalSlotParent) {
                    var p=new Point(); ClientToScreen(originalSlotParent,ref p);
                    SetWindowPos(officialSlot,Zero,originalSlotRect.Left-p.X,originalSlotRect.Top-p.Y,
                        originalSlotRect.Right-originalSlotRect.Left,originalSlotRect.Bottom-originalSlotRect.Top,NoActivate|NoZ);
                }
            });
        }
        if(showOriginal && hidAssistant && Belongs(originalSlotParent,companionPid)) ShowWindow(originalSlotParent,8);
        officialSlot=originalSlotParent=embeddedMarket=Zero; slotMoved=hidAssistant=false;
    }
    bool IsStrip(IntPtr window) {
        if (stripProcess==null || !Running(stripProcess) || !Belongs(window,stripPid) ||
            !IsInstalledMarket(embeddedMarket) || GetWindow(window,4)!=embeddedMarket) return false;
        // This release's compact owner-drawn toolbar has no caption or child controls.
        // A login, order, confirmation or account dialog must retain its original placement.
        var caption=new StringBuilder(8); var cls=new StringBuilder(32);
        GetClassName(window,cls,cls.Capacity);
        if (cls.ToString()!="#32770" || GetWindowText(window,caption,caption.Capacity)!=0 ||
            (GetLong(window,Style)&~Visible)!=unchecked((int)0x840B0044) || GetWindow(window,5)!=Zero) return false;
        Rect r; if(!GetWindowRect(window,out r)) return false;
        uint dpi=GetDpiForWindow(window);
        return dpi>0 && Math.Abs((r.Right-r.Left)*96.0/dpi-265)<=5 && Math.Abs((r.Bottom-r.Top)*96.0/dpi-29)<=3;
    }
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr window);
    void FindTradeStrip() {
        if (DateTime.UtcNow<nextStripProbe || !IsInstalledMarket(embeddedMarket)) return;
        nextStripProbe=DateTime.UtcNow.AddSeconds(10);
        if (stripProcess==null || !Running(stripProcess)) {
            if(stripProcess!=null) { stripProcess.Dispose(); stripProcess=null; }
            var query="SELECT ProcessId FROM Win32_Process WHERE Name='xiadan.exe' AND ParentProcessId="+targetPid;
            var name=Path.Combine(Directory.GetParent(Path.GetDirectoryName(expected)).FullName,"transaction","xiadan.exe");
            try {
                using(var search=new System.Management.ManagementObjectSearcher(query)) {
                    search.Options.Timeout=TimeSpan.FromSeconds(1);
                    using(var results=search.Get()) foreach(System.Management.ManagementObject item in results) using(item) {
                        int pid=Convert.ToInt32(item["ProcessId"]);
                        var handle=OpenProcess(0x101000,false,pid);
                        var file=new StringBuilder(32768); int length=file.Capacity;
                        if(Running(handle) && QueryFullProcessImageName(handle,0,file,ref length) &&
                            String.Equals(file.ToString(),name,StringComparison.OrdinalIgnoreCase)) {
                            if(stripProcess!=null) { handle.Dispose(); stripProcess.Dispose(); stripProcess=null; return; }
                            stripProcess=handle; stripPid=pid;
                        } else handle.Dispose();
                    }
                }
            } catch(System.Management.ManagementException) { return; } catch (UnauthorizedAccessException) { return; }
        }
        if(stripProcess==null || !Running(stripProcess)) return;
        IntPtr found=Zero; bool ambiguous=false;
        using(var proc=Process.GetProcessById(stripPid)) foreach(ProcessThread thread in proc.Threads)
            using(thread) EnumThreadWindows((uint)thread.Id,delegate(IntPtr h,IntPtr unused) {
                if(IsStrip(h) && IsWindowVisible(h)) { if(found!=Zero) ambiguous=true; found=h; }
                return !ambiguous;
            },Zero);
        if(!ambiguous && found!=Zero && GetWindowRect(found,out stripOriginal)) stripWindow=found;
    }
    void UpdateTradeStrip(bool show) {
        if (!IsInstalledMarket(embeddedMarket)) return;
        try { Under(Physical,delegate {
            if (!IsStrip(stripWindow)) {
                stripWindow=Zero; stripHidden=false;
                if(show) FindTradeStrip();
            }
            if (!IsStrip(stripWindow)) return;
            if (!show && IsWindowVisible(stripWindow)) { ShowWindow(stripWindow,0); stripHidden=true; return; }
            if (!show) return;
            if(stripHidden) { ShowWindow(stripWindow,8); stripHidden=false; }
            Rect bar,market;
            if(IsWindowVisible(stripWindow) && GetWindowRect(embeddedMarket,out market) && GetWindowRect(stripWindow,out bar)) {
                int y=Math.Max(market.Top,market.Bottom-(bar.Bottom-bar.Top));
                if(bar.Left!=market.Left || bar.Top!=y)
                    SetWindowPos(stripWindow,Zero,market.Left,y,0,0,NoActivate|NoZ|NoSize);
            }
        }); } catch(ArgumentException) {} catch(InvalidOperationException) {} catch(Win32Exception) {}
    }
    void ReleaseTradeStrip() {
        if (stripWindow!=Zero && IsStrip(stripWindow)) {
            SetWindowPos(stripWindow,Zero,stripOriginal.Left,stripOriginal.Top,0,0,NoActivate|NoZ|NoSize);
            if(stripHidden) ShowWindow(stripWindow,8);
        }
        stripWindow=Zero; stripHidden=false;
        if(stripProcess!=null) { stripProcess.Dispose(); stripProcess=null; }
    }
    static AutomationElement VisibleButton(AutomationElement root,string text,bool unique) {
        var query=new AndCondition(new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button),
            new PropertyCondition(AutomationElement.NameProperty,text));
        AutomationElement found=null;
        foreach(AutomationElement item in root.FindAll(TreeScope.Descendants,query)) {
            if (!item.Current.IsEnabled || item.Current.IsOffscreen) continue;
            if (found!=null) return unique ? null : found;
            found=item;
        }
        return found;
    }
    void ActivateOfficialMarket() {
        if (closingSuite || OfficialMarket()!=Zero || !IsWindowEnabled(target) || DateTime.UtcNow<nextMarketProbe ||
            (openMarketTask!=null && !openMarketTask.IsCompleted)) return;
        nextMarketProbe=DateTime.UtcNow.AddSeconds(3);
        var shell=target;
        openMarketTask=Task.Run(delegate {
            try {
                var root=AutomationElement.FromHandle(shell);
                var button=VisibleButton(root,"\u884c\u60c5",true);
                shellLogin=VisibleButton(root,"\u767b\u5f55",false)!=null;
                if (shellLogin || button==null || VisibleButton(root,"\u65b0\u5bf9\u8bdd",false)==null) return;
                object invoke;
                if (button.TryGetCurrentPattern(InvokePattern.Pattern,out invoke) && !closingSuite && !disposed &&
                    IsAttached(shell) && IsWindowVisible(shell) && IsWindowEnabled(shell) && OfficialMarket()==Zero)
                    ((InvokePattern)invoke).Invoke();
            } catch (ElementNotAvailableException) {} catch (InvalidOperationException) {} catch (COMException) {}
        });
    }
    bool RequestOfficialClose() {
        if (!Running(targetProcess) && !Running(companionProcess)) return true;
        closingSuite=true;
        if (fixedDialog && Belongs(target,targetPid) && IsAttached(target) && IsWindowEnabled(target)) {
            PostMessage(target,CloseMessage,Zero,Zero);
            if (WaitForSingleObject(targetProcess,1500)!=0) return false;
        }
        if (Running(companionProcess)) {
            VerifyCompanion();
            bool requested=false;
            Invoke(delegate {
                var shell=Belongs(target,companionPid) ? target : FindOfficialShell(true);
                if (shell==Zero || !IsWindowEnabled(shell)) return;
                if (shell==target && mounted) {
                    if (!IsAttached(shell)) return;
                    RestoreOfficialSlot(true); // leave any vendor quit confirmation usable
                }
                requested=PostMessage(shell,CloseMessage,Zero,Zero);
            });
            if (!requested || WaitForSingleObject(companionProcess,1500)!=0) return false;
        }
        if (!Running(targetProcess) || WaitForSingleObject(targetProcess,800)==0) return true;
        // Some releases retire Lumi before the market. Only address an exact remaining
        // product-titled top-level window in the pinned market process.
        var pending=new List<IntPtr>();
        using(var proc=Process.GetProcessById(targetPid)) foreach(ProcessThread thread in proc.Threads)
            using(thread) EnumThreadWindows((uint)thread.Id,delegate(IntPtr h,IntPtr arg){
                if (Belongs(h,targetPid) && GetWindow(h,4)==Zero && IsMarketWindow(h) && IsWindowEnabled(h)) pending.Add(h);
                return true;
            },Zero);
        if (pending.Count==1) PostMessage(pending[0],CloseMessage,Zero,Zero);
        return WaitForSingleObject(targetProcess,1000)==0;
    }
}
