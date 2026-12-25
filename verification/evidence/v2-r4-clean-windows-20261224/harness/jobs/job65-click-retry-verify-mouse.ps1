. 'C:\EVInput\scripts\guest-lib.ps1'
$app = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { [void][EvNative]::SetForegroundWindow([IntPtr]$app.hwnd); Start-Sleep -Milliseconds 600 }
[EvNative]::Click(933, 115, 1)
"clicked retry-verify at 933,115"
Start-Sleep -Seconds 8
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
Get-Content -LiteralPath $log -Tail 4 -Encoding UTF8
