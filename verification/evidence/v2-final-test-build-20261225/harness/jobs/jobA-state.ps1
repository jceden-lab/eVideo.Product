. 'C:\EVInput\scripts\guest-lib.ps1'
"=== windows ==="
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== all visible windows (any title) ==="
Get-EvWindows | Where-Object { $_.visible -and $_.title } | Select-Object pid,cls,title,rect | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== procs ==="
Get-Process | Where-Object { $_.Name -match 'eVideo|WebView|Edge|setup|Setup|bun|launcher|runtime|update|check' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== logs ==="
foreach ($n in 'eVideoWebView2Check.log','eVideoInstall.log') { $p = Join-Path $env:TEMP $n; if (Test-Path $p) { "--- $n"; Get-Content -Raw $p } else { "$n missing in $env:TEMP" } }
"=== EVWork ==="
Get-ChildItem 'C:\EVWork' -ErrorAction SilentlyContinue | Select-Object Name,Length | Format-Table -AutoSize | Out-String
