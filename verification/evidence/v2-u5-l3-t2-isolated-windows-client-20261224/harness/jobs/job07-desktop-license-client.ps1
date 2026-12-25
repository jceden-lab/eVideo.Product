# JOB07: T2-10 - run the REAL unmodified Desktop licence client module (licenseClient.ts copied
# verbatim from toonflow/apps/desktop/src/license) inside the isolated guest with Bun 1.4.4 and its
# default global fetch. One pass with the persisted user variable NODE_USE_SYSTEM_CA=1, one without.
Say 'JOB07 desktop license client: begin'
$probe = 'C:\EVInput\scripts\desktopLicenseClientProbe.ts'
$module = 'C:\EVInput\desktop\licenseClient.ts'
$base = 'https://192.168.2.90:8443'
$out = [ordered]@{ capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o'); executedIn = 'isolated Windows Sandbox guest ' + $env:COMPUTERNAME + ' / ' + $env:USERNAME; baseUrl = $base; passes = @() }

$passes = @(
  @{ label = 't2-10-desktop-license-client-with-system-ca'; set = @{ }; remove = @('NODE_EXTRA_CA_CERTS') },
  @{ label = 't2-10-desktop-license-client-without-system-ca'; set = @{ }; remove = @('NODE_USE_SYSTEM_CA', 'NODE_EXTRA_CA_CERTS') }
)
foreach ($p in $passes) {
  $env = New-FreshEnv $p.set $p.remove
  $args = '"' + $probe + '" "' + $base + '" "' + $module + '" "' + $p.label + '"'
  $r = Invoke-WithEnv 'C:\EVTool\bun.exe' $args $env 90
  $parsed = $null
  try { $parsed = $r.stdout.Trim() | ConvertFrom-Json } catch { }
  $out.passes += [ordered]@{ label = $p.label; tlsEnvUsed = (Get-TlsEnv $env); exitCode = $r.exitCode; timedOut = $r.timedOut; elapsedMs = $r.elapsedMs; probe = $parsed; rawStdout = $r.stdout.Trim(); stderr = ($r.stderr.Trim() -replace '\s+', ' ') }
  if ($parsed) {
    Say ($p.label + " verify=" + ($parsed.verifyWithInvalidToken | ConvertTo-Json -Compress -Depth 5))
    Say ($p.label + " login=" + ($parsed.loginWithNonexistentAccount | ConvertTo-Json -Compress -Depth 5))
    Say ($p.label + " listDevices=" + ($parsed.listDevicesWithInvalidToken | ConvertTo-Json -Compress -Depth 5))
  } else { Say ($p.label + " no JSON; stderr=" + $r.stderr) }
}
SaveJson '07-desktop-license-client-probe.json' $out
Say 'JOB07 DONE'
