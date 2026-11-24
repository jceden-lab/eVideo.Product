using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Collections.Generic;
// Only operates on the window for a test-owned PID. Child lookup is scoped to that form.
public static class WindowProbe {
 delegate bool EnumProc(IntPtr h,IntPtr l);
 [DllImport("user32")]static extern bool EnumWindows(EnumProc cb,IntPtr l);
 [DllImport("user32")]static extern bool EnumChildWindows(IntPtr p,EnumProc cb,IntPtr l);
 [DllImport("user32")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int size);
 [DllImport("user32",CharSet=CharSet.Unicode,EntryPoint="SendMessageTimeoutW")]static extern IntPtr ReadText(IntPtr h,uint msg,IntPtr w,StringBuilder buffer,uint flags,uint ms,out IntPtr result);
 [DllImport("user32")]static extern bool PostMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
 [DllImport("user32")]public static extern bool IsWindowVisible(IntPtr h);
 public static string Title(IntPtr h){var s=new StringBuilder(256);GetWindowText(h,s,s.Capacity);return s.ToString();}
 public static IntPtr Find(int pid){IntPtr found=IntPtr.Zero;EnumWindows(delegate(IntPtr h,IntPtr l){uint id;GetWindowThreadProcessId(h,out id);if(id==pid&&Title(h).StartsWith("eVideo Local Alpha | ")){found=h;return false;}return true;},IntPtr.Zero);return found;}
 public static bool Click(IntPtr form,string name){IntPtr found=IntPtr.Zero;EnumChildWindows(form,delegate(IntPtr h,IntPtr l){var s=new StringBuilder(100);IntPtr r;ReadText(h,0x000D,(IntPtr)s.Capacity,s,2,500,out r);if(s.ToString()==name){found=h;return false;}return true;},IntPtr.Zero);return found!=IntPtr.Zero&&PostMessage(found,0x00F5,IntPtr.Zero,IntPtr.Zero);}
 public static bool Close(IntPtr form){return PostMessage(form,0x0010,IntPtr.Zero,IntPtr.Zero);}
}
