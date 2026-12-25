$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$ev = Join-Path $root "verification\evidence\v2-m5-final-retest-10-7-20261224"
$pidPath = Join-Path $iso "logs\launcher-first.pid"
if (-not (Test-Path -LiteralPath $pidPath)) { throw "Missing launcher-first.pid" }
$launcherPid = [int](Get-Content -Raw -LiteralPath $pidPath).Trim()

function Get-DevProcesses {
  @(Get-CimInstance Win32_Process | Where-Object {
    ($_.ExecutablePath -and $_.ExecutablePath -like "*dev-win-x64*") -or
    ($_.CommandLine -and $_.CommandLine -like "*dev-win-x64*")
  } | ForEach-Object {
    [ordered]@{
      pid = $_.ProcessId
      parentPid = $_.ParentProcessId
      name = $_.Name
      executablePath = $_.ExecutablePath
    }
  })
}

$before = Get-DevProcesses
$startedAt = Get-Date
$output = @()
try {
  $output = @(& taskkill.exe /F /T /PID $launcherPid 2>&1 | ForEach-Object { [string]$_ })
  $exitCode = $LASTEXITCODE
} catch {
  $exitCode = -1
  $output += $_.Exception.Message
}
Start-Sleep -Milliseconds 700

$remaining = Get-DevProcesses
foreach ($proc in $remaining) {
  try {
    $output += @(& taskkill.exe /F /T /PID $proc.pid 2>&1 | ForEach-Object { [string]$_ })
  } catch {
    $output += $_.Exception.Message
  }
}
Start-Sleep -Milliseconds 500
$after = Get-DevProcesses

$record = [ordered]@{
  method = "taskkill.exe /F /T /PID $launcherPid (abnormal process-tree termination, no tour skip/complete/normal-exit flow)"
  startedAt = $startedAt.ToString("o")
  finishedAt = (Get-Date).ToString("o")
  launcherPid = $launcherPid
  taskkillExitCode = $exitCode
  taskkillOutput = $output
  processesBefore = $before
  processesAfter = $after
}
$record | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $ev "data\abnormal-termination.json") -Encoding UTF8
$record | ConvertTo-Json -Depth 8
