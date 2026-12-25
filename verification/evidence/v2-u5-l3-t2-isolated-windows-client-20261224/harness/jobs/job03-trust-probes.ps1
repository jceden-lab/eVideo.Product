# JOB03: T2-01..T2-06 certificate trust / TLS probes, all executed inside the isolated guest with a
# real Bun 1.4.4 process per case (fresh environment block) plus Schannel curl.exe and .NET controls.
Say 'JOB03 trust probes: begin'
$url = 'https://192.168.2.90:8443/api/license/health'
$ca = 'C:\EVInput\certs\ca.pem'
$untrusted = 'C:\EVInput\certs\untrusted-ca.pem'
$bun = 'C:\EVTool\bun.exe'
$probe = 'C:\EVInput\scripts\bunTrustProbe.ts'
$mismatchHost = 'evideo-u5l3t2-probe.invalid'
$hostsPath = 'C:\Windows\System32\drivers\etc\hosts'

function Invoke-BunProbe([string]$label, [string]$target, [hashtable]$set, [string[]]$remove) {
  $env = New-FreshEnv $set $remove
  $args = '"' + $probe + '" "' + $target + '" "' + $ca + '" "' + $label + '"'
  $r = Invoke-WithEnv $bun $args $env 60
  $parsed = $null
  try { $parsed = $r.stdout.Trim() | ConvertFrom-Json } catch { $parsed = $null }
  return [ordered]@{ label = $label; url = $target; tlsEnvUsed = (Get-TlsEnv $env); exitCode = $r.exitCode; timedOut = $r.timedOut; elapsedMs = $r.elapsedMs; probe = $parsed; rawStdout = $r.stdout.Trim(); stderr = ($r.stderr.Trim() -replace '\s+', ' ') }
}
function Invoke-Curl([string]$label, [string]$argLine) {
  $env = New-FreshEnv @{ } @()
  $r = Invoke-WithEnv 'C:\Windows\System32\curl.exe' $argLine $env 40
  return [ordered]@{ label = $label; args = $argLine; exitCode = $r.exitCode; timedOut = $r.timedOut; elapsedMs = $r.elapsedMs; stdout = $r.stdout.Trim(); stderr = ($r.stderr.Trim() -replace '\s+', ' ') }
}

