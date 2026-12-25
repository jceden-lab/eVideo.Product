. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job00: read-only inventory of the disposable guest BEFORE any change.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job00 environment inventory start'
$r = [ordered]@{}
$r.schemaVersion = 1
$r.capturedAt = (Get-Date).ToString('o')
$r.timeZone = [TimeZoneInfo]::Local.Id
$r.computer = $env:COMPUTERNAME
$r.user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$r.isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$r.psVersion = $PSVersionTable.PSVersion.ToString()

$os = Get-CimInstance Win32_OperatingSystem
$cv = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$cs = Get-CimInstance Win32_ComputerSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$r.os = @{
  caption = $os.Caption; version = $os.Version; build = $os.BuildNumber; arch = $os.OSArchitecture
  displayVersion = $cv.DisplayVersion; ubr = $cv.UBR; productName = $cv.ProductName
  installationType = $cv.InstallationType
  manufacturer = $cs.Manufacturer; model = $cs.Model
  totalPhysicalMemoryBytes = $cs.TotalPhysicalMemory
  logicalProcessors = $cpu.NumberOfLogicalProcessors
  cpuName = $cpu.Name
}
$r.uac = @{ enableLua = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System').EnableLUA }
$r.dotNet = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' -ErrorAction SilentlyContinue).Release
$r.screen = @{ width = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width; height = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Height }
$r.disk = @(Get-PSDrive -PSProvider FileSystem | ForEach-Object { @{ name = $_.Name; usedGB = [math]::Round($_.Used / 1GB, 2); freeGB = [math]::Round($_.Free / 1GB, 2) } })

$r.network = @{
  ipv4 = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -ne '127.0.0.1' } | ForEach-Object { @{ alias = $_.InterfaceAlias; ip = $_.IPAddress; prefix = $_.PrefixLength; state = "$($_.AddressState)" } })
  routes = @(Get-NetRoute -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.DestinationPrefix -in '0.0.0.0/0','192.168.2.0/24' } | ForEach-Object { @{ dest = $_.DestinationPrefix; nextHop = $_.NextHop; ifIndex = $_.ifIndex } })
  dns = @(Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses } | ForEach-Object { @{ alias = $_.InterfaceAlias; servers = $_.ServerAddresses } })
  adapters = @(Get-NetAdapter | ForEach-Object { @{ name = $_.Name; desc = $_.InterfaceDescription; status = "$($_.Status)"; mac = $_.MacAddress } })
}
$r.firewall = @(Get-NetFirewallProfile | ForEach-Object { @{ name = $_.Name; enabled = $_.Enabled } })

$t = Test-NetConnection -ComputerName 192.168.2.90 -Port 8443 -InformationLevel Detailed -WarningAction SilentlyContinue
$r.licenceServiceTcp = @{ tcpTestSucceeded = $t.TcpTestSucceeded; pingSucceeded = $t.PingSucceeded; sourceAddress = $t.SourceAddress; remoteAddress = $t.RemoteAddress }
try { $h = Invoke-WebRequest -Uri 'https://192.168.2.90:8443/api/license/health' -UseBasicParsing -TimeoutSec 15; $r.httpsHealthWithoutCa = @{ ok = $true; status = [int]$h.StatusCode; body = $h.Content } }
catch { $r.httpsHealthWithoutCa = @{ ok = $false; error = $_.Exception.Message } }

