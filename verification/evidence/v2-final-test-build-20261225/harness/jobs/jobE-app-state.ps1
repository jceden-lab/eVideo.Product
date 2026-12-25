. 'C:\EVInput\scripts\guest-lib.ps1'
"=== procs ==="
Get-Process | Where-Object { $_.Name -match 'eVideo|msedgewebview2|startupLauncher|launcher|bun' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== windows ==="
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== app.log tail ==="
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
if (Test-Path $log) { Get-Content $log -Tail 25 -Encoding UTF8 } else { "no app.log at $log"; Get-ChildItem "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable" -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object FullName | Out-String }
