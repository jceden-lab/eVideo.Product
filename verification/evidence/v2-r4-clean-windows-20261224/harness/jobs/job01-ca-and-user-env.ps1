. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job01: trust + user environment inside the disposable guest only.
# Installs ONLY the public owner CA into CurrentUser\Root and sets the USER variable
# NODE_USE_SYSTEM_CA=1. Nothing is written to the host.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job01 CA install + user env start'
$r = [ordered]@{}
$r.capturedAt = (Get-Date).ToString('o')

function Get-StoreInfo([string]$name, [string]$loc) {
  $s = New-Object Security.Cryptography.X509Certificates.X509Store($name, $loc)
  $s.Open('ReadOnly')
  $tp = @($s.Certificates | ForEach-Object { $_.Thumbprint })
  $s.Close()
  return @{ count = $tp.Count; thumbprints = $tp }
}
$caTp = (New-Object Security.Cryptography.X509Certificates.X509Certificate2('C:\EVInput\ca\ca.pem')).Thumbprint
$leafTp = '4B3BBD49C3965A8278D3296A08312EDA50EB0093'

$before = @{}
foreach ($st in @(@('Root','CurrentUser'), @('Root','LocalMachine'), @('CA','CurrentUser'), @('CA','LocalMachine'), @('My','CurrentUser'), @('My','LocalMachine'))) {
  $before["$($st[1])\$($st[0])"] = Get-StoreInfo $st[0] $st[1]
}
$r.before = @{}
foreach ($k in $before.Keys) { $r.before[$k] = @{ count = $before[$k].count; containsOwnerCa = ($before[$k].thumbprints -contains $caTp); containsLanLeaf = ($before[$k].thumbprints -contains $leafTp) } }

$out = & certutil.exe -user -addstore Root 'C:\EVInput\ca\ca.pem' 2>&1
$r.certutilExitCode = $LASTEXITCODE
$r.certutilOutput = @($out | ForEach-Object { "$_" })
Write-EvLog "certutil exit=$($r.certutilExitCode)"

$after = @{}
foreach ($st in @(@('Root','CurrentUser'), @('Root','LocalMachine'), @('CA','CurrentUser'), @('CA','LocalMachine'), @('My','CurrentUser'), @('My','LocalMachine'))) {
  $after["$($st[1])\$($st[0])"] = Get-StoreInfo $st[0] $st[1]
}
$r.after = @{}
foreach ($k in $after.Keys) { $r.after[$k] = @{ count = $after[$k].count; containsOwnerCa = ($after[$k].thumbprints -contains $caTp); containsLanLeaf = ($after[$k].thumbprints -contains $leafTp) } }
$r.ownerCaSha1Thumbprint = $caTp
$r.lanLeafSha1Thumbprint = $leafTp
$r.caOnlyInCurrentUserRoot = ($after['CurrentUser\Root'].thumbprints -contains $caTp) -and (-not ($after['LocalMachine\Root'].thumbprints -contains $caTp))

# User-scope environment variable (guest only).
[Environment]::SetEnvironmentVariable('NODE_USE_SYSTEM_CA', '1', 'User')
$r.userEnv = @{
  registryHkcuEnvironment = (Get-ItemProperty 'HKCU:\Environment').NODE_USE_SYSTEM_CA
  machineRegistry = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' -ErrorAction SilentlyContinue).NODE_USE_SYSTEM_CA
  readBackUser = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'User')
  nodeExtraCaCertsUser = [Environment]::GetEnvironmentVariable('NODE_EXTRA_CA_CERTS', 'User')
  nodeTlsRejectUnauthorizedUser = [Environment]::GetEnvironmentVariable('NODE_TLS_REJECT_UNAUTHORIZED', 'User')
}

# Trust check with the Windows system store (.NET / SChannel based).
try {
  $h = Invoke-WebRequest -Uri 'https://192.168.2.90:8443/api/license/health' -UseBasicParsing -TimeoutSec 15
  $r.dotnetHttpsHealth = @{ ok = $true; status = [int]$h.StatusCode; body = $h.Content }
} catch { $r.dotnetHttpsHealth = @{ ok = $false; error = $_.Exception.Message } }

$curl = & curl.exe -sS -o NUL -w '%{http_code} ssl_verify_result=%{ssl_verify_result}' 'https://192.168.2.90:8443/api/license/health' 2>&1
$r.schannelCurl = @{ exitCode = $LASTEXITCODE; output = @($curl | ForEach-Object { "$_" }) }
$curl2 = & curl.exe -sS --ssl-no-revoke -o NUL -w '%{http_code} ssl_verify_result=%{ssl_verify_result}' 'https://192.168.2.90:8443/api/license/health' 2>&1
$r.schannelCurlNoRevoke = @{ exitCode = $LASTEXITCODE; output = @($curl2 | ForEach-Object { "$_" }) }
Write-EvLog "curl exit=$($r.schannelCurl.exitCode) curl(no-revoke) exit=$($r.schannelCurlNoRevoke.exitCode)"

# Does the already-running Explorer shell see the new user variable? (read-only PEB probe)
$explorer = Get-Process explorer | Select-Object -First 1
if ($explorer) {
  $tmp = Join-Path $global:EvOut 'explorer-env-probe.json'
  & 'C:\EVInput\scripts\guest-readProcessEnv.ps1' -ProcessId $explorer.Id -OutFile $tmp | Out-Null
  $r.explorerEnvironmentAfterSet = (Get-Content -Raw -LiteralPath $tmp | ConvertFrom-Json)
  Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
}
$r.ownProcessEnv = @{ NODE_USE_SYSTEM_CA = $env:NODE_USE_SYSTEM_CA }

Save-EvJson $r '01-ca-and-user-env.json' | Out-Null
Write-EvLog 'job01 done'
