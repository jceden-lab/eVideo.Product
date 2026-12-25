. 'C:\EVInput\scripts\guest-lib.ps1'
$dst = 'C:\EVWork\eVideo-V2-Setup-2.0.0-Offline.exe'
$env:NODE_USE_SYSTEM_CA = '1'
"starting $dst"
$p = Start-Process -FilePath $dst -PassThru
"started pid=$($p.Id)"
Start-Sleep -Seconds 8
"hasExited=$($p.HasExited)" + $(if ($p.HasExited) { " exit=$($p.ExitCode)" } else { "" })
"=== procs ==="
Get-Process | Where-Object { $_.Name -match 'eVideo|WebView|Edge|setup|Setup|bun|launcher|runtime|update|check' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== windows ==="
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
"=== logs ==="
foreach ($n in 'eVideoWebView2Check.log','eVideoInstall.log') { $f = Join-Path $env:TEMP $n; if (Test-Path $f) { "--- $n"; Get-Content -Raw $f } else { "$n missing" } }
