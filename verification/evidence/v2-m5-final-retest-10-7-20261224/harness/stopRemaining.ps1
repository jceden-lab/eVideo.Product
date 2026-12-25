$ErrorActionPreference = "Stop"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$stopped = New-Object System.Collections.ArrayList
$procs = @(Get-CimInstance Win32_Process | Where-Object {
  ($_.ExecutablePath -and $_.ExecutablePath -like "*dev-win-x64*") -or
  ($_.CommandLine -and $_.CommandLine -like "*v2-m5-final-retest-10-7-20261224*")
})
foreach ($proc in $procs) {
  try {
    & taskkill.exe /F /T /PID $proc.ProcessId 2>$null | Out-Null
    [void]$stopped.Add("$($proc.ProcessId):$($proc.Name)")
  } catch { }
}
"stopped=$($stopped -join ',')"
