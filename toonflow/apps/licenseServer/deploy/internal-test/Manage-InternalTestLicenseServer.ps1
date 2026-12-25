[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("Start", "Stop", "Restart", "Status", "Health")]
    [string]$Action,

    [Parameter(Mandatory = $true)]
    [string]$DataDirectory,

    [string]$BunPath,

    # U5-L3A (D-RR-23): optional built-in HTTPS listener.
    # Omit ListenAddress/ListenPort/CertificatePath/PrivateKeyPath to keep the legacy loopback HTTP mode
    # (127.0.0.1:8092). Supplying any of them switches to TLS mode and then all four are required.
    [string]$ListenAddress,

    [int]$ListenPort = 0,

    [string]$CertificatePath,

    [string]$PrivateKeyPath,

    # Optional public root certificate used only by the HTTPS health probe (chain validation stays on).
    [string]$TrustedRootCertificatePath,

    [ValidateRange(5, 120)]
    [int]$StartupTimeoutSeconds = 20
)

$ErrorActionPreference = "Stop"
$serviceDirectory = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$projectRoot = (Resolve-Path (Join-Path $serviceDirectory "..\..")).Path
$repoRoot = (Resolve-Path (Join-Path $projectRoot "..")).Path
$indexPath = Join-Path $serviceDirectory "src\index.ts"
$migratePath = Join-Path $serviceDirectory "src\migrate.ts"
$internalTestHost = "127.0.0.1"
$internalTestPort = 8092
$script:listenPortProvided = $PSBoundParameters.ContainsKey("ListenPort")

function Test-PathSameOrInside {
    param([string]$Candidate, [string]$Parent)
    $candidateFull = [System.IO.Path]::GetFullPath($Candidate)
    $parentFull = [System.IO.Path]::GetFullPath($Parent).TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)
    if ($candidateFull.Equals($parentFull, [System.StringComparison]::OrdinalIgnoreCase)) { return $true }
    $prefix = $parentFull + [System.IO.Path]::DirectorySeparatorChar
    return $candidateFull.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)
}

