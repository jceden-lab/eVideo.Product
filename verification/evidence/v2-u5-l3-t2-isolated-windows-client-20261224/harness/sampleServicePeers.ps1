[CmdletBinding()]
param(
    [int]$Seconds = 45,
    [int]$IntervalMs = 120,
    [string]$OutFile = ''
)
# EVIDEO-V2-U5-L3-T2 host-side (server-side) socket observation.
# Read-only: samples the host TCP table for the licence service listener on port 8443 and records the
# distinct TCP peer addresses/states it saw. request.socket.remoteAddress in the service is exactly the
# TCP peer address of these connections (no proxy in front of the listener).
$ErrorActionPreference = 'Continue'
$sw = [Diagnostics.Stopwatch]::StartNew()
$seen = @{}
$samples = New-Object System.Collections.ArrayList
$sampleCount = 0
while ($sw.Elapsed.TotalSeconds -lt $Seconds) {
    $sampleCount++
    try {
        foreach ($c in @(Get-NetTCPConnection -LocalPort 8443 -ErrorAction SilentlyContinue)) {
            $key = '{0}:{1}|{2}:{3}|{4}|{5}' -f $c.LocalAddress, $c.LocalPort, $c.RemoteAddress, $c.RemotePort, $c.State, $c.OwningProcess
            if (-not $seen.ContainsKey($key)) {
                $seen[$key] = [ordered]@{
                    localAddress = [string]$c.LocalAddress
                    localPort = [int]$c.LocalPort
                    remoteAddress = [string]$c.RemoteAddress
                    remotePort = [int]$c.RemotePort
                    state = [string]$c.State
                    owningProcess = [int]$c.OwningProcess
                    firstSeenUtc = (Get-Date).ToUniversalTime().ToString('o')
                }
                [void]$samples.Add($seen[$key])
            }
        }
    } catch { }
    Start-Sleep -Milliseconds $IntervalMs
}
$svc = Get-Process -Id 46032 -ErrorAction SilentlyContinue
$out = [ordered]@{
    capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    tool = 'Get-NetTCPConnection -LocalPort 8443 (host TCP table, read-only sampling)'
    windowSeconds = $Seconds
    intervalMs = $IntervalMs
    sampleIterations = $sampleCount
    servicePid = 46032
    serviceProcessName = if ($svc) { $svc.ProcessName } else { $null }
    distinctConnections = @($samples)
    distinctRemoteAddresses = @($samples | ForEach-Object { $_.remoteAddress } | Sort-Object -Unique)
}
if ($OutFile) {
    [IO.File]::WriteAllText($OutFile, ($out | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding($false)))
    Write-Output ("sampler written: " + $OutFile + " samples=" + $sampleCount + " distinct=" + $samples.Count + " remotes=" + ($out.distinctRemoteAddresses -join ','))
}
