. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job11: read-only snapshot of the guest WebView2 runtime state and running processes.
$ErrorActionPreference = 'Continue'
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o') }
$r.registry = @{}
foreach ($k in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}','HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')) {
  $v = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
  $r.registry[$k] = if ($v) { @{ pv = $v.pv; name = $v.name } } else { $null }
}
$dir = 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application'
$r.folders = @(Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
$r.exe = @(Get-ChildItem -LiteralPath $dir -Recurse -Filter msedgewebview2.exe -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName) $($_.VersionInfo.FileVersion)" })
$r.processes = @(Get-Process | Where-Object { $_.Name -match 'eVideo|msedgewebview2|MicrosoftEdge|bun|launcher' } | ForEach-Object { "$($_.Name):$($_.Id):$($_.MainWindowTitle)" })
$r.windows = @(Get-EvWindowsBrief | ForEach-Object { "$($_.title)|$($_.cls)|$($_.pid)|$($_.rect)" })
Save-EvJson $r '11-runtime-probe.json' | Out-Null
Write-Output ($r | ConvertTo-Json -Depth 5 -Compress)
