[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$LauncherPath,
    [Parameter(Mandatory = $true)][string]$OutFile,
    [Parameter(Mandatory = $true)][string]$LicenseServiceUrl,
    [int]$SettleSeconds = 15
)

# EVIDEO-V2-U5-L3-T1c: starts the real built dev Desktop launcher with a fresh logon-style
# environment (machine + user registry variables + EV_LICENSE_SERVICE_URL override), lets it
# settle, records the process tree / listening ports / established TLS connections owned by
# the launched tree, then terminates only that tree.
$ErrorActionPreference = "Stop"
$fresh = @{}
foreach ($entry in [Environment]::GetEnvironmentVariables("Machine").GetEnumerator()) { $fresh[[string]$entry.Key] = [string]$entry.Value }
foreach ($entry in [Environment]::GetEnvironmentVariables("User").GetEnumerator()) { $fresh[[string]$entry.Key] = [string]$entry.Value }
$fresh["EV_LICENSE_SERVICE_URL"] = $LicenseServiceUrl

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $LauncherPath
$psi.WorkingDirectory = Split-Path -Parent $LauncherPath
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $false
$psi.EnvironmentVariables.Clear()
foreach ($key in $fresh.Keys) { $psi.EnvironmentVariables[$key] = $fresh[$key] }
$launcher = [System.Diagnostics.Process]::Start($psi)
$launcherPid = $launcher.Id

function Get-DescendantSet {
    param([int]$RootPid)
    $table = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine, CreationDate)
    $seen = New-Object System.Collections.Generic.HashSet[int]
    [void]$seen.Add($RootPid)
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($row in $table) {
            if ($seen.Contains([int]$row.ProcessId)) { continue }
            if ($seen.Contains([int]$row.ParentProcessId)) { [void]$seen.Add([int]$row.ProcessId); $changed = $true }
        }
    }
    return @{ table = $table; set = $seen }
}

$deadline = (Get-Date).AddSeconds(30)
do {
    Start-Sleep -Milliseconds 500
    $snapshot = Get-DescendantSet -RootPid $launcherPid
    $bun = $snapshot.table | Where-Object { $snapshot.set.Contains([int]$_.ProcessId) -and $_.Name -eq "bun.exe" } | Select-Object -First 1
} while (-not $bun -and (Get-Date) -lt $deadline)

Start-Sleep -Seconds $SettleSeconds
$snapshot = Get-DescendantSet -RootPid $launcherPid
$desc = $snapshot.set
$children = @($snapshot.table | Where-Object { $desc.Contains([int]$_.ProcessId) })
$pids = @($children | ForEach-Object { [int]$_.ProcessId })
$tcp = @(Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $pids -contains [int]$_.OwningProcess } | ForEach-Object {
    [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; remoteAddress = [string]$_.RemoteAddress; remotePort = [int]$_.RemotePort; state = [string]$_.State; owningProcess = [int]$_.OwningProcess }
})
$titles = @($children | ForEach-Object {
    $p = Get-Process -Id ([int]$_.ProcessId) -ErrorAction SilentlyContinue
    if ($p -and $p.MainWindowTitle) { [ordered]@{ pid = [int]$_.ProcessId; name = $_.Name; title = $p.MainWindowTitle } }
})
$result = [ordered]@{
    capturedAt = (Get-Date).ToString("o")
    launcherPath = $LauncherPath
    licenseServiceUrlOverride = $LicenseServiceUrl
    launcherPid = $launcherPid
    bunChildFound = [bool]$bun
    settleSeconds = $SettleSeconds
    processTree = @($children | ForEach-Object { [ordered]@{ pid = [int]$_.ProcessId; parentPid = [int]$_.ParentProcessId; name = $_.Name; commandLine = $_.CommandLine } })
    windowTitles = $titles
    tcpConnections = $tcp
}

$killOrder = @($children | Where-Object { [int]$_.ProcessId -ne $launcherPid } | Sort-Object { if ($_.Name -eq "bun.exe") { 0 } else { 1 } })
$stopped = @()
foreach ($row in $killOrder) {
    try { Stop-Process -Id ([int]$row.ProcessId) -Force -ErrorAction SilentlyContinue; $stopped += [int]$row.ProcessId } catch { }
}
try { if (-not $launcher.HasExited) { $launcher.Kill(); $stopped += $launcherPid } } catch { }
Start-Sleep -Seconds 1
$result.cleanup = [ordered]@{ stoppedPids = $stopped; remainingPids = @(Get-CimInstance Win32_Process | Where-Object { $desc.Contains([int]$_.ProcessId) } | ForEach-Object { [int]$_.ProcessId }) }
$result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("bunChildFound=" + [bool]$bun + " launcherPid=" + $launcherPid + " killed=" + ($stopped -join ","))
