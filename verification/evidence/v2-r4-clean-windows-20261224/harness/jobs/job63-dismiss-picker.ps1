. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if ($dlg) { [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 500; [System.Windows.Forms.SendKeys]::SendWait('{ESC}'); Start-Sleep -Seconds 2; "picker dismissed" } else { "no picker" }
