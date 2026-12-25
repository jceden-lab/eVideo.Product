[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Directory,
    [Parameter(Mandatory = $true)][string]$OutFile
)

# Sanity scan of the new evidence directory only: no private key material, no PEM certificate bodies,
# no admin token values and no bearer token values may be persisted in evidence.
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath $Directory).Path
$begin = "-----BEGIN "
$patterns = @(
    @{ name = "privateKeyMarker"; regex = ($begin + "[A-Z0-9 ]*PRIVATE KEY-----") },
    @{ name = "certificatePemBody"; regex = ($begin + "CERTIFICATE-----") },
    @{ name = "adminTokenValue"; regex = 'EV_LICENSE_ADMIN_TOKEN["'']?\s*[:=]\s*["'']?[A-Za-z0-9+/=_\-]{16,}' },
    @{ name = "bearerTokenValue"; regex = '(?i)bearer\s+[A-Za-z0-9._~+/=\-]{24,}' }
)
$findings = @()
$files = @(Get-ChildItem -LiteralPath $root -Recurse -Force -File)
foreach ($file in $files) {
    $text = $null
    try { $text = [System.IO.File]::ReadAllText($file.FullName) } catch { continue }
    foreach ($pattern in $patterns) {
        $match = [regex]::Match($text, $pattern.regex)
        if ($match.Success) {
            $findings += [ordered]@{ file = $file.FullName.Substring($root.Length + 1); pattern = $pattern.name; matchedLength = $match.Length }
        }
    }
}
$result = [ordered]@{
    scannedAt = (Get-Date).ToString("o")
    directory = $root
    filesScanned = $files.Count
    patterns = @($patterns | ForEach-Object { $_.name })
    findings = $findings
    ok = ($findings.Count -eq 0)
}
$result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("files=" + $files.Count + " findings=" + $findings.Count + " ok=" + $result.ok)
