[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$JobFile,
    [Parameter(Mandatory = $true)][string]$ExpectOut,
    [int]$TimeoutSec = 180
)
# EVIDEO-V2-U5-L3-T2 host-side job dispatcher: copies one job script into the .wsb control folder
# (mapped into the guest as C:\EVControl) and waits for the guest to write the expected output file.
$ErrorActionPreference = 'Stop'
$stage = Join-Path $env:TEMP 'evideo-t2-iso2-20261224'
$out = Join-Path $stage 'out'
$target = Join-Path $out $ExpectOut
$beforeMtime = $null
if (Test-Path -LiteralPath $target) { $beforeMtime = (Get-Item -LiteralPath $target).LastWriteTimeUtc }
$before = 0
$progress = Join-Path $out 'progress.log'
if (Test-Path -LiteralPath $progress) { $before = (Get-Item -LiteralPath $progress).Length }
Copy-Item -LiteralPath $JobFile -Destination (Join-Path $stage 'control\job.ps1') -Force
$sw = [Diagnostics.Stopwatch]::StartNew()
while ($true) {
    $present = Test-Path -LiteralPath $target
    $fresh = $present -and (($null -eq $beforeMtime) -or ((Get-Item -LiteralPath $target).LastWriteTimeUtc -ne $beforeMtime))
    if ($fresh) { break }
    if ($sw.Elapsed.TotalSeconds -ge $TimeoutSec) { Write-Output ("TIMEOUT after " + $TimeoutSec + "s waiting for " + $ExpectOut); break }
    Start-Sleep -Milliseconds 400
}
Write-Output ("job deployed: " + (Split-Path -Leaf $JobFile) + " waited=" + [math]::Round($sw.Elapsed.TotalSeconds, 1) + "s outputExists=" + (Test-Path -LiteralPath $target))
if (Test-Path -LiteralPath $progress) {
    $text = [IO.File]::ReadAllText($progress)
    if ($text.Length -gt $before) { Write-Output ($text.Substring($before).TrimEnd()) } else { Write-Output "(no new progress lines)" }
}
