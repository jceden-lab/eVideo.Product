[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$OutFile,
    [Parameter(Mandatory = $true)][string]$Phase
)

# EVIDEO-V2-U5-L3-T2: read-only host baseline snapshot (no service restart, no network/cert/env writes).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectRoot = 'E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product'
$stage = Join-Path $env:TEMP 'evideo-t2-isolated-20261224'

function Get-ProcInfo([int]$ProcessId) {
    $info = [ordered]@{ pid = $ProcessId; exists = $false }
    $p = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if ($p) {
        $info.exists = $true
        $info.startTime = $p.StartTime.ToUniversalTime().ToString('o')
        $info.processName = $p.ProcessName
    }
    $cim = Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId" -ErrorAction SilentlyContinue
    if ($cim) {
        $info.executablePath = $cim.ExecutablePath
        $info.commandLine = $cim.CommandLine
        $info.creationDateUtc = $cim.CreationDate.ToUniversalTime().ToString('o')
    }
    return $info
}

$gitBranch = (& git -C $projectRoot rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
$gitHead = (& git -C $projectRoot rev-parse HEAD 2>$null | Out-String).Trim()
$statusLines = @(& git -C $projectRoot status --porcelain 2>$null)
$statusText = ($statusLines -join "`n")
$sha = [System.Security.Cryptography.SHA256]::Create()
$statusHash = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($statusText)))).Replace('-', '').ToLower()
$changed = @($statusLines | Where-Object { $_ -notmatch '^\?\?' })
$untracked = @($statusLines | Where-Object { $_ -match '^\?\?' } | ForEach-Object { $_.Substring(3) })

$os = Get-CimInstance Win32_OperatingSystem
$caThumb = '63654FF4724475C91A783B2D64F110CB42090552'
$cuRoot = @(Get-ChildItem Cert:\CurrentUser\Root | ForEach-Object { $_.Thumbprint })
$lmRoot = @(Get-ChildItem Cert:\LocalMachine\Root | ForEach-Object { $_.Thumbprint })

$caDirs = @('C:\ProgramData\eVideo\LicenseTlsPreflight-20261224', 'C:\ProgramData\eVideo\LicenseTlsInternalTestLan-20261224')
$caFiles = @()
foreach ($d in $caDirs) {
    if (Test-Path -LiteralPath $d) {
        foreach ($f in @(Get-ChildItem -LiteralPath $d -File | Sort-Object Name)) {
            $item = [ordered]@{ dir = $d; name = $f.Name; bytes = $f.Length; mtimeUtc = $f.LastWriteTimeUtc.ToString('o') }
            # Only public certificate material is hashed; private key files are never read.
            if ($f.Name -match '\.pem$' -and $f.Name -notmatch 'key') { $item.sha256 = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLower() }
            elseif ($f.Name -match 'key') { $item.note = 'private-key-file: metadata-only (never read)' }
            $caFiles += $item
        }
    }
}

$dataDir = 'C:\ProgramData\eVideo\LicenseInternalTest'
$dataFiles = @()
if (Test-Path -LiteralPath $dataDir) {
    foreach ($f in @(Get-ChildItem -LiteralPath $dataDir -File | Sort-Object Name)) {
        $item = [ordered]@{ name = $f.Name; bytes = $f.Length; mtimeUtc = $f.LastWriteTimeUtc.ToString('o') }
        if ($f.Name -match '^license\.sqlite') {
            try { $item.sha256 = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLower() }
            catch { $item.sha256 = $null; $item.hashNote = 'file-in-use-by-running-service (metadata only; see data/db-inspection-*.json for copy hashes)' }
        }
        $dataFiles += $item
    }
}
$dataLogs = @()
$logsDir = Join-Path $dataDir 'logs'
if (Test-Path -LiteralPath $logsDir) { $dataLogs = @(Get-ChildItem -LiteralPath $logsDir -File | Sort-Object Name | ForEach-Object { [ordered]@{ name = $_.Name; bytes = $_.Length; mtimeUtc = $_.LastWriteTimeUtc.ToString('o') } }) }

$listeners = @()
foreach ($row in @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in 8443, 8092 } | Sort-Object LocalPort)) {
    $listeners += [ordered]@{ localAddress = [string]$row.LocalAddress; localPort = [int]$row.LocalPort; owningProcess = [int]$row.OwningProcess }
}

function Invoke-HealthCurl([string[]]$ExtraArgs) {
    $r = [ordered]@{ url = 'https://192.168.2.90:8443/api/license/health'; status = $null; body = $null; exitCode = $null; curlArgs = ($ExtraArgs -join ' ') }
    try {
        $out = & curl.exe -s -o - -w "`n%{http_code}" --max-time 10 @ExtraArgs 'https://192.168.2.90:8443/api/license/health' 2>&1
        $r.exitCode = $LASTEXITCODE
        $text = ($out | Out-String).Trim()
        $lines = $text -split "`n"
        if ($lines.Count -ge 2) { $r.status = [int]($lines[-1] -replace '[^0-9]', ''); $r.body = ($lines[0..($lines.Count - 2)] -join '') } else { $r.body = $text }
    } catch { $r.note = 'probe-error' }
    return $r
}
$health = [ordered]@{ plain = (Invoke-HealthCurl @()) ; sslNoRevoke = (Invoke-HealthCurl @('--ssl-no-revoke')) }

