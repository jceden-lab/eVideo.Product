. 'C:\EVInput\scripts\guest-lib.ps1'
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
Get-Content -LiteralPath $log -Tail 40 -Encoding UTF8 | ForEach-Object { if ($_.Length -gt 400) { $_.Substring(0,400)+'...' } else { $_ } }
