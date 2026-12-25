# JOB04: T2-06 follow-up. The guest-local hosts entry did not change getaddrinfo results, so the failed
# attempt is recorded and two non-DNS routes to a *name-mismatched* TLS handshake are used instead:
#   (a) curl --resolve <unrelated name>:8443:192.168.2.90 (client-verified name mismatch, -sS keeps the error text)
#   (b) a guest-local loopback relay (netsh portproxy 127.0.0.2:18443 -> 192.168.2.90:8443) so Bun 1.4.4
#       with NODE_USE_SYSTEM_CA=1 completes a real TLS handshake to the service under a host name that is
#       not in the certificate SAN (127.0.0.2 is not listed; only 192.168.2.90 and 127.0.0.1 are).
Say 'JOB04 san mismatch followup: begin'
$mismatchHost = 'evideo-u5l3t2-probe.invalid'
$hostsPath = 'C:\Windows\System32\drivers\etc\hosts'
$hostsText = [IO.File]::ReadAllText($hostsPath)
$probeLines = @($hostsText -split "`r?`n" | Where-Object { $_ -match [regex]::Escape($mismatchHost) })
$dnsAgain = @()
try { $dnsAgain = @([System.Net.Dns]::GetHostAddresses($mismatchHost) | ForEach-Object { $_.IPAddressToString }) } catch { $dnsAgain = @('error: ' + $_.Exception.Message) }
$ping = Invoke-WithEnv 'ping.exe' ('-n 1 -w 1000 ' + $mismatchHost) (New-FreshEnv @{ } @()) 25

