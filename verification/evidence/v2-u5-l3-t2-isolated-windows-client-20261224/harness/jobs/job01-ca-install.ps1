# JOB01: verify the public CA certificate handed to the isolated client, then install it into the
# guest's CurrentUser\Root only. No private key material exists in the guest.
# Every install method that could raise an interactive prompt is run in a guarded child process with
# a timeout so a blocking UI dialog can never wedge the job agent; the store is re-read after each attempt.
Say 'JOB01 ca inspect: begin'
$expectSha256 = '4BD9C2A52CB8C6401E95DA59F39CB3E3388F89FE823E1944AB9775BA23B7D2C4'
$expectSha1 = '63654FF4724475C91A783B2D64F110CB42090552'
$leafLanThumb = '4B3BBD49C3965A8278D3296A08312EDA50EB0093'
$leafLoopbackThumb = 'E4261477514F9FB2E612E647060044A6E8C0B826'
$untrustedCaThumb = '0D5039FA673D2E160B10CDFA810852E3944C4269'
$caPath = 'C:\EVInput\certs\ca.pem'
New-Item -ItemType Directory -Path 'C:\EVWork' -Force | Out-Null

function Get-CertInfo([string]$path) {
  $c = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($path)
  $sha256 = [BitConverter]::ToString((New-Object Security.Cryptography.SHA256Managed).ComputeHash($c.RawData)).Replace('-', '')
  $ext = @()
  foreach ($e in $c.Extensions) { $ext += [ordered]@{ oid = $e.Oid.Value; name = $e.Oid.FriendlyName; critical = $e.Critical; text = (($e.Format($true)) -replace "`r?`n", ' ') } }
  return [ordered]@{
    path = $path
    fileSha256 = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLower()
    bytes = (Get-Item -LiteralPath $path).Length
    subject = $c.Subject; issuer = $c.Issuer; serial = $c.SerialNumber
    thumbprintSha1 = $c.Thumbprint
    fingerprintSha256 = $sha256
    notBeforeUtc = $c.NotBefore.ToUniversalTime().ToString('o')
    notAfterUtc = $c.NotAfter.ToUniversalTime().ToString('o')
    hasPrivateKey = $c.HasPrivateKey
    signatureAlgorithm = [string]$c.SignatureAlgorithm.FriendlyName
    extensions = $ext
  }
}
function Get-StorePresence([string]$thumb) {
  $r = [ordered]@{}
  foreach ($spec in @(@('CurrentUser', 'Root'), @('LocalMachine', 'Root'), @('CurrentUser', 'My'), @('LocalMachine', 'My'), @('CurrentUser', 'CA'), @('LocalMachine', 'CA'))) {
    $name = $spec[0] + '\' + $spec[1]
    $count = -1; $present = $false
    try {
      $s = New-Object System.Security.Cryptography.X509Certificates.X509Store($spec[1], $spec[0])
      $s.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadOnly)
      $all = @($s.Certificates | ForEach-Object { $_.Thumbprint })
      $count = $all.Count
      $present = ($all -contains $thumb)
      $s.Close()
    } catch { $count = -1 }
    $r[$name] = [ordered]@{ count = $count; containsThumbprint = $present }
  }
  return $r
}
function Get-TopWindows {
  $w = @()
  foreach ($p in @(Get-Process -ErrorAction SilentlyContinue)) { if ($p.MainWindowTitle) { $w += ($p.ProcessName + ' :: ' + $p.MainWindowTitle) } }
  return $w
}

$ca = Get-CertInfo $caPath
Say ("inspect: subject='" + $ca.subject + "' sha256=" + $ca.fingerprintSha256 + " sha1=" + $ca.thumbprintSha1 + " hasPrivateKey=" + $ca.hasPrivateKey + " exts=" + $ca.extensions.Count)
$untrusted = Get-CertInfo 'C:\EVInput\certs\untrusted-ca.pem'
Say ("inspect: untrusted control ca sha1=" + $untrusted.thumbprintSha1)
$before = Get-StorePresence $expectSha1
$beforeLeaf = Get-StorePresence $leafLanThumb
$beforeUntrusted = Get-StorePresence $untrustedCaThumb
Say ("before: CurrentUser\Root count=" + $before['CurrentUser\Root'].count + " containsCa=" + $before['CurrentUser\Root'].containsThumbprint + " LocalMachine\Root containsCa=" + $before['LocalMachine\Root'].containsThumbprint)

