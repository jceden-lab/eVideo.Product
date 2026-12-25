# JOB02: persist NODE_USE_SYSTEM_CA=1 as a USER variable inside the isolated client only, then
# re-check name resolution / TCP reachability of the host LAN licence service from the guest.
Say 'JOB02 user env var + connectivity: begin'
$names = @('NODE_USE_SYSTEM_CA', 'NODE_EXTRA_CA_CERTS', 'NODE_TLS_REJECT_UNAUTHORIZED', 'SSL_CERT_FILE', 'EV_LICENSE_SERVICE_URL')
$beforeUser = [ordered]@{}
$beforeMachine = [ordered]@{}
foreach ($n in $names) { $beforeUser[$n] = [Environment]::GetEnvironmentVariable($n, 'User'); $beforeMachine[$n] = [Environment]::GetEnvironmentVariable($n, 'Machine') }
Say ("before: user NODE_USE_SYSTEM_CA=" + $(if ($null -eq $beforeUser.NODE_USE_SYSTEM_CA) { '<unset>' } else { $beforeUser.NODE_USE_SYSTEM_CA }) + " machine=" + $(if ($null -eq $beforeMachine.NODE_USE_SYSTEM_CA) { '<unset>' } else { $beforeMachine.NODE_USE_SYSTEM_CA }))

$setError = $null
try { [Environment]::SetEnvironmentVariable('NODE_USE_SYSTEM_CA', '1', 'User') } catch { $setError = $_.Exception.Message }
$regPath = 'HKCU:\Environment'
$regVal = (Get-ItemProperty -Path $regPath -Name 'NODE_USE_SYSTEM_CA' -ErrorAction SilentlyContinue).NODE_USE_SYSTEM_CA
$machineRegPath = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment'
$machineRegVal = (Get-ItemProperty -Path $machineRegPath -Name 'NODE_USE_SYSTEM_CA' -ErrorAction SilentlyContinue).NODE_USE_SYSTEM_CA
Say ("after: HKCU\Environment NODE_USE_SYSTEM_CA='" + $regVal + "' machineReg=" + $(if ($null -eq $machineRegVal) { '<unset>' } else { $machineRegVal }) + " setError=" + $setError)

$fresh = New-FreshEnv @{ } @()
$child = Invoke-WithEnv 'cmd.exe' '/c echo NODE_USE_SYSTEM_CA=%NODE_USE_SYSTEM_CA%' $fresh 20
Say ("fresh child env: " + $child.stdout.Trim())

$tcpOk = $false; $tcpMs = $null
$sw = [Diagnostics.Stopwatch]::StartNew()
try {
  $client = New-Object System.Net.Sockets.TcpClient
  $iar = $client.BeginConnect('192.168.2.90', 8443, $null, $null)
  $tcpOk = $iar.AsyncWaitHandle.WaitOne(8000)
  if ($tcpOk) { $client.EndConnect($iar) }
  $client.Close()
} catch { $tcpOk = $false }
$sw.Stop(); $tcpMs = [math]::Round($sw.Elapsed.TotalMilliseconds)
$dnsLiteral = @()
try { $dnsLiteral = @([System.Net.Dns]::GetHostAddresses('192.168.2.90') | ForEach-Object { $_.IPAddressToString }) } catch { $dnsLiteral = @('error: ' + $_.Exception.Message) }
$dnsPtr = @()
try { $dnsPtr = @(Resolve-DnsName -Name '192.168.2.90' -ErrorAction Stop | ForEach-Object { [string]$_.QueryType + ':' + [string]$_.NameHost }) } catch { $dnsPtr = @('error: ' + $_.Exception.Message) }

$result = [ordered]@{
  capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  operation = 'set user-scope environment variable NODE_USE_SYSTEM_CA=1 inside the disposable guest only'
  beforeUserScope = $beforeUser
  beforeMachineScope = $beforeMachine
  setError = $setError
  afterRegistry = [ordered]@{
    hkcuEnvironmentValue = $regVal
    hkcuEnvironmentValueNames = @((Get-Item -Path $regPath).Property | Sort-Object)
    hklmMachineEnvironmentValue = $machineRegVal
  }
  afterUserScopeReadBack = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'User')
  afterMachineScopeReadBack = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'Machine')
  freshChildProcessSees = $child.stdout.Trim()
  otherTlsVarsStillUnset = [ordered]@{
    NODE_EXTRA_CA_CERTS = [Environment]::GetEnvironmentVariable('NODE_EXTRA_CA_CERTS', 'User')
    NODE_TLS_REJECT_UNAUTHORIZED = [Environment]::GetEnvironmentVariable('NODE_TLS_REJECT_UNAUTHORIZED', 'User')
    SSL_CERT_FILE = [Environment]::GetEnvironmentVariable('SSL_CERT_FILE', 'User')
    EV_LICENSE_SERVICE_URL = [Environment]::GetEnvironmentVariable('EV_LICENSE_SERVICE_URL', 'User')
  }
  connectivity = [ordered]@{ dnsLiteral192_168_2_90 = $dnsLiteral; dnsPtrLookup = $dnsPtr; tcpConnect192_168_2_90_8443 = $tcpOk; tcpConnectElapsedMs = $tcpMs }
}
SaveJson '02-user-env-and-connectivity.json' $result
Say ("user scope readback=" + $result.afterUserScopeReadBack + " machine scope readback=" + $(if ($null -eq $result.afterMachineScopeReadBack) { '<unset>' } else { $result.afterMachineScopeReadBack }))
Say ("connectivity: tcp8443=" + $tcpOk + " (" + $tcpMs + "ms) dnsLiteral=" + ($dnsLiteral -join ',') + " ptr=" + ($dnsPtr -join ','))
Say 'JOB02 DONE'
