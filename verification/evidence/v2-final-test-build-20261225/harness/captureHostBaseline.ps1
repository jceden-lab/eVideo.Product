param([Parameter(Mandatory=$true)][string]$OutputPath, [Parameter(Mandatory=$true)][string]$RepoRoot)
$ErrorActionPreference = 'Stop'
function Sha256([string]$p) { if (Test-Path -LiteralPath $p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() } else { $null } }
function HashText([string]$t) { $sha=[System.Security.Cryptography.SHA256]::Create(); ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($t)) | ForEach-Object { $_.ToString('x2') }) -join '' }

Push-Location $RepoRoot
try {
  $gitBranch = (git branch --show-current).Trim()
  $gitHead = (git rev-parse HEAD).Trim()
  $porcelain = @(git status --porcelain=v1)
  $tracked = @($porcelain | Where-Object { $_ -match '^ M|^M ' }).Count
  $untracked = @($porcelain | Where-Object { $_ -match '^\?\?' }).Count
  $staged = @($porcelain | Where-Object { $_ -match '^[MADRC]' }).Count
} finally { Pop-Location }

$services = @()
foreach ($pidValue in 9544, 46032) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$pidValue" -ErrorAction SilentlyContinue
  $listener = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object OwningProcess -eq $pidValue | Select-Object -First 1
  $services += [ordered]@{
    pid = $pidValue
    alive = [bool]$p
    startTime = if ($p) { $p.CreationDate.ToString('o') } else { $null }
    executable = if ($p) { $p.ExecutablePath } else { $null }
    listener = if ($listener) { "$($listener.LocalAddress):$($listener.LocalPort)" } else { $null }
  }
}
$health = [ordered]@{}
try { $r = Invoke-WebRequest -Uri 'https://192.168.2.90:8443/api/license/health' -SkipCertificateCheck -TimeoutSec 8 -UseBasicParsing; $health.https8443 = [int]$r.StatusCode } catch { $health.https8443 = "ERR:$($_.Exception.Message)" }
try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8092/api/license/health' -TimeoutSec 8 -UseBasicParsing; $health.loopback8092 = [int]$r.StatusCode } catch { $health.loopback8092 = "ERR:$($_.Exception.Message)" }

$installer = Join-Path $RepoRoot 'out\u5l4FinalBuild\run-20261224-165922\artifacts\v2\eVideo-V2-Setup-2.0.0-Offline.exe'
$installerInfo = if (Test-Path -LiteralPath $installer) {
  $fi = Get-Item -LiteralPath $installer
  [ordered]@{ path = 'out/u5l4FinalBuild/run-20261224-165922/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe'; bytes = $fi.Length; sha256 = (Sha256 $installer); lastWriteTime = $fi.LastWriteTime.ToString('o') }
} else { $null }

$sandboxFeature = try { (Get-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -ErrorAction Stop).State.ToString() } catch { "ERR:$($_.Exception.Message)" }
$vms = @(); try { $vms = @(Get-VM -ErrorAction Stop | ForEach-Object { [ordered]@{ name = $_.Name; state = $_.State.ToString() } }) } catch {}

$route = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.NextHop)|$($_.InterfaceIndex)|$($_.RouteMetric)" })
$dns = @(Get-DnsClientServerAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.ServerAddresses } | ForEach-Object { "$($_.InterfaceIndex)=$($_.ServerAddresses -join ',')" })
$hostsPath = Join-Path $env:WINDIR 'System32\drivers\etc\hosts'
$firewall = @(Get-NetFirewallProfile -ErrorAction SilentlyContinue | ForEach-Object { [ordered]@{ name = $_.Name; enabled = $_.Enabled.ToString() } })

$machineEnv = [Environment]::GetEnvironmentVariables('Machine').GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }
$userEnv = [Environment]::GetEnvironmentVariables('User').GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }

function CertCount([string]$store) { try { (Get-ChildItem -Path $store -ErrorAction Stop | Measure-Object).Count } catch { -1 } }

$dataDir = Join-Path $env:LOCALAPPDATA 'eVideoV2'
$dataFiles = @()
if (Test-Path -LiteralPath $dataDir) {
  $dataFiles = @(Get-ChildItem -LiteralPath $dataDir -Recurse -File -Force -ErrorAction SilentlyContinue | ForEach-Object { [ordered]@{ path = $_.FullName.Substring($dataDir.Length + 1); bytes = $_.Length; sha256 = (Sha256 $_.FullName) } })
}
$installDir = Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2'
$installExists = Test-Path -LiteralPath $installDir

$procNames = @('eVideoV2','eVideo','bun','msedgewebview2','WindowsSandbox','vmwp','makensis','electrobun')
$procCounts = @{}
foreach ($n in $procNames) { $procCounts[$n] = @(Get-Process -Name $n -ErrorAction SilentlyContinue).Count }

$result = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  host = [ordered]@{ computer = $env:COMPUTERNAME; user = $env:USERNAME; os = [System.Environment]::OSVersion.VersionString }
  git = [ordered]@{ branch = $gitBranch; head = $gitHead; porcelainLines = $porcelain.Count; trackedModified = $tracked; untracked = $untracked; staged = $staged }
  licenseServices = $services
  licenseHealth = $health
  originalInstaller = $installerInfo
  sandbox = [ordered]@{ featureState = $sandboxFeature; exeExists = (Test-Path -LiteralPath (Join-Path $env:WINDIR 'System32\WindowsSandbox.exe')) }
  hypervVms = $vms
  network = [ordered]@{ defaultRoutes = $route; dnsServers = $dns; hostsSha256 = (Sha256 $hostsPath) }
  firewallProfiles = $firewall
  certificates = [ordered]@{ currentUserRoot = (CertCount 'Cert:\CurrentUser\Root'); localMachineRoot = (CertCount 'Cert:\LocalMachine\Root'); currentUserMy = (CertCount 'Cert:\CurrentUser\My'); localMachineMy = (CertCount 'Cert:\LocalMachine\My') }
  environment = [ordered]@{ machineHash = (HashText ($machineEnv -join "`n")); userHash = (HashText ($userEnv -join "`n")); machineCount = @($machineEnv).Count; userCount = @($userEnv).Count }
  eVideosDataDirectory = [ordered]@{ path = $dataDir; fileCount = $dataFiles.Count; files = $dataFiles }
  v2InstallDirectory = [ordered]@{ path = $installDir; exists = $installExists }
  processCounts = $procCounts
}
$json = $result | ConvertTo-Json -Depth 8
[IO.File]::WriteAllText($OutputPath, $json, [Text.UTF8Encoding]::new($false))
Write-Output "baseline written: $OutputPath"
