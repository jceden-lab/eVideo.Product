. 'C:\EVInput\scripts\guest-lib.ps1'
# Type the project folder into the focused "文件夹:" edit of the native picker and confirm.
$path = 'C:\EVProjects\r4-demo-project'
[System.Windows.Forms.SendKeys]::SendWait($path)
Start-Sleep -Milliseconds 800
[EvNative]::Click(581, 442, 1)
Start-Sleep -Seconds 4
"--- windows after confirm"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { [void][EvNative]::ShowWindow([IntPtr]$app.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$app.hwnd); "restored app hwnd=$($app.hwnd)" }
Start-Sleep -Seconds 5
"--- project folder contents"
Get-ChildItem 'C:\EVProjects\r4-demo-project' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\r4-demo-project'.Length + 1) + "  " + $_.Length }