$fw = @(Get-NetFirewallProfile | ForEach-Object { [ordered]@{ name = $_.Name; enabled = [string]$_.Enabled } })
$ips = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { [ordered]@{ interfaceAlias = $_.InterfaceAlias; ipAddress = $_.IPAddress; prefixLength = $_.PrefixLength } })
$dns = @(Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses.Count -gt 0 -and $_.InterfaceAlias -notmatch 'Loopback' } | ForEach-Object { [ordered]@{ interfaceAlias = $_.InterfaceAlias; servers = @($_.ServerAddresses) } })

function Get-Reg ([string]$name, [string]$scope) {
    if ($scope -eq 'Machine') { return [Environment]::GetEnvironmentVariable($name, 'Machine') }
    return [Environment]::GetEnvironmentVariable($name, 'User')
}

$vms = @()
try {
    foreach ($vm in @(Get-VM -ErrorAction Stop)) { $vms += [ordered]@{ name = $vm.Name; state = [string]$vm.State; generation = $vm.Generation; memoryAssigned = $vm.MemoryAssigned } }
} catch { $vms = @() ; $vmError = $_.Exception.Message }

$baseline = [ordered]@{
    capturedAt = (Get-Date).ToUniversalTime().ToString('o')
    phase = $Phase
    host = [ordered]@{
        computerName = $env:COMPUTERNAME; userName = $env:USERNAME
        isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
        osCaption = $os.Caption; osVersion = $os.Version; osBuild = $os.BuildNumber
        lastBootUtc = $os.LastBootUpTime.ToUniversalTime().ToString('o')
    }
    git = [ordered]@{
        branch = $gitBranch; head = $gitHead
        statusLineCount = $statusLines.Count
        trackedChangedCount = $changed.Count
        untrackedCount = $untracked.Count
        porcelainSha256 = $statusHash
        untrackedTop = @($untracked | Select-Object -First 20)
    }
    services = [ordered]@{
        lanInstance = Get-ProcInfo 46032
        loopbackInstance = Get-ProcInfo 9544
    }
    listeners8443_8092 = $listeners
    hostHealthViaLan = $health
    hostTrustStore = [ordered]@{
        currentUserRootCount = $cuRoot.Count
        currentUserRootHasCa = ($cuRoot -contains $caThumb)
        currentUserRootCaThumbprint = $caThumb
        machineRootCount = $lmRoot.Count
        machineRootHasCa = ($lmRoot -contains $caThumb)
    }
    hostEnv = [ordered]@{
        user_NODE_USE_SYSTEM_CA = Get-Reg 'NODE_USE_SYSTEM_CA' 'User'
        machine_NODE_USE_SYSTEM_CA = Get-Reg 'NODE_USE_SYSTEM_CA' 'Machine'
        user_NODE_EXTRA_CA_CERTS = Get-Reg 'NODE_EXTRA_CA_CERTS' 'User'
        machine_NODE_EXTRA_CA_CERTS = Get-Reg 'NODE_EXTRA_CA_CERTS' 'Machine'
        user_NODE_TLS_REJECT_UNAUTHORIZED = Get-Reg 'NODE_TLS_REJECT_UNAUTHORIZED' 'User'
        machine_NODE_TLS_REJECT_UNAUTHORIZED = Get-Reg 'NODE_TLS_REJECT_UNAUTHORIZED' 'Machine'
        user_EV_LICENSE_SERVICE_URL = Get-Reg 'EV_LICENSE_SERVICE_URL' 'User'
        machine_EV_LICENSE_SERVICE_URL = Get-Reg 'EV_LICENSE_SERVICE_URL' 'Machine'
    }
    firewallProfiles = $fw
    hostIpv4 = $ips
    hostDnsClientServers = $dns
    hostsFileSha256 = (Get-FileHash -LiteralPath 'C:\Windows\System32\drivers\etc\hosts' -Algorithm SHA256).Hash.ToLower()
    caDirectoryFiles = $caFiles
    licenseDataDirFiles = $dataFiles
    licenseDataDirLogs = $dataLogs
    windowsSandbox = [ordered]@{
        exePresent = (Test-Path 'C:\Windows\System32\WindowsSandbox.exe')
        clientExePresent = (Test-Path 'C:\Windows\System32\WindowsSandboxClient.exe')
        localAppDataSandboxDirExists = (Test-Path (Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsSandbox'))
        processes = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match 'WindowsSandbox|vmwp|vmcompute' } | ForEach-Object { [ordered]@{ id = $_.Id; name = $_.ProcessName } })
    }
    hypervVms = $vms
    stagingDirExists = (Test-Path -LiteralPath $stage)
    evidenceDirNames = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'verification\evidence') -Directory | Sort-Object Name | ForEach-Object { $_.Name })
}
if ($vmError) { $baseline['hypervNote'] = $vmError }
$json = $baseline | ConvertTo-Json -Depth 12
[IO.File]::WriteAllText($OutFile, $json, (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("baseline written: " + $OutFile + " bytes=" + (Get-Item -LiteralPath $OutFile).Length)
