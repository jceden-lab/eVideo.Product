. 'C:\EVInput\scripts\guest-lib.ps1'
Add-Type @"
using System; using System.Runtime.InteropServices;
public class EvMsg { [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); }
"@
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if ($dlg) { [EvMsg]::PostMessage([IntPtr]$dlg.hwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null; "posted WM_CLOSE to picker $($dlg.hwnd)"; Start-Sleep -Seconds 3 }
"windows now:"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