# remove the guest-local hosts entry again (restore the pre-change file content)
$reverted = $false
try {
  $lines = @($hostsText -split "`r?`n" | Where-Object { $_ -notmatch [regex]::Escape($mismatchHost) })
  [IO.File]::WriteAllText($hostsPath, ($lines -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
  [void](Invoke-WithEnv 'ipconfig.exe' '/flushdns' (New-FreshEnv @{ } @()) 20)
  $reverted = $true
} catch { $reverted = $false }
$hostsAfterRevert = (Get-FileHash -LiteralPath $hostsPath -Algorithm SHA256).Hash.ToLower()
Say ("hosts lines for probe before revert: " + $probeLines.Count + " reverted=" + $reverted + " hashAfterRevert=" + $hostsAfterRevert)

$fresh = New-FreshEnv @{ } @()
$curlResolve = Invoke-WithEnv 'C:\Windows\System32\curl.exe' ('-sS -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 --ssl-no-revoke --resolve ' + $mismatchHost + ':8443:192.168.2.90 https://' + $mismatchHost + ':8443/api/license/health') $fresh 40
Say ("curl --resolve: exit=" + $curlResolve.exitCode + " stderr=" + ($curlResolve.stderr.Trim() -replace '\s+', ' '))

# guest-local loopback relay: 127.0.0.2:18443 -> 192.168.2.90:8443 (guest-only, removed at the end of this job)
$addOut = Invoke-WithEnv 'netsh.exe' 'interface portproxy add v4tov4 listenaddress=127.0.0.2 listenport=18443 connectaddress=192.168.2.90 connectport=8443' $fresh 20
$showOut = Invoke-WithEnv 'netsh.exe' 'interface portproxy show v4tov4' $fresh 20
Say ("portproxy add exit=" + $addOut.exitCode + " show=" + (($showOut.stdout -replace '\s+', ' ').Trim()))
$relayUrl = 'https://127.0.0.2:18443/api/license/health'
$tcpRelay = $false
try {
  $c = New-Object System.Net.Sockets.TcpClient
  $iar = $c.BeginConnect('127.0.0.2', 18443, $null, $null)
  $tcpRelay = $iar.AsyncWaitHandle.WaitOne(5000); if ($tcpRelay) { $c.EndConnect($iar) }
  $c.Close()
} catch { $tcpRelay = $false }
Say ("relay tcp reachable=" + $tcpRelay)
$envSysCa = New-FreshEnv @{ } @()
$bunArgs = '"C:\EVInput\scripts\bunTrustProbe.ts" "' + $relayUrl + '" "C:\EVInput\certs\ca.pem" "t2-06-bun-san-mismatch-via-guest-relay"'
$bunRes = Invoke-WithEnv 'C:\EVTool\bun.exe' $bunArgs $envSysCa 60
$bunParsed = $null
try { $bunParsed = $bunRes.stdout.Trim() | ConvertFrom-Json } catch { }
Say ("t2-06 bun via relay: exit=" + $bunRes.exitCode + " out=" + $bunRes.stdout.Trim())
# positive control on the same relay path is NOT expected to pass (name is outside SAN); the real-IP
# path (T2-03) already proved the same CA/system trust succeeds for https://192.168.2.90:8443.
$curlRelay = Invoke-WithEnv 'C:\Windows\System32\curl.exe' ('-sS -o - -w "\nHTTP_CODE=%{http_code}" --max-time 15 --ssl-no-revoke ' + $relayUrl) $envSysCa 40
Say ("curl via relay: exit=" + $curlRelay.exitCode + " stderr=" + ($curlRelay.stderr.Trim() -replace '\s+', ' '))
$delOut = Invoke-WithEnv 'netsh.exe' 'interface portproxy delete v4tov4 listenaddress=127.0.0.2 listenport=18443' $envSysCa 20
$showAfter = Invoke-WithEnv 'netsh.exe' 'interface portproxy show all' $envSysCa 20
Say ("portproxy delete exit=" + $delOut.exitCode + " remaining entries: " + (($showAfter.stdout -replace '\s+', ' ').Trim()))

$result = [ordered]@{
  capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  failedHostsAttempt = [ordered]@{ hostsEntryLinesFound = $probeLines; guestGetHostAddressesAfterEntry = $dnsAgain; guestPingOutput = ($ping.stdout.Trim() -replace '\s+', ' '); guestPingExit = $ping.exitCode; conclusion = 'guest-local hosts entry did not affect name resolution for getaddrinfo/bun/ping in this Sandbox build; recorded as a failed method, not a product result' }
  hostsEntryReverted = $reverted
  hostsSha256AfterRevert = $hostsAfterRevert
  curlResolveSanMismatch = [ordered]@{ args = 'curl -sS --ssl-no-revoke --resolve ' + $mismatchHost + ':8443:192.168.2.90 https://' + $mismatchHost + ':8443/api/license/health'; exitCode = $curlResolve.exitCode; stdout = $curlResolve.stdout.Trim(); stderr = ($curlResolve.stderr.Trim() -replace '\s+', ' ') }
  guestLoopbackRelay = [ordered]@{
    purpose = 'deliver a real TLS handshake to the real service under a host name outside the certificate SAN, without DNS and without touching the host'
    addCommand = 'netsh interface portproxy add v4tov4 listenaddress=127.0.0.2 listenport=18443 connectaddress=192.168.2.90 connectport=8443'
    addExitCode = $addOut.exitCode
    showAfterAdd = ($showOut.stdout -replace '\s+', ' ').Trim()
    tcpReachable = $tcpRelay
    bunWithSystemCa = [ordered]@{ exitCode = $bunRes.exitCode; timedOut = $bunRes.timedOut; elapsedMs = $bunRes.elapsedMs; parsed = $bunParsed; rawStdout = $bunRes.stdout.Trim(); stderr = ($bunRes.stderr.Trim() -replace '\s+', ' ') }
    curlWithSystemStore = [ordered]@{ exitCode = $curlRelay.exitCode; stdout = $curlRelay.stdout.Trim(); stderr = ($curlRelay.stderr.Trim() -replace '\s+', ' ') }
    deleteExitCode = $delOut.exitCode
    remainingPortproxyEntries = ($showAfter.stdout -replace '\s+', ' ').Trim()
  }
}
SaveJson '04-san-mismatch-followup.json' $result
Say 'JOB04 DONE'
