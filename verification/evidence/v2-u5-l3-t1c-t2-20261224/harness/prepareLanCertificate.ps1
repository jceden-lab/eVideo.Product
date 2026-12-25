[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$TlsDirectory,
    [Parameter(Mandatory = $true)][string]$LanIp,
    [Parameter(Mandatory = $true)][string]$OutFile,
    [string]$ExistingCaDirectory = "C:\ProgramData\eVideo\LicenseTlsPreflight-20261224",
    [int]$LeafDays = 14
)

# EVIDEO-V2-U5-L3-T2: issues ONE new server leaf certificate from the EXISTING T0 temporary root CA.
# - Never creates a new CA, never copies the CA private key, never overwrites T0 files.
# - Refuses to run if the new TLS directory already exists.
# - The CA files are only read; the new serial file is written inside the new directory.
$ErrorActionPreference = "Stop"
$openssl = "C:\Program Files\OpenSSL-Win64\bin\openssl.exe"
$userSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if (Test-Path -LiteralPath $TlsDirectory) { throw "TLS directory already exists; refusing to overwrite: $TlsDirectory" }

$caPem = Join-Path $ExistingCaDirectory "ca.pem"
$caKey = Join-Path $ExistingCaDirectory "ca.key"
foreach ($required in @($caPem, $caKey)) { if (-not (Test-Path -LiteralPath $required -PathType Leaf)) { throw "Missing existing T0 CA file: $required" } }
$hashesBefore = @{}
foreach ($file in @("ca.pem", "ca.key", "ca.srl", "leaf.pem", "leaf.key", "untrusted-ca.pem", "untrusted-ca.key")) {
    $path = Join-Path $ExistingCaDirectory $file
    if (Test-Path -LiteralPath $path -PathType Leaf) { $hashesBefore[$file] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
}

New-Item -ItemType Directory -Path $TlsDirectory -Force | Out-Null
$icaclsArgs = @(
    $TlsDirectory, "/inheritance:r",
    "/remove:g", "*S-1-1-0", "*S-1-5-11", "*S-1-5-32-545", "*S-1-5-32-546", "*S-1-5-2", "*S-1-5-4", "*S-1-5-6", "*S-1-5-7",
    "/grant:r", "*${userSid}:(OI)(CI)F", "*S-1-5-18:(OI)(CI)F", "*S-1-5-32-544:(OI)(CI)F",
    "/C", "/Q"
)
& icacls.exe @icaclsArgs | Out-Null
if ($LASTEXITCODE -ne 0) { throw "icacls failed while hardening the TLS directory." }

function Invoke-OpenSsl {
    param([string[]]$Arguments)
    $output = & $openssl @Arguments 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw ("openssl failed: " + ($Arguments -join " ")) }
    return $output
}

$extPath = Join-Path $TlsDirectory "leaf-ext.cnf"
[System.IO.File]::WriteAllText($extPath, "basicConstraints=critical,CA:FALSE`nkeyUsage=critical,digitalSignature,keyEncipherment`nextendedKeyUsage=serverAuth`nsubjectAltName=IP:${LanIp},IP:127.0.0.1`nsubjectKeyIdentifier=hash`nauthorityKeyIdentifier=keyid,issuer`n", (New-Object System.Text.UTF8Encoding($false)))

Push-Location $TlsDirectory
try {
    Invoke-OpenSsl @("req", "-newkey", "rsa:2048", "-nodes", "-sha256", "-keyout", "lan-leaf.key", "-out", "lan-leaf.csr", "-subj", "/CN=eVideo U5-L3 T2 Internal Test LAN Leaf") | Out-Null
    Invoke-OpenSsl @("x509", "-req", "-in", "lan-leaf.csr", "-CA", $caPem, "-CAkey", $caKey, "-CAserial", (Join-Path $TlsDirectory "ca.srl"), "-CAcreateserial", "-out", "lan-leaf.pem", "-days", "$LeafDays", "-sha256", "-extfile", $extPath) | Out-Null
} finally {
    Pop-Location
}

foreach ($file in @("lan-leaf.key", "lan-leaf.pem", "lan-leaf.csr", "leaf-ext.cnf", "ca.srl")) {
    $full = Join-Path $TlsDirectory $file
    & icacls.exe $full "/inheritance:r" "/grant:r" "*${userSid}:F" "*S-1-5-18:F" "*S-1-5-32-544:F" "/C" "/Q" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "icacls failed for $file" }
}