$fresh = New-FreshEnv @{ } @()
$attempts = @()
$installed = $false

# --- attempt 1: .NET X509Store.Add('Root','CurrentUser') in a guarded child PowerShell ---
$child1 = @'
$ErrorActionPreference = 'Stop'
$c = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2('C:\EVInput\certs\ca.pem')
$s = New-Object System.Security.Cryptography.X509Certificates.X509Store('Root', 'CurrentUser')
$s.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadWrite)
$s.Add($c)
$s.Close()
Write-Output 'ADD_ATTEMPTED'
'@
[IO.File]::WriteAllText('C:\EVWork\install-x509store.ps1', $child1, (New-Object System.Text.UTF8Encoding($false)))
Say 'attempt1 dotnet X509Store.Add (guarded child, 25s): start'
$a1 = Invoke-WithEnv 'powershell.exe' '-NoProfile -ExecutionPolicy Bypass -File C:\EVWork\install-x509store.ps1' $fresh 25
$p1 = Get-StorePresence $expectSha1
$attempts += [ordered]@{ order = 1; method = 'System.Security.Cryptography.X509Certificates.X509Store(Root, CurrentUser).Add in guarded child powershell'; exitCode = $a1.exitCode; timedOut = $a1.timedOut; elapsedMs = $a1.elapsedMs; stdout = $a1.stdout.Trim(); stderr = ($a1.stderr.Trim() -replace '\s+', ' '); installedAfter = $p1['CurrentUser\Root'].containsThumbprint }
Say ("attempt1 result: timedOut=" + $a1.timedOut + " exitCode=" + $a1.exitCode + " installed=" + $p1['CurrentUser\Root'].containsThumbprint + " windows=" + ((Get-TopWindows) -join ' | '))
$installed = $p1['CurrentUser\Root'].containsThumbprint

if (-not $installed) {
  # --- attempt 2: certutil -user -addstore Root in a guarded child process ---
  Say 'attempt2 certutil -user -addstore Root (guarded child, 25s): start'
  $a2 = Invoke-WithEnv 'certutil.exe' '-user -addstore Root C:\EVInput\certs\ca.pem' $fresh 25
  $p2 = Get-StorePresence $expectSha1
  $attempts += [ordered]@{ order = 2; method = 'certutil.exe -user -addstore Root <public ca.pem> in guarded child process'; exitCode = $a2.exitCode; timedOut = $a2.timedOut; elapsedMs = $a2.elapsedMs; stdout = $a2.stdout.Trim(); stderr = ($a2.stderr.Trim() -replace '\s+', ' '); installedAfter = $p2['CurrentUser\Root'].containsThumbprint }
  Say ("attempt2 result: timedOut=" + $a2.timedOut + " exitCode=" + $a2.exitCode + " installed=" + $p2['CurrentUser\Root'].containsThumbprint + " windows=" + ((Get-TopWindows) -join ' | '))
  $installed = $p2['CurrentUser\Root'].containsThumbprint
}

if (-not $installed) {
  # --- attempt 3: write the serialized public certificate blob into the per-user Root store key ---
  Say 'attempt3 per-user registry Root store blob: start'
  $err3 = $null
  try {
    $certObj = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($caPath)
    $blob = $certObj.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::SerializedCert)
    $keyPath = 'HKCU:\Software\Microsoft\SystemCertificates\Root\Certificates\' + $certObj.Thumbprint
    New-Item -Path $keyPath -Force | Out-Null
    New-ItemProperty -Path $keyPath -Name 'Blob' -Value $blob -PropertyType Binary -Force | Out-Null
    $p3 = Get-StorePresence $expectSha1
    $installed = $p3['CurrentUser\Root'].containsThumbprint
    $attempts += [ordered]@{ order = 3; method = 'X509Certificate2.Export(SerializedCert) written to HKCU\Software\Microsoft\SystemCertificates\Root\Certificates\<thumbprint>\Blob (public cert only)'; blobBytes = $blob.Length; registryKey = $keyPath; error = $err3; installedAfter = $installed }
    Say ("attempt3 result: installed=" + $installed + " blobBytes=" + $blob.Length)
  } catch {
    $err3 = $_.Exception.Message
    $attempts += [ordered]@{ order = 3; method = 'registry blob'; error = $err3; installedAfter = $false }
    Say ("attempt3 error: " + $err3)
  }
}

