# Host-side driver: deliver a guest job script to the sandbox control folder and wait for it.
param(
  [Parameter(Mandatory=$true)][string]$JobFile,
  [int]$TimeoutSeconds = 600,
  [int]$JobTimeoutSeconds = 60,
  [switch]$Quiet,
  [int]$Loop = 1
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$ctl = Join-Path $root 'sandbox\control'
$out = Join-Path $root 'sandbox\output'
if ($Loop -eq 2) {
  $statusFile = Join-Path $out 'agent-status2.txt'
  $jobName = 'job2.ps1'
  $outName = 'job2.out'
} else {
  $statusFile = Join-Path $out 'agent-status.txt'
  $jobName = 'job.ps1'
  $outName = 'job.out'
}

$content = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $JobFile).Path, [Text.Encoding]::UTF8)
$seq = (Get-Date).ToString('yyyyMMddHHmmssfff')
$content = "# delivered $seq`r`n" + $content
[IO.File]::WriteAllText((Join-Path $ctl 'job.timeout'), "$JobTimeoutSeconds", [Text.UTF8Encoding]::new($false))
$tmp = Join-Path $ctl ('job.' + $seq + '.tmp')
[IO.File]::WriteAllText($tmp, $content, [Text.UTF8Encoding]::new($true))
$target = Join-Path $ctl $jobName
Move-Item -LiteralPath $tmp -Destination $target -Force
$hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
while ((Get-Date) -lt $deadline) {
  if (Test-Path -LiteralPath $statusFile) {
    $s = Get-Content -Raw -LiteralPath $statusFile
    if ($s -match ("DONE " + $hash + " exit=(\w+)")) {
      $exit = $Matches[1]
      Write-Output "job $([IO.Path]::GetFileName($JobFile)) finished exit=$exit hash=$hash"
      if (-not $Quiet) { Get-Content -Raw -LiteralPath (Join-Path $out $outName) }
      return
    }
  }
  Start-Sleep -Milliseconds 800
}
Write-Output "TIMEOUT waiting for job $JobFile"
if (Test-Path -LiteralPath (Join-Path $out $outName)) { Get-Content -Raw -LiteralPath (Join-Path $out $outName) }
exit 1
