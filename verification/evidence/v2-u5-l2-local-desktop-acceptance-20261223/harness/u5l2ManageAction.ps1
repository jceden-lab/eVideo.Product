[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("Start", "Stop", "Restart", "Status", "Health")]
    [string]$Action,

    [Parameter(Mandatory = $true)]
    [string]$DataDirectory,

    [Parameter(Mandatory = $true)]
    [string]$ResultFile,

    [string]$BunPath
)

# U5-L2 loopback harness wrapper around the U5-L1 lifecycle script.
# Why: Start spawns a long-running license service that inherits the caller stdout pipe, so capturing
# that output through a pipe blocks until the service exits. Start-Process redirects output to files and
# waits only for the lifecycle script itself; { exitCode, text } is written to ResultFile.
# The admin credential is inherited through the process environment only (EV_LICENSE_ADMIN_TOKEN);
# this script never reads, echoes or persists it. ASCII-only on purpose: Windows PowerShell 5.1 decodes
# a BOM-less script with the ANSI code page.
$ErrorActionPreference = "Stop"
$manage = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..\toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1")).Path
$stamp = [guid]::NewGuid().ToString("N")
$outFile = Join-Path ([System.IO.Path]::GetTempPath()) ("evideo-u5l2-manage-" + $Action + "-" + $stamp + ".stdout.txt")
$errFile = Join-Path ([System.IO.Path]::GetTempPath()) ("evideo-u5l2-manage-" + $Action + "-" + $stamp + ".stderr.txt")

$argumentList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$manage`"", "-Action", $Action, "-DataDirectory", "`"$DataDirectory`"")
if ($Action -eq "Start" -and $BunPath) { $argumentList += @("-BunPath", "`"$BunPath`"") }

$process = Start-Process -FilePath "powershell.exe" -ArgumentList $argumentList -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru
# Cache the process handle before it exits; otherwise ExitCode may be unavailable in Windows PowerShell 5.1.
$null = $process.Handle
if (-not $process.WaitForExit(180000)) {
    try { $process.Kill() } catch { }
    $code = -1
} else {
    $code = $process.ExitCode
}

$text = ""
if (Test-Path -LiteralPath $outFile) {
    $stream = [System.IO.File]::Open($outFile, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $reader = New-Object System.IO.StreamReader($stream)
        try { $text = $reader.ReadToEnd() } finally { $reader.Dispose() }
    } finally {
        $stream.Dispose()
    }
}

$payload = [ordered]@{ exitCode = $code; text = $text }
[System.IO.File]::WriteAllText($ResultFile, ($payload | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding($false)))
exit 0
