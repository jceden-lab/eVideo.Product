. 'C:\EVInput\scripts\guest-lib.ps1'
"windows:"; Get-EvWindows | Where-Object { $_.visible -and $_.title } | Select-Object pid,cls,title | Format-Table -AutoSize | Out-String | Write-Output
"certutil:"; Get-Process certutil -ErrorAction SilentlyContinue | Select-Object Id,MainWindowTitle | Format-Table -AutoSize | Out-String | Write-Output
"store count CurrentUser\Root: " + (Get-ChildItem Cert:\CurrentUser\Root | Measure-Object).Count
"userEnv: " + [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA','User')
