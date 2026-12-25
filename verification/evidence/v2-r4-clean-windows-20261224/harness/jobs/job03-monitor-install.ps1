. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job03: watch the interactive install; capture guest screenshots + WebView2 diagnostics.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job03 monitor install start'
$duration = 150
$start = Get-Date
$i = 0
$log = @()
while (((Get-Date) - $start).TotalSeconds -lt $duration) {
  $i++
  $shot = ('install-{0:d2}' -f $i)
  Get-EvShot $shot | Out-Null
  $procs = @(Get-Process | Where-Object { $_.Name -match 'eVideo|WebView2|MicrosoftEdge|runtimeDownloader|updateHelper|checkWebView2|bun' } | ForEach-Object { "$($_.Name):$($_.Id):$($_.MainWindowTitle)" })
  $wins = @(Get-EvWindowsBrief | ForEach-Object { "$($_.title)|$($_.cls)|$($_.rect)" })
  $log += [pscustomobject]@{ t = (Get-Date).ToString('HH:mm:ss'); shot = $shot; procs = ($procs -join ' ; '); windows = ($wins -join ' ; ') }
  Write-EvLog ("monitor $shot procs=" + ($procs -join '; '))
  Start-Sleep -Seconds 12
}
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o'); iterations = $log }
$r.webView2CheckLog = if (Test-Path "$env:TEMP\eVideoWebView2Check.log") { Get-Content -Raw "$env:TEMP\eVideoWebView2Check.log" } else { $null }
$r.installFailureLog = if (Test-Path "$env:TEMP\eVideoInstall.log") { Get-Content -Raw "$env:TEMP\eVideoInstall.log" } else { $null }
$r.installedDirExists = Test-Path "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable"
$r.installDirListing = @(Get-ChildItem "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable" -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length)" })
Save-EvJson $r '03-install-monitor.json' | Out-Null
Write-EvLog 'job03 done'
