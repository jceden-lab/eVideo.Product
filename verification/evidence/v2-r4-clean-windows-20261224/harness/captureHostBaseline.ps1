# EVIDEO-V2-R4 host protection baseline (read-only snapshot of the owner host).
# Captures identity/health of the protected authorisation service and loopback service,
# network + DHCP lease, firewall state, trust stores, env vars, git state and artifact hash.
# It never reads credentials, tokens, private keys or licence database rows.
param(
  [Parameter(Mandatory=$true)][ValidateSet('before','after')][string]$Label,
  [Parameter(Mandatory=$true)][string]$OutFile,
  [Parameter(Mandatory=$true)][string]$CaFile,
  [Parameter(Mandatory=$true)][string]$InstallerPath
)
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'

function Get-ProcInfo([int]$procId) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction SilentlyContinue
  if (-not $p) { return @{ pid = $procId; present = $false } }
  $created = $null
  try { $created = ([Management.ManagementDateTimeConverter]::ToDateTime([string]$p.CreationDate)).ToString('o') }
  catch { try { $created = ([datetime]$p.CreationDate).ToString('o') } catch { $created = [string]$p.CreationDate } }
  return @{
    pid = $procId; present = $true; name = $p.Name; parentPid = $p.ParentProcessId
    creationDate = $created
    executablePath = $p.ExecutablePath; commandLine = $p.CommandLine
  }
}

$result = [ordered]@{}
$result.schemaVersion = 1
$result.label = $Label
$result.capturedAt = (Get-Date).ToString('o')
$result.computer = $env:COMPUTERNAME
$result.user = [Security.Principal.WindowsIdentity]::GetCurrent().Name

$result.protectedProcesses = @((Get-ProcInfo 9544), (Get-ProcInfo 46032))

$result.listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in 8443, 8092 } |
  Sort-Object LocalPort, LocalAddress |
  ForEach-Object { @{ localAddress = $_.LocalAddress; localPort = $_.LocalPort; owningProcess = $_.OwningProcess } })

$result.health = @{}
foreach ($url in @('https://192.168.2.90:8443/api/license/health', 'http://127.0.0.1:8092/api/license/health')) {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
    $result.health[$url] = @{ ok = $true; status = [int]$r.StatusCode; body = $r.Content }
  } catch {
    $result.health[$url] = @{ ok = $false; error = $_.Exception.Message }
  }
}

# Leaf certificate as served on the LAN listener (public data only).
try {
  $tcp = New-Object Net.Sockets.TcpClient
  $tcp.Connect('192.168.2.90', 8443)
  $ssl = New-Object Net.Security.SslStream($tcp.GetStream(), $false, ({ param($s, $c, $ch, $e) $true }))
  $ssl.AuthenticateAsClient('192.168.2.90')
  $c = New-Object Security.Cryptography.X509Certificates.X509Certificate2($ssl.RemoteCertificate)
  $result.servedLeafCertificate = @{
    subject = $c.Subject; issuer = $c.Issuer
    notBefore = $c.NotBefore.ToUniversalTime().ToString('o'); notAfter = $c.NotAfter.ToUniversalTime().ToString('o')
    thumbprintSha1 = $c.Thumbprint; serialNumber = $c.SerialNumber
    san = ($c.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.17' }).Format($false)
  }
  $ssl.Dispose(); $tcp.Close()
} catch { $result.servedLeafCertificate = @{ error = $_.Exception.Message } }

# Owner CA public certificate (public data only).
try {
  $ca = New-Object Security.Cryptography.X509Certificates.X509Certificate2($CaFile)
  $result.caPublicCertificate = @{
    file = 'sandbox/input/ca/ca.pem'
    fileSha256 = (Get-FileHash -LiteralPath $CaFile -Algorithm SHA256).Hash.ToLower()
    fileBytes = (Get-Item -LiteralPath $CaFile).Length
    hasPrivateKey = $ca.HasPrivateKey
    subject = $ca.Subject; issuer = $ca.Issuer
    notBefore = $ca.NotBefore.ToUniversalTime().ToString('o'); notAfter = $ca.NotAfter.ToUniversalTime().ToString('o')
    thumbprintSha1 = $ca.Thumbprint
  }
} catch { $result.caPublicCertificate = @{ error = $_.Exception.Message } }

$result.network = @{
  ipv4 = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.AddressState -eq 'Preferred' } |
    ForEach-Object { @{ alias = $_.InterfaceAlias; ip = $_.IPAddress; prefix = $_.PrefixLength } })
  defaultRoutes = @(Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
    ForEach-Object { @{ ifIndex = $_.ifIndex; nextHop = $_.NextHop; metric = $_.RouteMetric } })
  dhcp = @(Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=1' -ErrorAction SilentlyContinue |
    ForEach-Object { @{ description = $_.Description; ip = $_.IPAddress; dhcpEnabled = $_.DHCPEnabled;
      leaseObtained = "$($_.DHCPLeaseObtained)"; leaseExpires = "$($_.DHCPLeaseExpires)"; dhcpServer = $_.DHCPServer } })
  dnsServers = @(Get-DnsClientServerAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    ForEach-Object { @{ alias = $_.InterfaceAlias; servers = $_.ServerAddresses } })
  hostsFileSha256 = (Get-FileHash -LiteralPath "$env:SystemRoot\System32\drivers\etc\hosts" -Algorithm SHA256).Hash.ToLower()
}

