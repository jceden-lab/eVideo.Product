. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job18: guest-only remediation attempt 2.
# EdgeUpdate (SYSTEM, session 0) downloaded the official WebView2 159.0.4402.78 payload but its
# child installer returned code 11 (cannot create temp dir) in the sandbox session-0 context.
# Run the very same Microsoft-signed payload in the interactive admin session instead.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job18 run cached official WebView2 installer in interactive session'
$candidates = @(
  'C:\Program Files (x86)\Microsoft\EdgeUpdate\Download\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}\159.0.4402.78\MicrosoftEdge_X64_159.0.4402.78.exe'
)
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o'); attempts = @() }
foreach ($exe in $candidates) {
  if (-not (Test-Path -LiteralPath $exe)) { $r.attempts += @{ exe = $exe; skipped = 'missing' }; continue }
  $sig = Get-AuthenticodeSignature -LiteralPath $exe
  $fi = Get-Item -LiteralPath $exe
  $entry = [ordered]@{ exe = $exe; bytes = $fi.Length; version = $fi.VersionInfo.FileVersion; signature = "$($sig.Status)"; signer = $sig.SignerCertificate.Subject }
  $started = Get-Date
  $p = Start-Process -FilePath $exe -ArgumentList '--msedgewebview','--verbose-logging','--do-not-launch-msedge','--system-level' -PassThru -Wait
  $entry.exitCode = $p.ExitCode
  $entry.durationSeconds = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
  Write-EvLog "ran $([IO.Path]::GetFileName($exe)) exit=$($p.ExitCode) dur=$($entry.durationSeconds)s"
  Start-Sleep -Seconds 6
  $pv = (Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue).pv
  $entry.pvAfter = $pv
  $r.attempts += $entry
  if ($pv -and $pv -ne '158.0.4370.45') { break }
}
$r.finalFolders = @(Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application' -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
$r.finalPv = (Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue).pv
Save-EvJson $r '18-cached-webview2-installer.json' | Out-Null
Write-EvLog "job18 done finalPv=$($r.finalPv)"
