. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if ($dlg) { [void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 500; "foreground picker $($dlg.hwnd) rect=$($dlg.rect)" }
$p = Get-EvShot 'picker-view'
"saved: $p"
