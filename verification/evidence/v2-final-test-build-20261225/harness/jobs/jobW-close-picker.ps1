. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if ($dlg) {
  [void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 500
  [System.Windows.Forms.SendKeys]::SendWait('{ESC}'); Start-Sleep -Seconds 3
}
"windows after ESC:"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { [void][EvNative]::ShowWindow([IntPtr]$app.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$app.hwnd) }
Get-EvShot 'final-09-before-exit' | Out-Null
