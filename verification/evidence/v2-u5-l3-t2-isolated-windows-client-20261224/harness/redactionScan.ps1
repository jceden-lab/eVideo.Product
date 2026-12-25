[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$EvidenceDir,
    [Parameter(Mandatory = $true)][string]$OutFile
)
# EVIDEO-V2-U5-L3-T2: secret-material scan over this round's evidence directory.
# Reports counts and file names only; matched text is never printed.
$ErrorActionPreference = 'Stop'
$patterns = @(
    @{ name = 'pem-private-key'; regex = 'PRIVATE KEY' },
    @{ name = 'pem-certificate-body'; regex = 'BEGIN CERTIFICATE' },
    @{ name = 'admin-token-env-name'; regex = 'EV_LICENSE_ADMIN_TOKEN' },
    @{ name = 'long-bearer-token'; regex = '[Bb]earer\s+[A-Za-z0-9_\-\.]{24,}' },
    @{ name = 'refresh-token-literal'; regex = 'refreshToken"\s*:\s*"[A-Za-z0-9_\-]{16,}' },
    @{ name = 'api-key-assignment'; regex = '(?i)api[_\-]?key\s*[:=]\s*["'']?[A-Za-z0-9]{16,}' },
    @{ name = 'base64-private-key-block'; regex = 'MII[A-Za-z0-9+/]{40,}' }
)
$skip = @('evidence-manifest.json', 'redaction-scan.json', 'redactionScan.ps1')
$files = @(Get-ChildItem -LiteralPath $EvidenceDir -Recurse -File -Force | Where-Object { $skip -notcontains $_.Name })
$findings = @()
$total = 0
foreach ($p in $patterns) {
    $hits = @()
    foreach ($f in $files) {
        $text = ''
        try { $text = [IO.File]::ReadAllText($f.FullName) } catch { continue }
        $m = [regex]::Matches($text, $p.regex)
        if ($m.Count -gt 0) { $hits += [ordered]@{ file = $f.FullName.Substring($EvidenceDir.Length + 1); matches = $m.Count } }
    }
    $count = 0
    foreach ($h in $hits) { $count += $h.matches }
    $total += $count
    $findings += [ordered]@{ pattern = $p.name; matches = $count; files = $hits }
}
$result = [ordered]@{
    capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    evidenceDir = $EvidenceDir
    filesScanned = $files.Count
    skippedFiles = $skip
    note = 'Counts and file names only; matched text is never emitted. Synthetic probe identifiers (e.g. ev-t2-probe-*) are intentionally present in harness probes and are not credentials.'
    totalMatches = $total
    findings = $findings
}
[IO.File]::WriteAllText($OutFile, ($result | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("redaction scan: files=" + $files.Count + " totalMatches=" + $total)
foreach ($f in $findings) { if ($f.matches -gt 0) { Write-Output ("  " + $f.pattern + ": " + $f.matches + " in " + (($f.files | ForEach-Object { $_.file }) -join ', ')) } }
