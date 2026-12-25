$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$out = 'C:\EVOutput'
$ctl = 'C:\EVControl'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$status = Join-Path $out 'agent-status.txt'
"READY $(Get-Date -Format o) user=$(whoami) admin=$(([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))" | Set-Content -LiteralPath $status -Encoding UTF8
$last = ''
while ($true) {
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
