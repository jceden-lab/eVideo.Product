[CmdletBinding()]
param(
    [string]$TlsDirectory = "C:\ProgramData\eVideo\LicenseTlsPreflight-20261224",
    [int]$CaDays = 30,
    [int]$LeafDays = 14
)

$ErrorActionPreference = "Stop"
$openssl = "C:\Program Files\OpenSSL-Win64\bin\openssl.exe"
$userSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value

if (Test-Path -LiteralPath $TlsDirectory) { throw "TLS directory already exists; refusing to overwrite." }
New-Item -ItemType Directory -Path $TlsDirectory -Force | Out-Null

# 收紧 ACL：移除继承与宽泛主体，只保留当前用户、SYSTEM、Administrators（与授权数据目录同一口径）。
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
    if ($LASTEXITCODE -ne 0) { throw ("openssl failed: " + $Arguments[0] + " " + $Arguments[1]) }
    return $output
}

Push-Location $TlsDirectory
try {
    # 临时 CA（本次 T0 专用，不安装到任何信任存储）
    Invoke-OpenSsl @("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256",
        "-keyout", "ca.key", "-out", "ca.pem", "-days", "$CaDays",
        "-subj", "/CN=eVideo U5-L3 T0 Temporary Root CA",
        "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
        "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-addext", "subjectKeyIdentifier=hash") | Out-Null

    # 对照用无关 CA（只用于"错误 CA 校验失败"负向测试）
    Invoke-OpenSsl @("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256",
        "-keyout", "untrusted-ca.key", "-out", "untrusted-ca.pem", "-days", "$CaDays",
        "-subj", "/CN=eVideo U5-L3 T0 Untrusted Control CA",
        "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
        "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-addext", "subjectKeyIdentifier=hash") | Out-Null

    $extPath = Join-Path $TlsDirectory "leaf-ext.cnf"
    [System.IO.File]::WriteAllText($extPath, @"
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=IP:127.0.0.1
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid,issuer
"@, (New-Object System.Text.UTF8Encoding($false)))

    Invoke-OpenSsl @("req", "-newkey", "rsa:2048", "-nodes", "-sha256",
        "-keyout", "leaf.key", "-out", "leaf.csr",
        "-subj", "/CN=eVideo U5-L3 T0 Loopback Leaf") | Out-Null

    Invoke-OpenSsl @("x509", "-req", "-in", "leaf.csr", "-CA", "ca.pem", "-CAkey", "ca.key",
        "-CAcreateserial", "-out", "leaf.pem", "-days", "$LeafDays", "-sha256",
        "-extfile", "leaf-ext.cnf") | Out-Null
} finally {
    Pop-Location
}

# 文件级 ACL 也收紧到同一组主体（目录已是受保护 DACL，文件继承即可；显式确认）。
foreach ($file in @("ca.key", "ca.pem", "untrusted-ca.key", "untrusted-ca.pem", "leaf.key", "leaf.pem")) {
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
    $basicConstraints = ((& $openssl x509 -in $Path -noout -ext basicConstraints 2>&1 | Out-String) -replace "X509v3 Basic Constraints:\s*", "").Trim()
    $keyUsage = ((& $openssl x509 -in $Path -noout -ext keyUsage 2>&1 | Out-String) -replace "X509v3 Key Usage:\s*", "").Trim()
    $eku = ((& $openssl x509 -in $Path -noout -ext extendedKeyUsage 2>&1 | Out-String) -replace "X509v3 Extended Key Usage:\s*", "").Trim()
    $pubKey = ((& $openssl x509 -in $Path -noout -pubkey 2>&1 | Out-String).Trim() -split "`r?`n")[0]
    $sigAlg = (($text -split "`r?`n" | Where-Object { $_ -match "Signature Algorithm" }) | Select-Object -First 1).Trim()
    $pubAlg = (($text -split "`r?`n" | Where-Object { $_ -match "Public Key Algorithm|Public-Key" }) | ForEach-Object { $_.Trim() })
    return [ordered]@{
        path = $Path
        subject = $subject
        issuer = $issuer
        serial = $serial
        notBefore = $notBefore
        notAfter = $notAfter
        sha1Fingerprint = $sha1
        sha256Fingerprint = $sha256
        san = $san
        basicConstraints = $basicConstraints
        keyUsage = $keyUsage
        extendedKeyUsage = $eku
        signatureAlgorithm = $sigAlg
        publicKeyInfo = $pubAlg
    }
}

$caPath = Join-Path $TlsDirectory "ca.pem"
$leafPath = Join-Path $TlsDirectory "leaf.pem"
$otherCaPath = Join-Path $TlsDirectory "untrusted-ca.pem"

$verifyGood = (& $openssl verify -CAfile $caPath -purpose sslserver $leafPath 2>&1 | Out-String).Trim()
$verifyGoodCode = $LASTEXITCODE
$verifyOther = (& $openssl verify -CAfile $otherCaPath -purpose sslserver $leafPath 2>&1 | Out-String).Trim()
$verifyOtherCode = $LASTEXITCODE
$leafPub = ((& $openssl x509 -in $leafPath -noout -pubkey 2>&1 | Out-String).Trim())
$leafKeyPub = ((& $openssl pkey -in (Join-Path $TlsDirectory "leaf.key") -pubout 2>&1 | Out-String).Trim())
$caIsSelfSigned = ((& $openssl verify -CAfile $caPath $caPath 2>&1 | Out-String).Trim())

$aclDir = (& icacls.exe $TlsDirectory 2>&1 | Out-String).Trim()
$aclFiles = [ordered]@{}
foreach ($file in @("ca.key", "leaf.key", "ca.pem", "leaf.pem")) {
    $aclFiles[$file] = (& icacls.exe (Join-Path $TlsDirectory $file) 2>&1 | Out-String).Trim()
}

$result = [ordered]@{
    generatedAt = (Get-Date).ToString("o")
    directory = $TlsDirectory
    opensslVersion = ((& $openssl version 2>&1 | Out-String).Trim())
    ca = Get-CertFacts -Path $caPath
    leaf = Get-CertFacts -Path $leafPath
    untrustedControlCa = Get-CertFacts -Path $otherCaPath
    chain = [ordered]@{
        leafIssuerEqualsCaSubject = ((Get-CertFacts -Path $leafPath).issuer -eq (Get-CertFacts -Path $caPath).subject)
        opensslVerifyWithCaExitCode = $verifyGoodCode
        opensslVerifyWithCa = $verifyGood
        opensslVerifyWithUntrustedCaExitCode = $verifyOtherCode
        opensslVerifyWithUntrustedCa = $verifyOther
        caSelfVerify = $caIsSelfSigned
        leafKeyMatchesCertificate = ($leafPub -eq $leafKeyPub)
        leafIsCa = ((Get-CertFacts -Path $leafPath).basicConstraints -match "CA:TRUE")
        caIsCa = ((Get-CertFacts -Path $caPath).basicConstraints -match "CA:TRUE")
    }
    acl = [ordered]@{
        userSid = $userSid
        directory = $aclDir
        files = $aclFiles
    }
    files = @(Get-ChildItem -LiteralPath $TlsDirectory -Force | ForEach-Object { [ordered]@{ name = $_.Name; bytes = $_.Length } })
    privateKeyMaterialIncluded = $false
}

$result | ConvertTo-Json -Depth 8
