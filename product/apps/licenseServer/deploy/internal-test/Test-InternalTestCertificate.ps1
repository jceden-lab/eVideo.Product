[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$CertificatePath,

    [Parameter(Mandatory = $true)]
    [string]$PrivateKeyPath,

    [Parameter(Mandatory = $true)]
    [string]$ExpectedLanIp,

    [string]$TrustedRootPath,

    [string]$IntermediatePath
)

$ErrorActionPreference = "Stop"
$errors = [System.Collections.Generic.List[string]]::new()
$result = [ordered]@{
    action = "certificate-preflight"
    ok = $false
    expectedLanIp = $ExpectedLanIp
    sanIncludesLanIp = $false
    validityOk = $false
    serverAuthEkuOk = $false
    keyAclRestricted = $false
    keyMatchesCertificate = $false
    chainTrusted = $false
    trustSource = if ($TrustedRootPath) { "supplied-root" } else { "system-store" }
    errors = @()
}

function Test-PrivateKeyAcl {
    param([string]$Path)
    $acl = Get-Acl -LiteralPath $Path
    $broadSids = @("S-1-1-0", "S-1-5-11", "S-1-5-32-545", "S-1-5-32-546")
    $found = [System.Collections.Generic.List[string]]::new()
    foreach ($access in @($acl.Access)) {
        if ($access.AccessControlType -ne [System.Security.AccessControl.AccessControlType]::Allow) { continue }
        try {
            $sid = $access.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value
        } catch {
            continue
        }
        if ($broadSids -contains $sid) { $found.Add($sid) }
    }
    return ($found.Count -eq 0)
}

function Get-SanIpAddresses {
    param([System.Security.Cryptography.X509Certificates.X509Certificate2]$Certificate)
    $ips = [System.Collections.Generic.List[string]]::new()
    $textParts = [System.Collections.Generic.List[string]]::new()
    foreach ($extension in @($Certificate.Extensions)) {
        if ($extension.Oid.Value -ne "2.5.29.17") { continue }
        try {
            $san = [System.Security.Cryptography.X509Certificates.X509SubjectAlternativeNameExtension]$extension
            foreach ($address in @($san.EnumerateIPAddresses())) { $ips.Add($address.ToString()) }
        } catch {
            $textParts.Add([string]$extension.Format($false))
        }
    }
    return @{ Ips = @($ips); Text = ($textParts -join " ") }
}

function Test-CertificateKeyMatch {
    param([string]$CertPath, [string]$KeyPath)
    try {
        $method = [System.Security.Cryptography.X509Certificates.X509Certificate2].GetMethod(
            "CreateFromPemFile",
            [Type[]]@([string], [string])
        )
        if ($method) {
            $combined = [System.Security.Cryptography.X509Certificates.X509Certificate2]::CreateFromPemFile($CertPath, $KeyPath)
            try { return [bool]$combined.HasPrivateKey } finally { $combined.Dispose() }
        }
    } catch {
        # Fall through to openssl when the runtime cannot combine PEM files directly.
    }
    $openssl = Get-Command openssl.exe -ErrorAction SilentlyContinue
    if (-not $openssl) { throw "Cannot verify certificate/private-key match: neither .NET CreateFromPemFile nor openssl is available." }
    $certPublic = (& $openssl.Source x509 -in $CertPath -noout -pubkey 2>$null | Out-String).Trim()
    $keyPublic = (& $openssl.Source pkey -in $KeyPath -pubout 2>$null | Out-String).Trim()
    if (-not $certPublic -or -not $keyPublic) { throw "openssl could not read the certificate or private key." }
    return ($certPublic -eq $keyPublic)
}

