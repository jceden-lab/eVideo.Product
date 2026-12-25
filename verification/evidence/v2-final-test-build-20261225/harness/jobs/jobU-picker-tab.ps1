. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker gone"; exit }
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 600
# clear the field: select all + delete, then type the path again
[System.Windows.Forms.SendKeys]::SendWait('^a'); Start-Sleep -Milliseconds 200
[System.Windows.Forms.SendKeys]::SendWait('{DEL}'); Start-Sleep -Milliseconds 200
[System.Windows.Forms.SendKeys]::SendWait('C:\EVProjects\final-demo'); Start-Sleep -Milliseconds 900
Get-EvShot 'picker-retyped' | Out-Null
[System.Windows.Forms.SendKeys]::SendWait('{TAB}'); Start-Sleep -Milliseconds 400
[System.Windows.Forms.SendKeys]::SendWait(' '); Start-Sleep -Seconds 5
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- project dir"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
Get-EvShot 'after-tab-space' | Out-Null
"--- app.log"
Get-Content "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log" -Tail 6 -Encoding UTF8
