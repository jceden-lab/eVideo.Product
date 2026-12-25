# EVIDEO-V2-U5-L3-T2 isolated Windows client (Windows Sandbox) in-guest job agent.
# Started by the .wsb <LogonCommand>. Polls the host-mapped control folder for a job script,
# runs it inside the disposable guest, and writes results to the host-mapped output folder.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$out = 'C:\EVOutput'
$ctl = 'C:\EVControl'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$status = Join-Path $out 'agent-status.txt'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
"READY $(Get-Date -Format o) user=$(whoami) computer=$env:COMPUTERNAME admin=$admin ps=$($PSVersionTable.PSVersion)" | Set-Content -LiteralPath $status -Encoding UTF8
$last = ''
while ($true) {
  if (Test-Path -LiteralPath (Join-Path $ctl 'shutdown.flag')) {
    "STOPPED $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
    break
  }
  $job = Join-Path $ctl 'job.ps1'
  if (Test-Path -LiteralPath $job) {
    $h = ''
    try { $h = (Get-FileHash -LiteralPath $job -Algorithm SHA256).Hash } catch { $h = '' }
    if ($h -and $h -ne $last) {
      "RUN $h $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      try {
        $lib = Join-Path $ctl 'lib.ps1'
        if (Test-Path -LiteralPath $lib) { . $lib }
        $res = & $job *>&1
        ($res | Out-String) | Set-Content -LiteralPath (Join-Path $out 'job.out') -Encoding UTF8
        "DONE $h exit=completed $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      } catch {
        ("EXCEPTION: " + $_.Exception.Message + "`n" + $_.ScriptStackTrace) | Set-Content -LiteralPath (Join-Path $out 'job.out') -Encoding UTF8
        "DONE $h exit=exception $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      }
      $last = $h
    }
  }
  Start-Sleep -Milliseconds 700
}
