[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Label,
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][string]$CaPath,
    [Parameter(Mandatory = $true)][string]$BunPath,
    [Parameter(Mandatory = $true)][string]$OutFile,
    [switch]$WithSystemCa,
    [string]$ProbeScript = "bunTrustProbe.ts"
)

# Launches a brand-new Bun 1.4.4 child process with an explicitly controlled environment block.
# WithSystemCa: child gets NODE_USE_SYSTEM_CA=1 (same value as the persisted HKCU\Environment entry).
# Without it: the child gets a clean TLS-related environment (no NODE_* / SSL_* CA overrides).
$ErrorActionPreference = "Stop"
$saved = @{}
foreach ($name in @("NODE_USE_SYSTEM_CA", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "SSL_CERT_FILE")) {
    $saved[$name] = [Environment]::GetEnvironmentVariable($name, "Process")
    [Environment]::SetEnvironmentVariable($name, $null, "Process")
}
if ($WithSystemCa) { [Environment]::SetEnvironmentVariable("NODE_USE_SYSTEM_CA", "1", "Process") }
try {
    $probe = Join-Path $PSScriptRoot $ProbeScript
    $output = & $BunPath $probe $Url $CaPath $Label 2>&1 | Out-String
    $exitCode = $LASTEXITCODE
} finally {
    foreach ($name in $saved.Keys) { [Environment]::SetEnvironmentVariable($name, $saved[$name], "Process") }
}
$output | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("exit=" + $exitCode + " out=" + $OutFile)
Write-Output $output.Trim()
