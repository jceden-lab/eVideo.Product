using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace EVideo {
// Relative native opens pin the parent handle: no check-then-reopen by pathname.
internal static class LocalFiles {
    [StructLayout(LayoutKind.Sequential)] struct Unicode { public ushort Size, Max; public IntPtr Text; }
    [StructLayout(LayoutKind.Sequential)] struct Attr { public int Size; public IntPtr Root,Name; public uint Flags; public IntPtr Security,Quality; }
    [StructLayout(LayoutKind.Sequential)] struct Io { public IntPtr Status,Information; }
    [StructLayout(LayoutKind.Sequential)] struct Info { public uint Flags; public System.Runtime.InteropServices.ComTypes.FILETIME Create,Access,Write; public uint Volume,SizeHigh,SizeLow,Links,IndexHigh,IndexLow; }
    [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFile(string name,uint access,uint share,IntPtr sec,uint disposition,uint flags,IntPtr template);
    [DllImport("kernel32",SetLastError=true)] static extern bool GetFileInformationByHandle(SafeFileHandle h,out Info info);
    [DllImport("ntdll")] static extern int NtCreateFile(out SafeFileHandle h,uint access,ref Attr attr,out Io status,IntPtr allocation,uint flags,uint share,uint disposition,uint options,IntPtr ea,uint eaLength);
    static void Check(SafeFileHandle h,bool directory) {
        Info i; if(h==null || h.IsInvalid || !GetFileInformationByHandle(h,out i) || (i.Flags&0x400)!=0 || ((i.Flags&0x10)!=0)!=directory || (!directory && i.Links!=1)) throw new IOException("PROFILE_DENIED");
    }
    static void Name(string s) {
        if(String.IsNullOrEmpty(s) || s=="." || s==".." || s.EndsWith(".") || s.EndsWith(" ") || s.IndexOfAny(Path.GetInvalidFileNameChars())>=0) throw new IOException("PROFILE_DENIED");
    }
    static SafeFileHandle Child(SafeFileHandle parent,string name,bool dir,bool create) {
        Name(name); var u=new Unicode { Size=checked((ushort)(2*name.Length)), Max=checked((ushort)(2*name.Length)), Text=Marshal.StringToHGlobalUni(name) };
        IntPtr str=Marshal.AllocHGlobal(Marshal.SizeOf(typeof(Unicode))); SafeFileHandle h=null;
        try {
            Marshal.StructureToPtr(u,str,false); var a=new Attr { Size=Marshal.SizeOf(typeof(Attr)),Root=parent.DangerousGetHandle(),Name=str,Flags=0x40 };
            Io io; uint rights=dir ? 0x1000a1u : 0xc0100080u; // traverse/read attributes, or read/write; synchronous handles
            int rc=NtCreateFile(out h,rights,ref a,out io,IntPtr.Zero,0,dir?7u:1u,create?3u:1u,0x200000u|0x20u|(dir?1u:0x40u),IntPtr.Zero,0);
            GC.KeepAlive(parent);
            if(rc<0)throw new IOException("PROFILE_DENIED"); Check(h,dir); return h;
        }catch{if(h!=null)h.Dispose();throw;} finally{Marshal.FreeHGlobal(str);Marshal.FreeHGlobal(u.Text);}
    }
    internal static FileStream Open(string trustedBase,string[] dirs,string leaf) {
        string root=Path.GetPathRoot(trustedBase); if(root==null || root.Length!=3 || root[1]!=':' || trustedBase!=Path.GetFullPath(trustedBase))throw new IOException("PROFILE_DENIED");
        SafeFileHandle h=CreateFile(root,0x80,7,IntPtr.Zero,3,0x02200000,IntPtr.Zero);
        try {
            Check(h,true);
            foreach(var part in trustedBase.Substring(3).Split(new[]{'\\'},StringSplitOptions.RemoveEmptyEntries)){var next=Child(h,part,true,false);h.Dispose();h=next;}
            foreach(var part in dirs){var next=Child(h,part,true,true);h.Dispose();h=next;}
            var file=Child(h,leaf,false,true); try{return new FileStream(file,FileAccess.ReadWrite);}catch{file.Dispose();throw;}
        }finally{h.Dispose();}
    }
}
internal enum Notice { ShellOpened,Starting,Connected,HealthFailed,RuntimeExited,StartFailed,Stopping,Stopped,ForceStopped,ShellClosed,DiagnosticsOk }
internal sealed class Profile {
    readonly string root; readonly string[] prefix; internal int PollMs {get; private set;}
    internal Profile(string root,params string[] prefix){this.root=root;this.prefix=prefix;}
    FileStream Open(string area,string leaf){var dirs=new string[prefix.Length+1];prefix.CopyTo(dirs,0);dirs[prefix.Length]=area;return LocalFiles.Open(root,dirs,leaf);}
    internal void Load(){ using(var f=Open("config","shell.conf")){
        if(f.Length==0){var b=Encoding.ASCII.GetBytes("pollMs=1000\n");f.Write(b,0,b.Length);f.Flush(true);f.Position=0;}
        if(f.Length>64)throw new IOException("CONFIG_DENIED");
        string text;using(var r=new StreamReader(f,Encoding.ASCII)){text=r.ReadToEnd().TrimEnd('\r','\n');}
        if(text!="pollMs=500" && text!="pollMs=1000" && text!="pollMs=2000")throw new IOException("CONFIG_DENIED"); PollMs=Int32.Parse(text.Substring(7));
    }}
    internal void Log(Notice n){using(var f=Open("diagnostics","lifecycle.log")){
        if(f.Length>=262144)f.SetLength(0);f.Seek(0,SeekOrigin.End);var b=Encoding.ASCII.GetBytes(DateTime.UtcNow.ToString("o")+" "+n.ToString()+"\n");f.Write(b,0,b.Length);f.Flush();
    }}
}
}
