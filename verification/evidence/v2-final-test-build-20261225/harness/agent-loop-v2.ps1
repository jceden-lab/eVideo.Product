# EVIDEO-V2-R4 Windows Sandbox in-guest job agent (disposable sandbox only), revision 2.
# Started by the .wsb <LogonCommand>. Each delivered job runs in its own child PowerShell
# process with a hard timeout, so a blocked job can never stall the channel again.
# No credentials are ever written here: the login password is typed through the UI only.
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
      $timeoutSec = 60
      try { if (Test-Path -LiteralPath (Join-Path $ctl 'job.timeout')) { $timeoutSec = [int](Get-Content -Raw -LiteralPath (Join-Path $ctl 'job.timeout')).Trim() } } catch { }
      "RUN $h timeout=${timeoutSec}s $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      $so = Join-Path $ctl 'job.stdout.tmp'
      $se = Join-Path $ctl 'job.stderr.tmp'
      $exit = 'completed'
      try {
        $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',$job) -RedirectStandardOutput $so -RedirectStandardError $se -PassThru -WindowStyle Hidden
        if (-not $p.WaitForExit($timeoutSec * 1000)) {
          try { $p.Kill() } catch { }
          $exit = 'timeout'
        } elseif ($p.ExitCode -ne 0) { $exit = "exitcode$($p.ExitCode)" }
      } catch { $exit = 'launcherror'; ("LAUNCHERROR: " + $_.Exception.Message) | Set-Content -LiteralPath $se -Encoding UTF8 }
      $text = ''
      try { if (Test-Path -LiteralPath $so) { $text += (Get-Content -Raw -LiteralPath $so) } } catch { }
      try { if (Test-Path -LiteralPath $se) { $err = (Get-Content -Raw -LiteralPath $se); if ($err) { $text += "`r`n--- stderr ---`r`n$err" } } } catch { }
      try { [IO.File]::WriteAllText((Join-Path $out 'job.out'), $text, [Text.UTF8Encoding]::new($false)) } catch { }
      "DONE $h exit=$exit $(Get-Date -Format o)" | Add-Content -LiteralPath $status -Encoding UTF8
      $last = $h
    }
  }
  Start-Sleep -Milliseconds 600
}
