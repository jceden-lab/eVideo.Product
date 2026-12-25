# Stops only the launcher tree started by startIsolatedDesktop.ps1 and any new process
# from the same V2 dev build output. Never touches the protected license service.
$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-rr30-32-33-pre-release-closure-20261224"
$ev   = Join-Path $root "verification\evidence\v2-rr30-32-33-pre-release-closure-20261224"
$bin  = Join-Path $root "toonflow\build\desktop\products\v2\app\dev-win-x64\eVideoV2-dev\bin"
$pidFile = Join-Path $iso "logs\acceptance-launcher.pid"
if (Test-Path $pidFile) {
  $launcherPid = [int](Get-Content $pidFile -Raw).Trim()
  & taskkill /F /T /PID $launcherPid 2>$null | Out-Null
}
$baseline = @()
$baselineFile = Join-Path $ev "data\desktop-baseline-pids.json"
if (Test-Path $baselineFile) { $baseline = @(Get-Content $baselineFile -Raw | ConvertFrom-Json) }
$remaining = @()
Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$bin*" } | ForEach-Object {
  if ($baseline -notcontains $_.ProcessId) {
    try { & taskkill /F /T /PID $_.ProcessId 2>$null | Out-Null } catch { }
    $remaining += $_.ProcessId
  }
}
Start-Sleep -Milliseconds 500
$left = @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$bin*" -and $baseline -notcontains $_.ProcessId } | Select-Object -ExpandProperty ProcessId)
[ordered]@{ stoppedNewPids = $remaining; remainingNewPids = $left } | ConvertTo-Json | Set-Content (Join-Path $ev "data\desktop-stop-summary.json") -Encoding UTF8
"stopped=$($remaining -join ',') remaining=$($left -join ',')"
