. 'C:\EVInput\scripts\guest-lib.ps1'
# Temporarily minimise the app main window so the owned native folder picker is fully visible.
$app = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { [void][EvNative]::ShowWindow([IntPtr]$app.hwnd, 6); "minimized app hwnd=$($app.hwnd)" }
Start-Sleep -Milliseconds 800
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹|Select Folder' } | Select-Object -First 1
if ($dlg) { [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); "picker hwnd=$($dlg.hwnd) rect=$($dlg.rect)" }
