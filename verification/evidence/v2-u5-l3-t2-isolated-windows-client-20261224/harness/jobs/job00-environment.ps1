# JOB00: isolated-client environment snapshot BEFORE any guest change.
Say 'JOB00 environment: begin'
$caThumb = '63654FF4724475C91A783B2D64F110CB42090552'
$os = Get-CimInstance Win32_OperatingSystem
$cs = Get-CimInstance Win32_ComputerSystem

$ipcfg = @()
foreach ($c in @(Get-NetIPConfiguration)) {
  $v4 = @(); $gw = @(); $dns = @()
  if ($c.IPv4Address) { $v4 = @($c.IPv4Address | ForEach-Object { [string]$_.IPAddress }) }
  if ($c.IPv4DefaultGateway) { $gw = @($c.IPv4DefaultGateway | ForEach-Object { [string]$_.NextHop }) }
  if ($c.DNSServer) { foreach ($d in @($c.DNSServer)) { foreach ($a in @($d.ServerAddresses)) { $dns += [string]$a } } }
  $ipcfg += [ordered]@{ interfaceAlias = [string]$c.InterfaceAlias; interfaceDescription = [string]$c.InterfaceDescription; ipv4 = $v4; gateway = $gw; dnsServers = $dns }
}
$profiles = @()
foreach ($p in @(Get-NetConnectionProfile -ErrorAction SilentlyContinue)) { $profiles += [ordered]@{ name = [string]$p.Name; interfaceAlias = [string]$p.InterfaceAlias; networkCategory = [string]$p.NetworkCategory; ipv4Connectivity = [string]$p.IPv4Connectivity } }
$routes = @()
foreach ($r in @(Get-NetRoute -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.DestinationPrefix -eq '0.0.0.0/0' })) { $routes += [ordered]@{ destinationPrefix = [string]$r.DestinationPrefix; nextHop = [string]$r.NextHop; interfaceAlias = [string]$r.InterfaceAlias; routeMetric = [int]$r.RouteMetric } }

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

$dnsResult = @()
try { $dnsResult = @([System.Net.Dns]::GetHostAddresses('192.168.2.90') | ForEach-Object { $_.IPAddressToString }) } catch { $dnsResult = @('error: ' + $_.Exception.Message) }
$dnsNameResult = $null
try { $dnsNameResult = @(Resolve-DnsName -Name '192.168.2.90' -ErrorAction Stop | ForEach-Object { [string]$_.IPAddress }) } catch { $dnsNameResult = @('error: ' + $_.Exception.Message) }
$pingOk = $false
try { $pingOk = [bool](Test-Connection -ComputerName '192.168.2.90' -Count 2 -Quiet -ErrorAction Stop) } catch { $pingOk = $false }

$cuRoot = @(Get-ChildItem Cert:\CurrentUser\Root | ForEach-Object { $_.Thumbprint })
$lmRoot = @(Get-ChildItem Cert:\LocalMachine\Root | ForEach-Object { $_.Thumbprint })

$hostsPath = 'C:\Windows\System32\drivers\etc\hosts'
$hostsText = ''
try { $hostsText = [IO.File]::ReadAllText($hostsPath) } catch { $hostsText = 'unreadable: ' + $_.Exception.Message }

$copySw = [Diagnostics.Stopwatch]::StartNew()
New-Item -ItemType Directory -Path 'C:\EVTool' -Force | Out-Null
Copy-Item -LiteralPath 'C:\EVInput\tool\bun.exe' -Destination 'C:\EVTool\bun.exe' -Force
$copySw.Stop()

$fresh = New-FreshEnv @{ } @()
$bunVer = Invoke-WithEnv 'C:\EVTool\bun.exe' '--version' $fresh 30

