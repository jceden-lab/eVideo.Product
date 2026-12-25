# JOB06: repeats a real admin API request from the guest for ~24 s while the host samples the
# licence service TCP table. Bun 1.4.4 + persisted user variable NODE_USE_SYSTEM_CA=1.
Say 'JOB06 admin repeat for peer sampling: begin'
$fresh = New-FreshEnv @{ } @()
$args = '"C:\EVInput\scripts\adminRepeatProbe.ts" "https://192.168.2.90:8443" 30 800'
$r = Invoke-WithEnv 'C:\EVTool\bun.exe' $args $fresh 120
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
SaveJson '06-admin-repeat-peer-sampling.json' $out
if ($parsed) { Say ("repeat probe: count=" + $parsed.count + " buckets=" + ($parsed.statusBuckets | ConvertTo-Json -Compress)) } else { Say ("no JSON; stderr=" + $r.stderr) }
Say 'JOB06 DONE'
