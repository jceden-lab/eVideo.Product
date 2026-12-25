[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$OutFile
)

# Read-only environment snapshot for EVIDEO-V2-U5-L3-T1c-T2.
# Records no secrets: no tokens, no private key material, no certificate PEM bodies.
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
$caThumb = "63654FF4724475C91A783B2D64F110CB42090552"
$t0LeafThumb = "E4261477514F9FB2E612E647060044A6E8C0B826"

function Get-StoreFacts {
    param([string]$Name)
    $certs = @(Get-ChildItem -LiteralPath $Name -ErrorAction SilentlyContinue)
    $matches = @($certs | Where-Object { $_.Thumbprint -in @($caThumb, $t0LeafThumb) } | ForEach-Object { $_.Thumbprint })
    return [ordered]@{ store = $Name; total = $certs.Count; matches = $matches }
}

function Get-FileFacts {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    $item = Get-Item -LiteralPath $Path
    $hash = $null
    try { $hash = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash } catch { $hash = "unreadable-while-service-running" }
    return [ordered]@{ name = $item.Name; bytes = $item.Length; lastWriteTimeUtc = $item.LastWriteTimeUtc.ToString("o"); sha256 = $hash }
}

$gitBranch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>&1 | Out-String).Trim()
$gitHead = (& git -C $repoRoot rev-parse HEAD 2>&1 | Out-String).Trim()
$porcelain = @(& git -C $repoRoot status --porcelain 2>&1)
$porcelainText = ($porcelain -join "`n")
$sha = [System.Security.Cryptography.SHA256]::Create()
$porcelainHash = ([BitConverter]::ToString($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($porcelainText))) -replace "-", "")
$modified = @($porcelain | Where-Object { $_ -match '^ ?M ' }).Count
$untracked = @($porcelain | Where-Object { $_ -match '^\?\?' }).Count
$deleted = @($porcelain | Where-Object { $_ -match '^ ?D ' }).Count
$staged = @($porcelain | Where-Object { $_ -match '^[MADRC]' }).Count

$p9544 = Get-CimInstance Win32_Process -Filter "ProcessId=9544" -ErrorAction SilentlyContinue
$bunProcesses = @(Get-CimInstance Win32_Process -Filter "Name='bun.exe'" | ForEach-Object {
    [ordered]@{ pid = $_.ProcessId; parentPid = $_.ParentProcessId; creationDate = $_.CreationDate.ToString("o"); commandLine = $_.CommandLine }
})
$listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in @(8092, 8443) } | ForEach-Object {
    [ordered]@{ localAddress = $_.LocalAddress; localPort = $_.LocalPort; owningProcess = $_.OwningProcess }
})
$health9544 = $null
try { $health9544 = (Invoke-WebRequest -Uri "http://127.0.0.1:8092/api/license/health" -UseBasicParsing -TimeoutSec 5).StatusCode } catch { $health9544 = "error: " + $_.Exception.Message }

$stores = @()
foreach ($name in @("CurrentUser\Root", "CurrentUser\CA", "CurrentUser\My", "LocalMachine\Root", "LocalMachine\CA", "LocalMachine\My")) {
    $stores += Get-StoreFacts -Name ("Cert:\" + $name)
}

$tlsDir = "C:\ProgramData\eVideo\LicenseTlsPreflight-20261224"
$tlsFacts = @()
if (Test-Path -LiteralPath $tlsDir) {
    $tlsFacts = @(Get-ChildItem -LiteralPath $tlsDir -Force | ForEach-Object { Get-FileFacts -Path $_.FullName })
}
$dataDir = "C:\ProgramData\eVideo\LicenseInternalTest"
$dataFacts = @()
if (Test-Path -LiteralPath $dataDir) {
    $dataFacts = @(Get-ChildItem -LiteralPath $dataDir -Force -Recurse -File | ForEach-Object { Get-FileFacts -Path $_.FullName })
}

$envFacts = [ordered]@{}
foreach ($name in @("NODE_USE_SYSTEM_CA", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "SSL_CERT_FILE", "EV_LICENSE_SERVICE_URL", "EV_LICENSE_ENVIRONMENT", "EV_LICENSE_DATA_DIR", "EV_LICENSE_ADMIN_TOKEN")) {
    $envFacts[$name] = [ordered]@{
        user = [Environment]::GetEnvironmentVariable($name, "User")
        machine = [Environment]::GetEnvironmentVariable($name, "Machine")
        process = [Environment]::GetEnvironmentVariable($name, "Process")
    }
}

$ipv4 = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -ne "127.0.0.1" } | ForEach-Object {
    [ordered]@{ interfaceAlias = $_.InterfaceAlias; ipAddress = $_.IPAddress; prefixLength = $_.PrefixLength; addressState = $_.AddressState.ToString(); prefixOrigin = $_.PrefixOrigin.ToString() }
})
$profile = @(Get-NetConnectionProfile -ErrorAction SilentlyContinue | ForEach-Object {
    [ordered]@{ name = $_.Name; interfaceAlias = $_.InterfaceAlias; networkCategory = $_.NetworkCategory.ToString(); ipv4Connectivity = $_.IPv4Connectivity.ToString() }
})
$firewall = (& netsh advfirewall show allprofiles state 2>&1 | Out-String)

$result = [ordered]@{
    capturedAt = (Get-Date).ToString("o")
    powershell = [ordered]@{ version = $PSVersionTable.PSVersion.ToString(); edition = $PSVersionTable.PSEdition; is64BitProcess = [Environment]::Is64BitProcess; is64BitOS = [Environment]::Is64BitOperatingSystem }
    user = [ordered]@{ name = $env:USERNAME; domain = $env:USERDOMAIN }
    git = [ordered]@{ branch = $gitBranch; head = $gitHead; porcelainCount = $porcelain.Count; modified = $modified; deleted = $deleted; untracked = $untracked; staged = $staged; porcelainSha256 = $porcelainHash }
    protectedInstance = [ordered]@{
        pid = 9544
        alive = [bool]$p9544
        name = if ($p9544) { $p9544.Name } else { $null }
        creationDate = if ($p9544) { $p9544.CreationDate.ToString("o") } else { $null }
        commandLine = if ($p9544) { $p9544.CommandLine } else { $null }
        healthHttpStatus = $health9544
    }
    bunProcesses = $bunProcesses
    listeners = $listeners
    certificateStores = $stores
    environment = $envFacts
    tlsDirectory = [ordered]@{ path = $tlsDir; files = $tlsFacts }
    dataDirectory = [ordered]@{ path = $dataDir; files = $dataFacts }
    ipv4 = $ipv4
    networkProfiles = $profile
    firewallState = $firewall
}

$result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("captured: " + $OutFile)
