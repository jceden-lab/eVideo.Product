. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker gone"; exit }
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 600
[EvNative]::Click(686, 442, 1)
Start-Sleep -Seconds 3
"after cancel click:"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
if (Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' }) {
  [EvNative]::Click(766, 14, 1)
  Start-Sleep -Seconds 3
  "after X click:"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
}