$envSnapshot = [ordered]@{
  capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  capturedAtLocal = (Get-Date).ToString('o')
  computerName = $env:COMPUTERNAME
  userName = $env:USERNAME
  whoami = (whoami 2>$null | Out-String).Trim()
  isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  psVersion = [string]$PSVersionTable.PSVersion
  os = [ordered]@{ caption = [string]$os.Caption; version = [string]$os.Version; buildNumber = [string]$os.BuildNumber; osArchitecture = [string]$os.OSArchitecture; productType = $os.ProductType }
  computerSystem = [ordered]@{ manufacturer = [string]$cs.Manufacturer; model = [string]$cs.Model; totalPhysicalMemoryBytes = [int64]$cs.TotalPhysicalMemory; domain = [string]$cs.Domain; partOfDomain = [bool]$cs.PartOfDomain; workgroup = [string]$cs.Workgroup; numLogicalProcessors = [int]$cs.NumberOfLogicalProcessors }
  localUsers = @(Get-ChildItem 'C:\Users' -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
  fileSystemDrives = @(Get-PSDrive -PSProvider FileSystem | ForEach-Object { [ordered]@{ name = $_.Name; root = $_.Root } })
  hostOnlyPathProbes = [ordered]@{
    'E:\Project_ED' = (Test-Path 'E:\Project_ED')
    'C:\Users\love_' = (Test-Path 'C:\Users\love_')
    'C:\ProgramData\eVideo' = (Test-Path 'C:\ProgramData\eVideo')
    'E_is_present' = (Test-Path 'E:\')
  }
  mappedInputExists = [ordered]@{
    'C:\EVInput\scripts\bunTrustProbe.ts' = (Test-Path 'C:\EVInput\scripts\bunTrustProbe.ts')
    'C:\EVInput\certs\ca.pem' = (Test-Path 'C:\EVInput\certs\ca.pem')
    'C:\EVInput\tool\bun.exe' = (Test-Path 'C:\EVInput\tool\bun.exe')
    'C:\EVInput\desktop\licenseClient.ts' = (Test-Path 'C:\EVInput\desktop\licenseClient.ts')
    'C:\EVInput\desktopapp\eVideoV2-dev\bin\launcher.exe' = (Test-Path 'C:\EVInput\desktopapp\eVideoV2-dev\bin\launcher.exe')
  }
  network = [ordered]@{ ipConfiguration = $ipcfg; connectionProfiles = $profiles; defaultRoutes = $routes }
  hostsFileBefore = [ordered]@{ path = $hostsPath; sha256 = (Get-FileHash -LiteralPath $hostsPath -Algorithm SHA256).Hash.ToLower(); text = $hostsText }
  tlsStoresBefore = [ordered]@{ currentUserRootCount = $cuRoot.Count; currentUserRootHasCa = ($cuRoot -contains $caThumb); localMachineRootCount = $lmRoot.Count; localMachineRootHasCa = ($lmRoot -contains $caThumb) }
  tlsEnvBefore = [ordered]@{ user = (Get-TlsEnv (New-FreshEnv @{ } @())).NODE_USE_SYSTEM_CA; userEnvAll = @((Get-RegistryEnv 'User').Keys | Sort-Object); machineEnvAll = @((Get-RegistryEnv 'Machine').Keys | Sort-Object) }
  connectivity = [ordered]@{
    dnsLiteral192_168_2_90 = $dnsResult
    resolveDnsName192_168_2_90 = $dnsNameResult
    tcpConnect192_168_2_90_8443 = $tcpOk
    tcpConnectElapsedMs = $tcpMs
    icmpPingQuiet = $pingOk
  }
  bun = [ordered]@{ localCopyPath = 'C:\EVTool\bun.exe'; localCopyMs = [math]::Round($copySw.Elapsed.TotalMilliseconds); localCopySha256 = (Get-FileHash -LiteralPath 'C:\EVTool\bun.exe' -Algorithm SHA256).Hash.ToLower(); inputSha256 = (Get-FileHash -LiteralPath 'C:\EVInput\tool\bun.exe' -Algorithm SHA256).Hash.ToLower(); versionExit = $bunVer.exitCode; versionStdout = $bunVer.stdout.Trim(); versionStderr = $bunVer.stderr.Trim() }
  caFileOnInput = [ordered]@{ sha256 = (Get-FileHash -LiteralPath 'C:\EVInput\certs\ca.pem' -Algorithm SHA256).Hash.ToLower(); bytes = (Get-Item 'C:\EVInput\certs\ca.pem').Length }
}
SaveJson '00-sandbox-environment.json' $envSnapshot
Say ("computer=" + $env:COMPUTERNAME + " user=" + $env:USERNAME + " os=" + $os.Caption + " " + $os.Version + " build=" + $os.BuildNumber)
Say ("bun=" + $bunVer.stdout.Trim() + " bunCopyMs=" + [math]::Round($copySw.Elapsed.TotalMilliseconds))
Say ("network: tcp8443=" + $tcpOk + " ping=" + $pingOk + " ipcfg=" + (($ipcfg | ForEach-Object { $_.interfaceAlias + '=' + ($_.ipv4 -join ',') + ' gw=' + ($_.gateway -join ',') }) -join ' | '))
Say ("hostOnlyPaths: E:\Project_ED=" + (Test-Path 'E:\Project_ED') + " C:\Users\love_=" + (Test-Path 'C:\Users\love_') + " ProgramData\eVideo=" + (Test-Path 'C:\ProgramData\eVideo'))
Say 'JOB00 DONE'