function Resolve-InternalTestDataDirectory {
    param([string]$Path)
    if ([string]::IsNullOrWhiteSpace($Path)) { throw "DataDirectory is required." }
    if (-not [System.IO.Path]::IsPathRooted($Path)) { throw "DataDirectory must be an absolute path." }
    $full = [System.IO.Path]::GetFullPath($Path)
    $root = [System.IO.Path]::GetPathRoot($full)
    if ($full.TrimEnd("\", "/") -eq $root.TrimEnd("\", "/")) { throw "DataDirectory must not be a filesystem root." }
    if (Test-PathSameOrInside -Candidate $full -Parent $repoRoot) { throw "DataDirectory must be outside the repository." }
    if ($env:LOCALAPPDATA) {
        foreach ($name in @("eVideoV2", "eVideo")) {
            $productData = Join-Path $env:LOCALAPPDATA $name
            if (Test-PathSameOrInside -Candidate $full -Parent $productData) {
                throw "DataDirectory must not be inside the eVideo user data directory."
            }
        }
    }
    return $full
}

function Test-IsRfc1918Ipv4 {
    param([string]$Value)
    if ([string]::IsNullOrWhiteSpace($Value)) { return $false }
    if ($Value -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { return $false }
    $parts = $Value.Split('.')
    foreach ($part in $parts) {
        if ($part.Length -gt 1 -and $part.StartsWith('0')) { return $false }
        $number = 0
        if (-not [int]::TryParse($part, [ref]$number)) { return $false }
        if ($number -lt 0 -or $number -gt 255) { return $false }
    }
    $first = [int]$parts[0]
    $second = [int]$parts[1]
    if ($first -eq 10) { return $true }
    if ($first -eq 172 -and $second -ge 16 -and $second -le 31) { return $true }
    if ($first -eq 192 -and $second -eq 168) { return $true }
    return $false
}

function Resolve-CertificateFilePath {
    param([string]$Path, [string]$Name)
    if ([string]::IsNullOrWhiteSpace($Path)) { throw "$Name is required for TLS mode." }
    if (-not [System.IO.Path]::IsPathRooted($Path)) { throw "$Name must be an absolute path." }
    if ($Path -match '^[\\/]{2}') { throw "$Name must not be a UNC or device path." }
    $full = [System.IO.Path]::GetFullPath($Path)
    $root = [System.IO.Path]::GetPathRoot($full)
    if ($full.TrimEnd("\", "/") -eq $root.TrimEnd("\", "/")) { throw "$Name must not be a filesystem root." }
    if (Test-PathSameOrInside -Candidate $full -Parent $repoRoot) { throw "$Name must be outside the repository." }
    if (-not [System.IO.File]::Exists($full)) { throw "$Name does not exist or is not a regular file." }
    $attributes = [System.IO.File]::GetAttributes($full)
    if (($attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "$Name must not be a symbolic link or junction." }
    if (($attributes -band [System.IO.FileAttributes]::Directory) -ne 0) { throw "$Name must be a regular file." }
    $length = (New-Object System.IO.FileInfo($full)).Length
    if ($length -le 0) { throw "$Name must not be empty." }
    if ($length -gt 131072) { throw "$Name exceeds the 128 KiB size limit." }
    return $full
}

function Resolve-ListenConfiguration {
    param(
        [string]$Address,
        [int]$Port,
        [string]$Certificate,
        [string]$PrivateKey,
        [bool]$PortProvided
    )
    $tlsRequested = $PortProvided -or
        (-not [string]::IsNullOrWhiteSpace($Address)) -or
        (-not [string]::IsNullOrWhiteSpace($Certificate)) -or
        (-not [string]::IsNullOrWhiteSpace($PrivateKey))
    if (-not $tlsRequested) {
        # Legacy loopback HTTP mode: unchanged U5-L1 behaviour.
        return @{
            explicit = $false
            mode = "http"
            tls = $false
            host = $internalTestHost
            port = [int]$internalTestPort
            certificatePath = $null
            privateKeyPath = $null
        }
    }
    if ([string]::IsNullOrWhiteSpace($Address) -or -not $PortProvided -or
        [string]::IsNullOrWhiteSpace($Certificate) -or [string]::IsNullOrWhiteSpace($PrivateKey)) {
        throw "TLS mode requires -ListenAddress, -ListenPort, -CertificatePath and -PrivateKeyPath together."
    }
    $addressAllowed = ($Address -eq "127.0.0.1") -or (Test-IsRfc1918Ipv4 -Value $Address)
    if (-not $addressAllowed) {
        throw "ListenAddress must be 127.0.0.1 or an RFC1918 private IPv4 literal; wildcard, public and host-name bindings are rejected."
    }
    if ($Port -lt 1024 -or $Port -gt 65535) { throw "ListenPort must be between 1024 and 65535 in TLS mode." }
    if ($Port -eq 8092) { throw "ListenPort must not be 8092; the TLS listener uses a dedicated port." }
    $certificateFull = Resolve-CertificateFilePath -Path $Certificate -Name "CertificatePath"
    $privateKeyFull = Resolve-CertificateFilePath -Path $PrivateKey -Name "PrivateKeyPath"
    if ($certificateFull.Equals($privateKeyFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "CertificatePath and PrivateKeyPath must not be the same file."
    }
    return @{
        explicit = $true
        mode = "https"
        tls = $true
        host = $Address
        port = [int]$Port
        certificatePath = $certificateFull
        privateKeyPath = $privateKeyFull
    }
}

function Get-RecordedListenConfiguration {
    param($Record)
    if (-not $Record) { return $null }
    if (-not $Record.host -or -not $Record.port) { return $null }
    $mode = "http"
    if ([string]$Record.mode -eq "https") { $mode = "https" }
    return @{
        explicit = $false
        mode = $mode
        tls = ($mode -eq "https")
        host = [string]$Record.host
        port = [int]$Record.port
        certificatePath = $null
        privateKeyPath = $null
    }
}

function Get-EffectiveListenConfiguration {
    param([hashtable]$Provided, $Record)
    $recorded = Get-RecordedListenConfiguration -Record $Record
    if (-not $recorded) { return $Provided }
    if ($Provided.explicit) {
        $portMatches = ([int]$Provided.port) -eq ([int]$recorded.port)
        $hostMatches = ([string]$Provided.host) -eq ([string]$recorded.host)
        $modeMatches = ([bool]$Provided.tls) -eq ([bool]$recorded.tls)
        if (-not ($portMatches -and $hostMatches -and $modeMatches)) {
            throw "Listen parameters do not match the running instance recorded in the PID file."
        }
    }
    return $recorded
}

function Resolve-VerifiedBun {
    param([string]$RequestedPath)
    if ([string]::IsNullOrWhiteSpace($RequestedPath)) { throw "Start/Restart requires -BunPath pointing to the verified bun executable." }
    if (-not [System.IO.Path]::IsPathRooted($RequestedPath)) { throw "BunPath must be an absolute path." }
    if (-not (Test-Path -LiteralPath $RequestedPath -PathType Leaf)) { throw "BunPath does not exist." }
    # U5-L2: Windows PowerShell 5.1 reads BOM-less UTF-8 with the ANSI code page, so the non-ASCII
    # description in toonflow/package.json broke ConvertFrom-Json and blocked Start/Restart. Read as UTF-8 explicitly.
    # Keep this file ASCII-only: 5.1 decodes a BOM-less script with the ANSI code page too.
    $package = Get-Content -LiteralPath (Join-Path $projectRoot "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    $match = [regex]::Match([string]$package.packageManager, "^bun@(.+)$")
    if (-not $match.Success) { throw "Cannot read the pinned bun version from toonflow/package.json." }
    $actual = (& $RequestedPath --version 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $actual -ne $match.Groups[1].Value) {
        throw "Bun version mismatch: expected $($match.Groups[1].Value), got $actual."
    }
    return @{ Path = $RequestedPath; Version = $actual }
}

function Read-AdminToken {
    if ($env:EV_LICENSE_ADMIN_TOKEN) {
        $token = [string]$env:EV_LICENSE_ADMIN_TOKEN
    } else {
        $secure = Read-Host -AsSecureString "Enter the internal-test admin token (input hidden, minimum 32 chars)"
        $pointer = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        try {
            $token = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        } finally {
            [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
        }
    }
    if ($token.Length -lt 32 -or $token.Length -gt 512) {
        throw "The internal-test admin token must be 32-512 characters."
    }
    return $token
}

function Test-ListenPortAvailable {
    param([string]$Address, [int]$Port)
    $listener = $null
    try {
        $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Parse($Address), $Port)
        $listener.Start()
    } catch {
        throw "$Address`:$Port is already in use; refusing to disturb another service."
    } finally {
        if ($listener) { try { $listener.Stop() } catch { } }
    }
}

function Get-ServerProcess {
    param([string]$PidFile)
    if (-not (Test-Path -LiteralPath $PidFile -PathType Leaf)) { return $null }
    try {
        $rawRecord = Get-Content -LiteralPath $PidFile -Raw
        $record = $rawRecord | ConvertFrom-Json
    } catch {
        return $null
    }
    if (-not $record.pid -or -not $record.startedAtUtc) { return $null }
    $process = Get-Process -Id ([int]$record.pid) -ErrorAction SilentlyContinue
    if (-not $process) { return $null }
    try {
        # U5-L3A T0-F1: PowerShell 7.5+ ConvertFrom-Json auto-converts the ISO-8601 string into a [datetime]
        # and [string] then drops the UTC offset, so re-parsing shifted the recorded start by the local
        # offset. Take the original UTC text from the raw JSON so 5.1 and 7.5+ compute the same instant.
        $startedMatch = [regex]::Match($rawRecord, '"startedAtUtc"\s*:\s*"([^"]+)"')
        if (-not $startedMatch.Success) { return $null }
        $recordedStart = [DateTime]::Parse(
            $startedMatch.Groups[1].Value,
            [System.Globalization.CultureInfo]::InvariantCulture,
            [System.Globalization.DateTimeStyles]::RoundtripKind
        ).ToUniversalTime()
        $actualStart = $process.StartTime.ToUniversalTime()
        if ([Math]::Abs(($actualStart - $recordedStart).TotalSeconds) -gt 2) { return $null }
        $cim = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $process.Id)
        if (-not $cim.CommandLine -or $cim.CommandLine -notmatch [regex]::Escape($indexPath)) { return $null }
        # U5-L3A: never adopt a process that is listening on a different port than the one recorded
        # (for example the protected loopback instance on 8092).
        if ($record.port) {
            $recordedPort = [int]$record.port
            $listeners = @(Get-NetTCPConnection -State Listen -OwningProcess $process.Id -ErrorAction SilentlyContinue)
            if ($listeners.Count -gt 0 -and @($listeners | Where-Object { $_.LocalPort -eq $recordedPort }).Count -eq 0) { return $null }
        }
    } catch {
        return $null
    }
    return @{ Process = $process; Record = $record }
}

function Test-HttpHealth {
    param([string]$Url)
    try {
        $request = [System.Net.HttpWebRequest]::Create($Url)
        $request.Method = "GET"
        $request.Timeout = 3000
        $request.ReadWriteTimeout = 3000
        $request.Proxy = [System.Net.GlobalProxySelection]::GetEmptyWebProxy()
        $response = $request.GetResponse()
        try {
            $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
            $text = $reader.ReadToEnd()
            $reader.Dispose()
        } finally {
            $response.Close()
        }
        $json = $text | ConvertFrom-Json
        return ($json.code -eq 200 -and $json.data.status -eq "ok")
    } catch {
        return $false
    }
}

function Resolve-CurlExecutable {
    $systemCurl = Join-Path $env:SystemRoot "System32\curl.exe"
    if (Test-Path -LiteralPath $systemCurl -PathType Leaf) { return $systemCurl }
    $command = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($command -and $command.Source) { return [string]$command.Source }
    throw "HTTPS health probe requires curl.exe; none was found."
}

function Invoke-LicenseHealthProbe {
    param([hashtable]$Listen, [string]$TrustedRoot)
    $scheme = "http"
    if ($Listen.tls) { $scheme = "https" }
    $url = $scheme + "://" + $Listen.host + ":" + [string]$Listen.port + "/api/license/health"
    if (-not $Listen.tls) { return (Test-HttpHealth -Url $url) }
    # HTTPS probe keeps full certificate validation (chain, host name, validity). The private test CA has no
    # CRL/OCSP endpoint, so only the Schannel revocation lookup is skipped; no insecure/skip flags are used.
    $curl = Resolve-CurlExecutable
    $curlArgs = @("-sS", "--fail", "--max-time", "5")
    # Windows PowerShell 5.1 turns native stderr into an error record; keep this probe non-terminating.
    $previousErrorAction = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $curlVersion = (& $curl --version 2>$null | Out-String)
        if ($curlVersion -match "Schannel") { $curlArgs += "--ssl-no-revoke" }
        if (-not [string]::IsNullOrWhiteSpace($TrustedRoot)) { $curlArgs += @("--cacert", $TrustedRoot) }
        $curlArgs += $url
        $output = (& $curl @curlArgs 2>$null | Out-String)
        $curlExitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousErrorAction
    }
    if ($curlExitCode -ne 0) { return $false }
    try { $json = $output | ConvertFrom-Json } catch { return $false }
    return ($json.code -eq 200 -and $json.data.status -eq "ok")
}

function Get-ListenerState {
    param([hashtable]$Listen, [int]$ProcessId)
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort ([int]$Listen.port) -ErrorAction SilentlyContinue)
    $addresses = @($listeners | ForEach-Object { [string]$_.LocalAddress } | Sort-Object -Unique)
    $nonLoopback = @($addresses | Where-Object { $_ -ne "127.0.0.1" })
    $owned = @()
    if ($ProcessId -gt 0) { $owned = @($listeners | Where-Object { $_.OwningProcess -eq $ProcessId }) }
    $matching = @($owned | Where-Object { ([string]$_.LocalAddress) -eq ([string]$Listen.host) })
    return @{
        addresses = $addresses
        loopbackOnly = ($addresses.Count -gt 0 -and $nonLoopback.Count -eq 0)
        matches = ($matching.Count -gt 0)
    }
}

function Wait-ForHealth {
    param([hashtable]$Listen, [string]$TrustedRoot, [int]$TimeoutSeconds)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    do {
        if (Invoke-LicenseHealthProbe -Listen $Listen -TrustedRoot $TrustedRoot) { return $true }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    return $false
}

function Start-InternalTestServer {
    $bun = Resolve-VerifiedBun -RequestedPath $BunPath
    $fullData = Resolve-InternalTestDataDirectory -Path $DataDirectory
    $listen = Resolve-ListenConfiguration -Address $ListenAddress -Port $ListenPort -Certificate $CertificatePath -PrivateKey $PrivateKeyPath -PortProvided $script:listenPortProvided
    $trustedRoot = $null
    if (-not [string]::IsNullOrWhiteSpace($TrustedRootCertificatePath)) {
        $trustedRoot = Resolve-CertificateFilePath -Path $TrustedRootCertificatePath -Name "TrustedRootCertificatePath"
    }
    $script:internalTestHost = $listen.host
    $script:internalTestPort = [int]$listen.port
    $pidFile = Join-Path $fullData "server.pid.json"
    $logsDirectory = Join-Path $fullData "logs"
    if (Get-ServerProcess -PidFile $pidFile) { throw "The internal-test License Server is already running." }
    Test-ListenPortAvailable -Address $listen.host -Port $listen.port
    New-Item -ItemType Directory -Path $fullData -Force | Out-Null
    New-Item -ItemType Directory -Path $logsDirectory -Force | Out-Null

    $migrationValues = @{
        EV_LICENSE_ENVIRONMENT = "internal-test"
        EV_LICENSE_HOST = $internalTestHost
        EV_LICENSE_PORT = [string]$internalTestPort
        EV_LICENSE_DATA_DIR = $fullData
        EV_LICENSE_TLS_CERT_FILE = $listen.certificatePath
        EV_LICENSE_TLS_KEY_FILE = $listen.privateKeyPath
    }
    $migrationPrevious = @{}
    foreach ($key in $migrationValues.Keys) { $migrationPrevious[$key] = [Environment]::GetEnvironmentVariable($key, "Process") }
    try {
        foreach ($key in $migrationValues.Keys) { [Environment]::SetEnvironmentVariable($key, [string]$migrationValues[$key], "Process") }
        $migrationOutput = & $bun.Path $migratePath 2>&1 | Out-String
        $migrationExitCode = $LASTEXITCODE
    } finally {
        foreach ($key in $migrationValues.Keys) { [Environment]::SetEnvironmentVariable($key, $migrationPrevious[$key], "Process") }
    }
    if ($migrationExitCode -ne 0) {
        throw "Internal-test database migration failed: $($migrationOutput.Trim())"
    }

    $token = Read-AdminToken
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $stdoutLog = Join-Path $logsDirectory ("server-" + $stamp + ".stdout.log")
    $stderrLog = Join-Path $logsDirectory ("server-" + $stamp + ".stderr.log")
    $previous = @{}
    $values = @{
        EV_LICENSE_ENVIRONMENT = "internal-test"
        EV_LICENSE_HOST = $internalTestHost
        EV_LICENSE_PORT = [string]$internalTestPort
        EV_LICENSE_DATA_DIR = $fullData
        EV_LICENSE_ADMIN_TOKEN = $token
    }
    if ($listen.tls) {
        $values["EV_LICENSE_TLS_CERT_FILE"] = $listen.certificatePath
        $values["EV_LICENSE_TLS_KEY_FILE"] = $listen.privateKeyPath
    }
    try {
        foreach ($key in $values.Keys) {
            $previous[$key] = [Environment]::GetEnvironmentVariable($key, "Process")
            [Environment]::SetEnvironmentVariable($key, [string]$values[$key], "Process")
        }
        $arguments = '"' + $indexPath + '"'
        $process = Start-Process -FilePath $bun.Path -ArgumentList $arguments -WorkingDirectory $serviceDirectory -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog
    } finally {
        foreach ($key in $values.Keys) {
            [Environment]::SetEnvironmentVariable($key, $previous[$key], "Process")
        }
        $token = $null
        $values = $null
    }

    if (-not (Wait-ForHealth -Listen $listen -TrustedRoot $trustedRoot -TimeoutSeconds $StartupTimeoutSeconds)) {
        try { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue } catch { }
        $tail = ""
        if (Test-Path -LiteralPath $stderrLog) { $tail = (Get-Content -LiteralPath $stderrLog -Tail 20 -ErrorAction SilentlyContinue | Out-String).Trim() }
        throw "Internal-test License Server did not become healthy. stderr tail: $tail"
    }

    $startedAt = $process.StartTime.ToUniversalTime().ToString("o")
    $record = [ordered]@{
        schemaVersion = 2
        pid = $process.Id
        startedAtUtc = $startedAt
        indexPath = $indexPath
        dataDirectory = $fullData
        host = $listen.host
        port = [int]$listen.port
        mode = $listen.mode
        tls = [bool]$listen.tls
        stdoutLog = $stdoutLog
        stderrLog = $stderrLog
    }
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($pidFile, ($record | ConvertTo-Json -Depth 4), $utf8NoBom)
    return $record
}

function Stop-InternalTestServer {
    $fullData = Resolve-InternalTestDataDirectory -Path $DataDirectory
    $pidFile = Join-Path $fullData "server.pid.json"
    $running = Get-ServerProcess -PidFile $pidFile
    if (-not $running) {
        if (Test-Path -LiteralPath $pidFile -PathType Leaf) {
            Remove-Item -LiteralPath $pidFile -Force
            return @{ stopped = $false; stalePidFileRemoved = $true }
        }
        return @{ stopped = $false; stalePidFileRemoved = $false }
    }
    # Stop only the identity-verified PID recorded for this data directory; never match by process name.
    Stop-Process -Id $running.Process.Id -Force
    $deadline = (Get-Date).AddSeconds(10)
    do {
        Start-Sleep -Milliseconds 200
        $stillRunning = Get-Process -Id $running.Process.Id -ErrorAction SilentlyContinue
    } while ($stillRunning -and (Get-Date) -lt $deadline)
    if ($stillRunning) { throw "The verified internal-test License Server process did not stop." }
    Remove-Item -LiteralPath $pidFile -Force
    return @{ stopped = $true; stalePidFileRemoved = $false }
}

$fullDataForStatus = Resolve-InternalTestDataDirectory -Path $DataDirectory
$pidFileForStatus = Join-Path $fullDataForStatus "server.pid.json"

switch ($Action) {
    "Start" {
        $record = Start-InternalTestServer
        [ordered]@{ action = "start"; running = $true; health = $true; record = $record } | ConvertTo-Json -Depth 6
    }
    "Stop" {
        $result = Stop-InternalTestServer
        [ordered]@{ action = "stop"; running = $false; result = $result } | ConvertTo-Json -Depth 6
    }
    "Restart" {
        Stop-InternalTestServer | Out-Null
        $record = Start-InternalTestServer
        [ordered]@{ action = "restart"; running = $true; health = $true; record = $record } | ConvertTo-Json -Depth 6
    }
    "Health" {
        $providedListen = Resolve-ListenConfiguration -Address $ListenAddress -Port $ListenPort -Certificate $CertificatePath -PrivateKey $PrivateKeyPath -PortProvided $script:listenPortProvided
        $runningForHealth = Get-ServerProcess -PidFile $pidFileForStatus
        $recordForHealth = $null
        if ($runningForHealth) { $recordForHealth = $runningForHealth.Record }
        $listenForHealth = Get-EffectiveListenConfiguration -Provided $providedListen -Record $recordForHealth
        $trustedRootForHealth = $null
        if (-not [string]::IsNullOrWhiteSpace($TrustedRootCertificatePath)) {
            $trustedRootForHealth = Resolve-CertificateFilePath -Path $TrustedRootCertificatePath -Name "TrustedRootCertificatePath"
        }
        $healthy = Invoke-LicenseHealthProbe -Listen $listenForHealth -TrustedRoot $trustedRootForHealth
        $scheme = "http"
        if ($listenForHealth.tls) { $scheme = "https" }
        [ordered]@{
            action = "health"
            ok = $healthy
            url = $scheme + "://" + $listenForHealth.host + ":" + [string]$listenForHealth.port + "/api/license/health"
            mode = $listenForHealth.mode
            tls = [bool]$listenForHealth.tls
        } | ConvertTo-Json -Depth 4
        if (-not $healthy) { exit 1 }
    }
    "Status" {
        $running = Get-ServerProcess -PidFile $pidFileForStatus
        $recordForStatus = $null
        if ($running) { $recordForStatus = $running.Record }
        $providedListen = Resolve-ListenConfiguration -Address $ListenAddress -Port $ListenPort -Certificate $CertificatePath -PrivateKey $PrivateKeyPath -PortProvided $script:listenPortProvided
        $listen = Get-EffectiveListenConfiguration -Provided $providedListen -Record $recordForStatus
        $trustedRootForStatus = $null
        if (-not [string]::IsNullOrWhiteSpace($TrustedRootCertificatePath)) {
            $trustedRootForStatus = Resolve-CertificateFilePath -Path $TrustedRootCertificatePath -Name "TrustedRootCertificatePath"
        }
        $healthy = Invoke-LicenseHealthProbe -Listen $listen -TrustedRoot $trustedRootForStatus
        $processId = 0
        if ($running) { $processId = [int]$running.Process.Id }
        $listener = Get-ListenerState -Listen $listen -ProcessId $processId
        $ok = [bool]($running -and $healthy -and $listener.matches)
        [ordered]@{
            action = "status"
            ok = $ok
            running = [bool]$running
            health = $healthy
            mode = $listen.mode
            tls = [bool]$listen.tls
            listenAddress = $listen.host
            listenPort = [int]$listen.port
            listenerAddresses = $listener.addresses
            listenerMatchesExpected = $listener.matches
            loopbackOnly = $listener.loopbackOnly
            dataDirectory = $fullDataForStatus
            pidFilePresent = (Test-Path -LiteralPath $pidFileForStatus -PathType Leaf)
        } | ConvertTo-Json -Depth 6
        if (-not $ok) { exit 1 }
    }
}