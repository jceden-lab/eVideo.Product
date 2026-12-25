. 'C:\EVInput\scripts\guest-lib.ps1'
# Bring the native picker to the foreground (topmost) so its state can be inspected/captured.
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹|Select Folder' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; exit }
[void][EvNative]::SetWindowPos([IntPtr]$dlg.hwnd, [IntPtr](-1), 0, 0, 760, 480, 0x0040)
[void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd)
Start-Sleep -Milliseconds 800
"brought to front hwnd=$($dlg.hwnd)"