$results = [ordered]@{ capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o'); bunProbes = @(); curlProbes = @(); dotnetControl = $null; hostsFileChange = $null }

# --- Bun probes against the real LAN service (T2-03, T2-04, T2-05) ---
$results.bunProbes += Invoke-BunProbe 't2-03-bun-with-persisted-user-var' $url @{ } @('NODE_EXTRA_CA_CERTS')
Say ("t2-03 bun system CA: " + ($results.bunProbes[-1].probe | ConvertTo-Json -Compress -Depth 6))
$results.bunProbes += Invoke-BunProbe 't2-04-bun-without-system-ca' $url @{ } @('NODE_USE_SYSTEM_CA', 'NODE_EXTRA_CA_CERTS')
Say ("t2-04 bun no system CA: " + ($results.bunProbes[-1].probe | ConvertTo-Json -Compress -Depth 6))
$results.bunProbes += Invoke-BunProbe 't2-05-bun-wrong-ca-only' $url @{ 'NODE_EXTRA_CA_CERTS' = $untrusted } @('NODE_USE_SYSTEM_CA')
Say ("t2-05 bun wrong CA: " + ($results.bunProbes[-1].probe | ConvertTo-Json -Compress -Depth 6))

# --- Schannel (curl.exe) + .NET controls with the guest system trust store (T2-01, T2-02) ---
$results.curlProbes += Invoke-Curl 't2-01-t2-02-curl-schannel-system-store-no-revoke' ('-s -o - -w "\nHTTP_CODE=%{http_code} VERIFY=%{ssl_verify_result}" --max-time 15 --ssl-no-revoke ' + $url)
Say ("curl schannel system store (revocation check disabled): " + $results.curlProbes[-1].stdout + " | " + $results.curlProbes[-1].stderr)
$results.curlProbes += Invoke-Curl 't2-01-curl-schannel-plain' ('-s -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 ' + $url)
Say ("curl schannel plain: exit=" + $results.curlProbes[-1].exitCode + " | " + $results.curlProbes[-1].stderr)
$results.curlProbes += Invoke-Curl 't2-02-curl-explicit-ca-file' ('-s -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 --ssl-no-revoke --cacert ' + $ca + ' ' + $url)
Say ("curl explicit CA file: " + $results.curlProbes[-1].stdout)
$results.curlProbes += Invoke-Curl 't2-05-curl-wrong-ca' ('-s -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 --ssl-no-revoke --cacert ' + $untrusted + ' ' + $url)
Say ("curl wrong CA: exit=" + $results.curlProbes[-1].exitCode + " | " + $results.curlProbes[-1].stderr)

try {
  $req = [System.Net.HttpWebRequest]::Create($url)
  $req.Timeout = 15000
  $req.KeepAlive = $false
  $resp = $req.GetResponse()
  $sr = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
  $bodyText = $sr.ReadToEnd(); $sr.Close()
  $results.dotnetControl = [ordered]@{ framework = 'System.Net.HttpWebRequest (.NET Framework 4.x, Windows certificate stores)'; url = $url; ok = $true; status = [int]$resp.StatusCode; body = $bodyText.Trim(); error = $null }
  $resp.Close()
} catch {
  $results.dotnetControl = [ordered]@{ framework = 'System.Net.HttpWebRequest (.NET Framework 4.x, Windows certificate stores)'; url = $url; ok = $false; status = $null; body = $null; error = $_.Exception.Message }
}
Say ("dotnet control: " + $results.dotnetControl.ok + " status=" + $results.dotnetControl.status + " err=" + $results.dotnetControl.error)

# --- T2-06: SAN / host-name mismatch (guest-local hosts entry + unrelated DNS name) ---
$hostsBefore = [IO.File]::ReadAllText($hostsPath)
$hostsHashBefore = (Get-FileHash -LiteralPath $hostsPath -Algorithm SHA256).Hash.ToLower()
$added = ($hostsBefore -notmatch [regex]::Escape($mismatchHost))
if ($added) { [IO.File]::AppendAllText($hostsPath, "`r`n192.168.2.90 " + $mismatchHost + "`r`n", (New-Object System.Text.UTF8Encoding($false))) }
$flush = Invoke-WithEnv 'ipconfig.exe' '/flushdns' (New-FreshEnv @{ } @()) 20
$hostsAfter = [IO.File]::ReadAllText($hostsPath)
$results.hostsFileChange = [ordered]@{
  path = $hostsPath
  sha256Before = $hostsHashBefore
  sha256After = (Get-FileHash -LiteralPath $hostsPath -Algorithm SHA256).Hash.ToLower()
  entryAdded = ("192.168.2.90 " + $mismatchHost)
  scope = 'guest-only disposable file inside the Windows Sandbox; never written on the host'
  flushedDns = $flush.stdout.Trim()
}
$resolved = @()
try { $resolved = @([System.Net.Dns]::GetHostAddresses($mismatchHost) | ForEach-Object { $_.IPAddressToString }) } catch { $resolved = @('error: ' + $_.Exception.Message) }
$results.hostsFileChange['guestResolvesMismatchHostTo'] = $resolved
Say ("t2-06 hosts entry added, guest resolves " + $mismatchHost + " -> " + ($resolved -join ','))
$mismatchUrl = 'https://' + $mismatchHost + ':8443/api/license/health'
$results.bunProbes += Invoke-BunProbe 't2-06-bun-hostname-san-mismatch' $mismatchUrl @{ } @('NODE_EXTRA_CA_CERTS')
Say ("t2-06 bun SAN mismatch: " + ($results.bunProbes[-1].probe | ConvertTo-Json -Compress -Depth 6))
$results.curlProbes += Invoke-Curl 't2-06-curl-san-mismatch' ('-s -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 --ssl-no-revoke --resolve ' + $mismatchHost + ':8443:192.168.2.90 https://' + $mismatchHost + ':8443/api/license/health')
Say ("t2-06 curl SAN mismatch: exit=" + $results.curlProbes[-1].exitCode + " | " + $results.curlProbes[-1].stderr)

SaveJson '03-trust-probes.json' $results
Say 'JOB03 DONE'
