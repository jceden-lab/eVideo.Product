. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job41: relaunch the installed desktop app from its desktop shortcut (normal user path).
"--- before launch: eVideo-related processes"
Get-Process | Where-Object { $_.Name -match 'eVideo|startupLauncher|launcher|^bun$|msedgewebview2' } | Select-Object Id,Name | Format-Table -AutoSize | Out-String -Width 120 | Write-Output
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'eVideo V2.lnk'
"shortcut exists: $(Test-Path -LiteralPath $lnk)"
& explorer.exe $lnk
Start-Sleep -Seconds 15
"--- after launch"
Get-Process | Where-Object { $_.Name -match 'eVideo|startupLauncher|launcher|^bun$|msedgewebview2' } | Select-Object Id,Name,MainWindowTitle,StartTime | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- app data files (names only)"
Get-ChildItem "$env:LOCALAPPDATA\eVideoV2\data" -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring("$env:LOCALAPPDATA\eVideoV2\data".Length + 1) + "  " + $_.Length }