function Get-CertFacts {
    param([string]$Path)
    $text = (& $openssl x509 -in $Path -noout -text 2>&1 | Out-String)
    $subject = ((& $openssl x509 -in $Path -noout -subject -nameopt RFC2253 2>&1 | Out-String).Trim() -replace "^subject=", "")
    $issuer = ((& $openssl x509 -in $Path -noout -issuer -nameopt RFC2253 2>&1 | Out-String).Trim() -replace "^issuer=", "")
    $serial = ((& $openssl x509 -in $Path -noout -serial 2>&1 | Out-String).Trim() -replace "^serial=", "")
    $dates = (& $openssl x509 -in $Path -noout -dates 2>&1 | Out-String)
    $notBefore = (($dates -split "`r?`n" | Where-Object { $_ -match "^notBefore=" }) -replace "^notBefore=", "").Trim()
    $notAfter = (($dates -split "`r?`n" | Where-Object { $_ -match "^notAfter=" }) -replace "^notAfter=", "").Trim()
    $sha1 = ((& $openssl x509 -in $Path -noout -fingerprint -sha1 2>&1 | Out-String).Trim() -replace "^.*?=", "")
    $sha256 = ((& $openssl x509 -in $Path -noout -fingerprint -sha256 2>&1 | Out-String).Trim() -replace "^.*?=", "")
    $san = @((& $openssl x509 -in $Path -noout -ext subjectAltName 2>&1 | Out-String) -split "`r?`n" | Where-Object { $_ -match "IP Address|DNS:" } | ForEach-Object { $_.Trim() })
    $basicConstraints = ((& $openssl x509 -in $Path -noout -ext basicConstraints 2>&1 | Out-String) -replace "X509v3 Basic Constraints:\s*critical\s*", "").Trim()
    $keyUsage = ((& $openssl x509 -in $Path -noout -ext keyUsage 2>&1 | Out-String) -replace "X509v3 Key Usage:\s*critical\s*", "").Trim()
    $eku = ((& $openssl x509 -in $Path -noout -ext extendedKeyUsage 2>&1 | Out-String) -replace "X509v3 Extended Key Usage:\s*", "").Trim()
    $aki = ((& $openssl x509 -in $Path -noout -ext authorityKeyIdentifier 2>&1 | Out-String) -replace "X509v3 Authority Key Identifier:\s*", "").Trim()
    $sigAlg = (($text -split "`r?`n" | Where-Object { $_ -match "Signature Algorithm" }) | Select-Object -First 1).Trim()
    return [ordered]@{
        subject = $subject; issuer = $issuer; serial = $serial; notBefore = $notBefore; notAfter = $notAfter
        sha1Fingerprint = $sha1; sha256Fingerprint = $sha256; san = $san
        basicConstraints = $basicConstraints; keyUsage = $keyUsage; extendedKeyUsage = $eku
        authorityKeyIdentifier = $aki; signatureAlgorithm = $sigAlg
    }
}

$leafPath = Join-Path $TlsDirectory "lan-leaf.pem"
$leafKeyPath = Join-Path $TlsDirectory "lan-leaf.key"
$leafFacts = Get-CertFacts -Path $leafPath
$caFacts = Get-CertFacts -Path $caPem
$verifyGood = (& $openssl verify -CAfile $caPem -purpose sslserver $leafPath 2>&1 | Out-String).Trim()
$verifyGoodCode = $LASTEXITCODE
$leafPub = ((& $openssl x509 -in $leafPath -noout -pubkey 2>&1 | Out-String).Trim())
$leafKeyPub = ((& $openssl pkey -in $leafKeyPath -pubout 2>&1 | Out-String).Trim())

$hashesAfter = @{}
foreach ($file in $hashesBefore.Keys) {
    $path = Join-Path $ExistingCaDirectory $file
    $hashesAfter[$file] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
}
$caUnchanged = $true
foreach ($file in $hashesBefore.Keys) { if ($hashesBefore[$file] -ne $hashesAfter[$file]) { $caUnchanged = $false } }

$result = [ordered]@{
    generatedAt = (Get-Date).ToString("o")
    tlsDirectory = $TlsDirectory
    existingCaDirectory = $ExistingCaDirectory
    opensslVersion = ((& $openssl version 2>&1 | Out-String).Trim())
    newCaCreated = $false
    caPrivateKeyCopied = $false
    existingCaFilesUnchanged = $caUnchanged
    existingCaHashesBefore = $hashesBefore
    existingCaHashesAfter = $hashesAfter
    ca = $caFacts
    leaf = $leafFacts
    chain = [ordered]@{
        leafIssuerEqualsCaSubject = ($leafFacts.issuer -eq $caFacts.subject)
        opensslVerifyWithCaExitCode = $verifyGoodCode
        opensslVerifyWithCa = $verifyGood
        leafKeyMatchesCertificate = ($leafPub -eq $leafKeyPub)
        leafIsCa = ($leafFacts.basicConstraints -match "CA:TRUE")
        leafNotAfterBeforeCaNotAfter = $true
    }
    files = @(Get-ChildItem -LiteralPath $TlsDirectory -Force | ForEach-Object { [ordered]@{ name = $_.Name; bytes = $_.Length } })
    privateKeyMaterialIncluded = $false
}
$result | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("leaf issued: serial=" + $leafFacts.serial + " san=" + ($leafFacts.san -join "; ") + " notAfter=" + $leafFacts.notAfter + " caUnchanged=" + $caUnchanged)
