. 'C:\EVInput\scripts\guest-lib.ps1'
Get-Process | Where-Object { $_.Name -match 'eVideo|WebView|Edge|setup|bun|launcher|runtime|update|check' } | Select-Object Id,Name,CPU,WorkingSet64,StartTime,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"--- temp dirs"
Get-ChildItem $env:TEMP -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^ns' } | ForEach-Object { $s=(Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; "$($_.Name) files=$((Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue).Count) MB=$([math]::Round($s/1MB,1))" }
"--- install dir"
Test-Path "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable"
Get-ChildItem "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable" -ErrorAction SilentlyContinue | Select-Object Name,Length | Format-Table -AutoSize | Out-String
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
