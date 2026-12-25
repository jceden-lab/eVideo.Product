# Resize the already-running eVideo V2 window so the same real desktop UI can be
# inspected at a narrower window size. Does not move the window off-screen.
param([Parameter(Mandatory=$true)][int]$Width, [Parameter(Mandatory=$true)][int]$Height)
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Win32Resize {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
}
"@
$proc = Get-Process | Where-Object { $_.MainWindowTitle -eq "eVideo V2" } | Select-Object -First 1
if (-not $proc) { throw "eVideo V2 window not found" }
$hwnd = $proc.MainWindowHandle
$rect = New-Object Win32Resize+RECT
[void][Win32Resize]::GetWindowRect($hwnd, [ref]$rect)
$before = "$($rect.Right - $rect.Left)x$($rect.Bottom - $rect.Top) at ($($rect.Left),$($rect.Top))"
[void][Win32Resize]::SetWindowPos($hwnd, [IntPtr]::Zero, $rect.Left, $rect.Top, $Width, $Height, 0x0004)
[void][Win32Resize]::GetWindowRect($hwnd, [ref]$rect)
$after = "$($rect.Right - $rect.Left)x$($rect.Bottom - $rect.Top) at ($($rect.Left),$($rect.Top))"
"window before: $before"
"window after:  $after"