$result.firewall = @(Get-NetFirewallProfile -ErrorAction SilentlyContinue |
  ForEach-Object { @{ name = $_.Name; enabled = $_.Enabled } })

$result.environment = @{
  userNodeUseSystemCa = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'User')
  machineNodeUseSystemCa = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'Machine')
  userNodeExtraCaCerts = [Environment]::GetEnvironmentVariable('NODE_EXTRA_CA_CERTS', 'User')
  userNodeTlsRejectUnauthorized = [Environment]::GetEnvironmentVariable('NODE_TLS_REJECT_UNAUTHORIZED', 'User')
  userEvLicenseServiceUrl = [Environment]::GetEnvironmentVariable('EV_LICENSE_SERVICE_URL', 'User')
}

$stores = @{}
foreach ($storeName in @('Root', 'My', 'CA')) {
  foreach ($loc in @('CurrentUser', 'LocalMachine')) {
    try {
      $s = New-Object Security.Cryptography.X509Certificates.X509Store($storeName, $loc)
      $s.Open('ReadOnly')
      $stores["$loc\$storeName"] = @{ count = $s.Certificates.Count }
      $s.Close()
    } catch { $stores["$loc\$storeName"] = @{ error = $_.Exception.Message } }
  }
}
$result.certificateStores = $stores

$result.git = @{
  branch = (git rev-parse --abbrev-ref HEAD 2>$null)
  head = (git rev-parse HEAD 2>$null)
  porcelainLines = @(git status --porcelain 2>$null).Count
}

$inst = Get-Item -LiteralPath $InstallerPath -ErrorAction SilentlyContinue
if ($inst) {
  $result.installer = @{
    path = $inst.FullName; bytes = $inst.Length
    sha256 = (Get-FileHash -LiteralPath $inst.FullName -Algorithm SHA256).Hash.ToLower()
    lastWriteTimeUtc = $inst.LastWriteTimeUtc.ToString('o')
  }
}

$wv = Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue
$result.hostWebView2 = @{ version = $wv.pv; name = $wv.name }

$result.hyperV = @{
  vms = @(Get-VM -ErrorAction SilentlyContinue | ForEach-Object { @{ name = $_.Name; state = "$($_.State)"; generation = $_.Generation } })
}
$result.sandboxProcesses = @(Get-Process -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match 'WindowsSandbox|vmwp' } | ForEach-Object { @{ id = $_.Id; name = $_.Name } })

$result.hostAppData = @{
  eVideoV2DataFiles = @(Get-ChildItem -Recurse -File -Force -LiteralPath "$env:LOCALAPPDATA\eVideoV2\data" -ErrorAction SilentlyContinue |
    ForEach-Object { @{ rel = $_.FullName.Substring("$env:LOCALAPPDATA\eVideoV2\data".Length + 1); bytes = $_.Length; lastWrite = $_.LastWriteTimeUtc.ToString('o') } })
  v2InstallDirExists = Test-Path -LiteralPath "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app"
}

$result.tempLeftovers = @(Get-ChildItem -Directory -LiteralPath $env:TEMP -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '^evideo-(t2|r4)' } | ForEach-Object { $_.Name })

($result | ConvertTo-Json -Depth 12) | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output "captured $Label -> $OutFile"
