# JOB05: T2-07 / T2-08 / T2-09 client-side responses, using Bun 1.4.4 in the guest with the persisted
# user variable NODE_USE_SYSTEM_CA=1. Synthetic, non-existent identities only; nothing is created.
Say 'JOB05 business api probes: begin'
$fresh = New-FreshEnv @{ } @()
$args = '"C:\EVInput\scripts\businessApiProbe.ts" "https://192.168.2.90:8443" "t2-07-08-09-guest-bun144"'
$r = Invoke-WithEnv 'C:\EVTool\bun.exe' $args $fresh 90
$parsed = $null
try { $parsed = $r.stdout.Trim() | ConvertFrom-Json } catch { }
$out = [ordered]@{
  capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  executedIn = 'isolated Windows Sandbox guest ' + $env:COMPUTERNAME + ' / ' + $env:USERNAME
  exec = [ordered]@{ exitCode = $r.exitCode; timedOut = $r.timedOut; elapsedMs = $r.elapsedMs; stderr = ($r.stderr.Trim() -replace '\s+', ' ') }
  tlsEnvUsed = (Get-TlsEnv $fresh)
  probe = $parsed
  rawStdout = $r.stdout.Trim()
}
SaveJson '05-business-api-probes.json' $out
if ($parsed) {
  foreach ($item in $parsed.results) { Say ($item.name + " -> status=" + $item.status + " code=" + $item.code + " errorCode=" + $item.errorCode + " networkError=" + $item.networkError) }
} else { Say ("probe did not return JSON; stderr=" + $r.stderr) }
Say 'JOB05 DONE'