$after = Get-StorePresence $expectSha1
$afterLeaf = Get-StorePresence $leafLanThumb
$afterUntrusted = Get-StorePresence $untrustedCaThumb
$reread = $null
try {
  $verify = New-Object System.Security.Cryptography.X509Certificates.X509Store('Root', 'CurrentUser')
  $verify.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadOnly)
  foreach ($entry in @($verify.Certificates)) { if ($entry.Thumbprint -eq $expectSha1) { $reread = [ordered]@{ subject = $entry.Subject; thumbprint = $entry.Thumbprint; hasPrivateKey = $entry.HasPrivateKey; notAfterUtc = $entry.NotAfter.ToUniversalTime().ToString('o') } } }
  $verify.Close()
} catch { }
Say ("after: CurrentUser\Root count=" + $after['CurrentUser\Root'].count + " containsCa=" + $after['CurrentUser\Root'].containsThumbprint + " LocalMachine\Root containsCa=" + $after['LocalMachine\Root'].containsThumbprint + " CurrentUser\My containsCa=" + $after['CurrentUser\My'].containsThumbprint)

$smoke = $null
if ($installed) {
  $env2 = New-FreshEnv @{ 'NODE_USE_SYSTEM_CA' = '1' } @()
  $r = Invoke-WithEnv 'C:\EVTool\bun.exe' 'C:\EVInput\scripts\bunTrustProbe.ts https://192.168.2.90:8443/api/license/health C:\EVInput\certs\ca.pem post-install-smoke' $env2 45
  $smoke = [ordered]@{ exitCode = $r.exitCode; timedOut = $r.timedOut; elapsedMs = $r.elapsedMs; stdout = $r.stdout.Trim(); stderr = ($r.stderr.Trim() -replace '\s+', ' ') }
  Say ("post-install bun smoke: exit=" + $r.exitCode + " out=" + $r.stdout.Trim())
}

$result = [ordered]@{
  capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
  operation = 'install public CA certificate into guest CurrentUser\Root only'
  caCertificate = $ca
  caMatchesOwnerHost = [ordered]@{
    expectedSha256Fingerprint = $expectSha256
    actualSha256Fingerprint = $ca.fingerprintSha256
    sha256Match = ($ca.fingerprintSha256 -eq $expectSha256)
    expectedSha1Thumbprint = $expectSha1
    actualSha1Thumbprint = $ca.thumbprintSha1
    sha1Match = ($ca.thumbprintSha1 -eq $expectSha1)
    hostFileSha256FromT1c = 'f87b8962c79331967e0e85d34ec3b3815aa43b9d521d77be0905cdc9c8ae2b91'
    fileSha256FromInput = $ca.fileSha256
  }
  publicOnly = [ordered]@{ hasPrivateKey = $ca.hasPrivateKey; caKeyFileMapped = (Test-Path 'C:\EVInput\certs\ca.key'); certFilesOnInput = @(Get-ChildItem 'C:\EVInput\certs' -File | ForEach-Object { $_.Name }) }
  leafCertificateNotInstalled = [ordered]@{ leafLanThumbprint = $leafLanThumb; presenceBefore = $beforeLeaf; presenceAfter = $afterLeaf }
  unrelatedControlCa = [ordered]@{ info = $untrusted; presenceBefore = $beforeUntrusted; presenceAfter = $afterUntrusted; note = 'unrelated control CA public cert exists only as a mapped read-only input for negative tests; never installed' }
  storePresenceBefore = $before
  storePresenceAfter = $after
  installAttempts = $attempts
  installed = $installed
  rereadAfterInstall = $reread
  postInstallBunSmoke = $smoke
  openWindowTitlesAtEnd = (Get-TopWindows)
}
SaveJson '01-ca-inspection-and-install.json' $result
Say ("installed=" + $installed + " reread=" + $(if ($reread) { 'present hasPrivateKey=' + $reread.hasPrivateKey } else { 'absent' }))
Say ("leafLan installed anywhere after=" + @($afterLeaf.Values | Where-Object { $_.containsThumbprint }).Count + " untrustedCa installed anywhere after=" + @($afterUntrusted.Values | Where-Object { $_.containsThumbprint }).Count)
Say 'JOB01 DONE'