# WebView2 runtime BEFORE the installer runs.
$wvKeys = @()
foreach ($k in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')) {
  $v = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
  if ($v) { $wvKeys += @{ key = $k; pv = $v.pv; name = $v.name } }
}
$wvDir = 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application'
$r.webView2Before = @{
  registryClients = $wvKeys
  applicationDirExists = (Test-Path -LiteralPath $wvDir)
  versions = @(Get-ChildItem -LiteralPath $wvDir -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  msedgeWebView2Exe = @(Get-ChildItem -LiteralPath $wvDir -Recurse -Filter msedgewebview2.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName)
}

# Development tooling that must not influence the test.
$tools = @{}
foreach ($n in @('bun','node','npm','git','python','python3','deno','curl','certutil','msedge')) {
  $c = Get-Command $n -ErrorAction SilentlyContinue | Select-Object -First 1
  $tools[$n] = if ($c) { $c.Source } else { $null }
}
$r.devToolsOnPath = $tools
$r.hostIdentityPaths = @{
  'E:\Project_ED' = (Test-Path -LiteralPath 'E:\Project_ED')
  'C:\Users\love_' = (Test-Path -LiteralPath 'C:\Users\love_')
  'C:\ProgramData\eVideo' = (Test-Path -LiteralPath 'C:\ProgramData\eVideo')
  'driveE' = (Test-Path -LiteralPath 'E:\')
  'localAppDataEVideoV2' = (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'eVideoV2'))
  'localAppDataV2Install' = (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2'))
}

$r.mappedInputs = @{
  scripts = @(Get-ChildItem -LiteralPath 'C:\EVInput\scripts' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  artifacts = @(Get-ChildItem -LiteralPath 'C:\EVInput\artifacts' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length)" })
  ca = @(Get-ChildItem -LiteralPath 'C:\EVInput\ca' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length)" })
  outputRoot = @(Get-ChildItem -LiteralPath 'C:\EVOutput' -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
}

$installer = 'C:\EVInput\artifacts\eVideo-V2-Setup-2.0.0-Offline.exe'
if (Test-Path -LiteralPath $installer) {
  $fi = Get-Item -LiteralPath $installer
  $r.installer = @{
    path = $installer; bytes = $fi.Length
    sha256 = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLower()
    versionInfo = @{ fileVersion = $fi.VersionInfo.FileVersion; productVersion = $fi.VersionInfo.ProductVersion; productName = $fi.VersionInfo.ProductName; companyName = $fi.VersionInfo.CompanyName; fileDescription = $fi.VersionInfo.FileDescription }
  }
}

$caFile = 'C:\EVInput\ca\ca.pem'
if (Test-Path -LiteralPath $caFile) {
  $cert = New-Object Security.Cryptography.X509Certificates.X509Certificate2($caFile)
  $r.caInput = @{
    sha256 = (Get-FileHash -LiteralPath $caFile -Algorithm SHA256).Hash.ToLower()
    hasPrivateKey = $cert.HasPrivateKey; subject = $cert.Subject; issuer = $cert.Issuer
    thumbprintSha1 = $cert.Thumbprint
    notBefore = $cert.NotBefore.ToUniversalTime().ToString('o'); notAfter = $cert.NotAfter.ToUniversalTime().ToString('o')
  }
}

$stores = @{}
foreach ($storeName in @('Root','My','CA')) {
  foreach ($loc in @('CurrentUser','LocalMachine')) {
    $s = New-Object Security.Cryptography.X509Certificates.X509Store($storeName, $loc)
    $s.Open('ReadOnly'); $stores["$loc\$storeName"] = $s.Certificates.Count; $s.Close()
  }
}
$r.certificateStoresBefore = $stores
$r.envBefore = @{
  NODE_USE_SYSTEM_CA_user = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA','User')
  NODE_USE_SYSTEM_CA_machine = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA','Machine')
  NODE_USE_SYSTEM_CA_process = $env:NODE_USE_SYSTEM_CA
  NODE_EXTRA_CA_CERTS = [Environment]::GetEnvironmentVariable('NODE_EXTRA_CA_CERTS','User')
  EV_LICENSE_SERVICE_URL = [Environment]::GetEnvironmentVariable('EV_LICENSE_SERVICE_URL','User')
}
$r.processes = @(Get-Process | Sort-Object Name | ForEach-Object { $_.Name } | Select-Object -Unique)

Save-EvJson $r '00-guest-environment.json' | Out-Null
Write-EvLog 'job00 done'
