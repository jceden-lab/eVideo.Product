. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job54: drive the native folder picker from the guest session (foreground + SendKeys).
$path = 'C:\EVProjects\r4-demo-project'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹|Select Folder' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; exit }
"picker hwnd=$($dlg.hwnd) rect=$($dlg.rect)"
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9)
[void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd)
Start-Sleep -Milliseconds 700
[System.Windows.Forms.SendKeys]::SendWait('%d')
Start-Sleep -Milliseconds 600
[System.Windows.Forms.SendKeys]::SendWait('^a')
[System.Windows.Forms.SendKeys]::SendWait($path)
Start-Sleep -Milliseconds 600
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
Start-Sleep -Seconds 3
"--- windows after navigation"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