try {
    if (-not (Test-Path -LiteralPath $CertificatePath -PathType Leaf)) { throw "CertificatePath is not a regular file." }
    if (-not (Test-Path -LiteralPath $PrivateKeyPath -PathType Leaf)) { throw "PrivateKeyPath is not a regular file." }
    foreach ($path in @($CertificatePath, $PrivateKeyPath)) {
        if ((Get-Item -LiteralPath $path).Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            throw "Certificate and private key must not be symbolic links or reparse points."
        }
    }
    $expectedAddress = $null
    if (-not [System.Net.IPAddress]::TryParse($ExpectedLanIp, [ref]$expectedAddress) -or
        $expectedAddress.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
        throw "ExpectedLanIp must be an IPv4 address."
    }

    $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($CertificatePath)
    $now = [DateTime]::UtcNow
    $result.validityOk = ($certificate.NotBefore.ToUniversalTime() -le $now -and $certificate.NotAfter.ToUniversalTime() -ge $now)
    $result.notBefore = $certificate.NotBefore.ToUniversalTime().ToString("o")
    $result.notAfter = $certificate.NotAfter.ToUniversalTime().ToString("o")
    $result.subject = $certificate.Subject
    $result.issuer = $certificate.Issuer
    $result.thumbprintSha1 = $certificate.Thumbprint

    $san = Get-SanIpAddresses -Certificate $certificate
    $result.sanIpAddresses = @($san.Ips)
    $result.sanIncludesLanIp = (@($san.Ips) -contains $expectedAddress.ToString()) -or ([string]$san.Text -match [regex]::Escape($expectedAddress.ToString()))
    if (-not $result.sanIncludesLanIp) { $errors.Add("Certificate SAN does not include the expected LAN IP.") }

    $ekuPresent = $false
    $serverAuthPresent = $false
    foreach ($extension in @($certificate.Extensions)) {
        if ($extension.Oid.Value -ne "2.5.29.37") { continue }
        $ekuPresent = $true
        try {
            $eku = [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]$extension
            foreach ($oid in @($eku.EnhancedKeyUsages)) {
                if ($oid.Value -eq "1.3.6.1.5.5.7.3.1") { $serverAuthPresent = $true }
            }
        } catch {
            $serverAuthPresent = ([string]$extension.Format($false) -match "Server Authentication|1\.3\.6\.1\.5\.5\.7\.3\.1")
        }
    }
    $result.ekuPresent = $ekuPresent
    $result.serverAuthEkuOk = ((-not $ekuPresent) -or $serverAuthPresent)
    if (-not $result.serverAuthEkuOk) { $errors.Add("Certificate EKU is present but does not include serverAuth.") }

    $result.keyAclRestricted = Test-PrivateKeyAcl -Path $PrivateKeyPath
    if (-not $result.keyAclRestricted) { $errors.Add("Private key ACL grants access to a broad principal.") }

    try {
        $result.keyMatchesCertificate = Test-CertificateKeyMatch -CertPath $CertificatePath -KeyPath $PrivateKeyPath
    } catch {
        $errors.Add($_.Exception.Message)
    }
    if (-not $result.keyMatchesCertificate) { $errors.Add("Certificate and private key do not match.") }

    $chain = New-Object System.Security.Cryptography.X509Certificates.X509Chain
    $chain.ChainPolicy.RevocationMode = [System.Security.Cryptography.X509Certificates.X509RevocationMode]::NoCheck
    $chain.ChainPolicy.VerificationFlags = [System.Security.Cryptography.X509Certificates.X509VerificationFlags]::NoFlag
    $trustModeType = [Type]::GetType("System.Security.Cryptography.X509Certificates.X509ChainTrustMode")
    if ($TrustedRootPath -and $trustModeType) {
        if (-not (Test-Path -LiteralPath $TrustedRootPath -PathType Leaf)) { throw "TrustedRootPath is not a regular file." }
        $chain.ChainPolicy.TrustMode = [Enum]::Parse($trustModeType, "CustomRootTrust")
        $root = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($TrustedRootPath)
        $chain.ChainPolicy.CustomTrustStore.Add($root)
    }
    if ($IntermediatePath) {
        if (-not (Test-Path -LiteralPath $IntermediatePath -PathType Leaf)) { throw "IntermediatePath is not a regular file." }
        $chain.ChainPolicy.ExtraStore.Import($IntermediatePath)
    }
    if ($TrustedRootPath -and -not $trustModeType) {
        # Windows PowerShell 5.1 lacks X509ChainTrustMode; use openssl as a read-only fallback.
        $openssl = Get-Command openssl.exe -ErrorAction SilentlyContinue
        if (-not $openssl) { throw "TrustedRootPath requires PowerShell 7/.NET custom-root support or openssl.exe." }
        $verifyArguments = @("verify", "-CAfile", $TrustedRootPath)
        if ($IntermediatePath) { $verifyArguments += @("-untrusted", $IntermediatePath) }
        $verifyArguments += $CertificatePath
        $verifyOutput = (& $openssl.Source @verifyArguments 2>&1 | Out-String).Trim()
        $result.chainTrusted = ($LASTEXITCODE -eq 0)
        if (-not $result.chainTrusted) { $result.chainStatus = @($verifyOutput) }
    } else {
        $result.chainTrusted = $chain.Build($certificate)
    }
    if (-not $result.chainTrusted) {
        $statuses = @($chain.ChainStatus | ForEach-Object { [string]$_.Status })
        if (-not $statuses -and $result.chainStatus) { $statuses = @($result.chainStatus) }
        $result.chainStatus = $statuses
        $errors.Add("Certificate chain validation failed: " + ($statuses -join ", "))
    }
    $chain.Dispose()
} catch {
    $errors.Add($_.Exception.Message)
}

$result.errors = @($errors)
$result.ok = ($errors.Count -eq 0 -and $result.sanIncludesLanIp -and $result.validityOk -and $result.serverAuthEkuOk -and
    $result.keyAclRestricted -and $result.keyMatchesCertificate -and $result.chainTrusted)
$result | ConvertTo-Json -Depth 8
if (-not $result.ok) { exit 1 }
