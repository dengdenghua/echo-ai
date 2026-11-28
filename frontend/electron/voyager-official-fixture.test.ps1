# Called by the GUI test with its private temporary root and recorded-process cleanup.
$splitRoot = Join-Path $testRoot 'split'
$marketDirectory = New-Item -ItemType Directory -Path (Join-Path $splitRoot 'bin') -Force
$assistantDirectory = New-Item -ItemType Directory -Path (Join-Path $splitRoot 'lumi')
$marketFile = Join-Path $marketDirectory.FullName 'happExe.exe'
$assistantFile = Join-Path $assistantDirectory.FullName 'Lumi.exe'
Add-Type -OutputAssembly $marketFile -OutputType ConsoleApplication -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;
public class SplitFixture {
    delegate IntPtr Callback(IntPtr h,uint msg,IntPtr wp,IntPtr lp);
    static readonly Callback Proc=Dispatch;
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct WindowClass {
        public uint style; public Callback proc; public int a,b;
        public IntPtr instance,icon,cursor,brush; public string menu,name;
    }
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern ushort RegisterClass(ref WindowClass c);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr CreateWindowEx(int ex,string cls,string name,int style,int x,int y,int w,int height,IntPtr parent,IntPtr menu,IntPtr module,IntPtr data);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr DefWindowProc(IntPtr h,uint m,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern void PostQuitMessage(int code);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p,IntPtr prev,string cls,string name);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    static bool shell;
    static IntPtr slot;
    const string MarketClass="HwndWrapper[Echo-Split-Fixture]";
    static IntPtr Dispatch(IntPtr h,uint m,IntPtr w,IntPtr l) {
        if (shell && (m==5 || m==0x10)) {
            var child=slot==IntPtr.Zero ? IntPtr.Zero : FindWindowEx(slot,IntPtr.Zero,MarketClass,null);
            if(child!=IntPtr.Zero) {
                if(m==0x10) PostMessage(child,0x10,IntPtr.Zero,IntPtr.Zero);
                else {
                    int width=(int)(l.ToInt64()&0xffff), height=(int)((l.ToInt64()>>16)&0xffff);
                    SetWindowPos(slot,IntPtr.Zero,65,21,Math.Max(1,width-76),Math.Max(1,height-31),0x14);
                    SetWindowPos(child,IntPtr.Zero,0,0,Math.Max(1,width-76),Math.Max(1,height-31),0x14);
                }
            }
        }
        if(m==2) PostQuitMessage(0);
        return DefWindowProc(h,m,w,l);
    }
    [STAThread] public static void Main(string[] args) {
        SetThreadDpiAwarenessContext(new IntPtr(-4));
        shell=args.Length==0;
        var module=GetModuleHandle(null);
        var c=new WindowClass{proc=Proc,name=shell?"Chrome_WidgetWin_1":MarketClass,instance=module};
        RegisterClass(ref c);
        var h=CreateWindowEx(0,c.name,shell?"\u540c\u82b1\u987aAI":"\u540c\u82b1\u987a\u8fdc\u822a\u7248",
            shell?unchecked((int)0x90000000):0x50000000,shell?-21000:0,shell?-21000:0,
            shell?430:354,shell?320:289,shell?IntPtr.Zero:new IntPtr(long.Parse(args[0])),IntPtr.Zero,module,IntPtr.Zero);
        if(shell) slot=CreateWindowEx(0,"Static","",0x50000000,65,21,354,289,h,IntPtr.Zero,module,IntPtr.Zero);
        Console.WriteLine(h.ToInt64()); if(shell) Console.WriteLine(slot.ToInt64()); Console.Out.Flush();
        Application.Run();
    }
}
'@
Copy-Item -LiteralPath $marketFile -Destination $assistantFile
$assistant = Start-Owned $assistantFile ''
$assistantHwnd = [IntPtr][long](Next-Line $assistant)
$slotHwnd = [IntPtr][long](Next-Line $assistant)
$market = Start-Owned $marketFile $slotHwnd.ToInt64().ToString()
$marketHwnd = [IntPtr][long](Next-Line $market)
$options = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "'+$helper+'" -PrivateExe "'+$marketFile+'" -TargetPid '+$market.Id+
    ' -HostHwnd '+$parentGui.hwnd.ToInt64()+' -HostPid '+$parentGui.process.Id+' -TargetCreatedFileTime '+$market.StartTime.ToUniversalTime().ToFileTimeUtc()+
    ' -LauncherPid '+$PID+' -PrivateLumiPid '+$assistant.Id+' -LumiCreatedFileTime '+$assistant.StartTime.ToUniversalTime().ToFileTimeUtc()
$suite = Start-Owned $shell $options
$mounted = Send-Command $suite mount 260 170
Assert ($mounted.ok -and $mounted.view -eq 'main') 'Could not mount the nested official market.'
Assert ([EchoGuiProbe]::GetParent($marketHwnd) -eq $slotHwnd) 'The host broke the vendor market parent.'
Assert ([EchoGuiProbe]::GetWindow($assistantHwnd,4) -eq [IntPtr]::Zero -and ![EchoGuiProbe]::IsWindowVisible($assistantHwnd)) 'The assistant must remain a hidden unowned original window.'
foreach ($width in @(290,215,285)) {
    Assert ((Send-Command $suite resize $width 180).ok) 'Could not resize the nested market.'
    Start-Sleep -Milliseconds 330
    Assert ([EchoGuiProbe]::FillsBounds($parentGui.hwnd,$marketHwnd,6,9,$width,180)) 'Official market content is outside the native viewport.'
    Assert ([EchoGuiProbe]::FillsBounds($parentGui.hwnd,$slotHwnd,6,9,$width,180)) 'Official assistant chrome is exposed.'
}
Assert ((Send-Command $suite close).ok) 'The official suite did not close normally.'
Assert ($assistant.WaitForExit(2000) -and $market.WaitForExit(2000)) 'A private component remained after normal close.'
'Official shell fixture passed: nested composition, market-only clipping, resize and coordinated close.'
