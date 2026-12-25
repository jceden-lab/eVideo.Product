# EVIDEO-V2-R4 secondary in-guest job agent (same disposable sandbox).
# Used only because the first agent instance blocked on a file read while the installer held
# a diagnostic log open. Separate control/output channel: job2.ps1 / job2.out / agent-status2.txt
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$out = 'C:\EVOutput'
$ctl = 'C:\EVControl'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$status = Join-Path $out 'agent-status2.txt'
"READY2 $(Get-Date -Format o) user=$(whoami) computer=$env:COMPUTERNAME ps=$($PSVersionTable.PSVersion)" | Set-Content -LiteralPath $status -Encoding UTF8
$last = ''
while ($true) {
  if (Test-Path -LiteralPath (Join-Path $ctl 'shutdown.flag')) { "STOPPED $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8; break }
  $job = Join-Path $ctl 'job2.ps1'
  if (Test-Path -LiteralPath $job) {
    $h = ''
    try { $h = (Get-FileHash -LiteralPath $job -Algorithm SHA256).Hash } catch { $h = '' }
    if ($h -and $h -ne $last) {
      "RUN $h $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      try {
        . 'C:\EVInput\scripts\guest-lib.ps1'
        $res = & $job *>&1
        ($res | Out-String) | Set-Content -LiteralPath (Join-Path $out 'job2.out') -Encoding UTF8
        "DONE $h exit=completed $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      } catch {
        ("EXCEPTION: " + $_.Exception.Message + "`n" + $_.ScriptStackTrace) | Set-Content -LiteralPath (Join-Path $out 'job2.out') -Encoding UTF8
        "DONE $h exit=exception $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      }
      $last = $h
    }
  }
  Start-Sleep -Milliseconds 700
}
