[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$LauncherPath,
    [Parameter(Mandatory = $true)][string]$OutDir,
    [Parameter(Mandatory = $true)][string]$LicenseServiceUrl,
    [switch]$StripSystemCaVariable,
    [int]$WaitSeconds = 30
)

# EVIDEO-V2-U5-L3-T1c step 7:
# Builds the environment block exactly as a fresh interactive logon would see it
# (HKLM machine variables overlaid with HKCU user variables, then explicit overrides),
# starts the real built Desktop launcher with that block, and verifies - by reading the
# live child environment block - whether the launcher forwarded NODE_USE_SYSTEM_CA to bun.exe.
# Only processes that descend from the launcher started here are terminated afterwards.
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$launchStamp = (Get-Date).ToUniversalTime()

$fresh = @{}
foreach ($entry in [Environment]::GetEnvironmentVariables("Machine").GetEnumerator()) { $fresh[[string]$entry.Key] = [string]$entry.Value }
foreach ($entry in [Environment]::GetEnvironmentVariables("User").GetEnumerator()) { $fresh[[string]$entry.Key] = [string]$entry.Value }
$registryValue = $fresh["NODE_USE_SYSTEM_CA"]
if ($StripSystemCaVariable) { $fresh.Remove("NODE_USE_SYSTEM_CA") }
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

function Get-ProcessTable {
    return @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine, CreationDate)
}

function Get-Descendants {
    param([int]$RootPid, $Table)
    $seen = New-Object System.Collections.Generic.HashSet[int]
    [void]$seen.Add($RootPid)
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($row in $Table) {
            if ($seen.Contains([int]$row.ProcessId)) { continue }
            if ($seen.Contains([int]$row.ParentProcessId)) { [void]$seen.Add([int]$row.ProcessId); $changed = $true }
        }
    }
    return $seen
}

$bunChild = $null
$table = @()
$deadline = (Get-Date).AddSeconds($WaitSeconds)
do {
    Start-Sleep -Milliseconds 500
    $table = Get-ProcessTable
    $desc = Get-Descendants -RootPid $launcherPid -Table $table
    $bunChild = $table | Where-Object { $desc.Contains([int]$_.ProcessId) -and $_.Name -eq "bun.exe" } | Select-Object -First 1
} while (-not $bunChild -and (Get-Date) -lt $deadline)

$result = [ordered]@{
    capturedAt = (Get-Date).ToString("o")
    launcherPath = $LauncherPath
    licenseServiceUrlOverride = $LicenseServiceUrl
    stripSystemCaVariable = [bool]$StripSystemCaVariable
    freshLogonEnvironment = [ordered]@{
        NODE_USE_SYSTEM_CA = $registryValue
        variableCount = $fresh.Count
    }
    launcherPid = $launcherPid
    launcherExitedEarly = $launcher.HasExited
    bunChildFound = [bool]$bunChild
    processTree = @()
    launcherEnvironment = $null
    bunChildEnvironment = $null
    cleanup = $null
}

if ($bunChild) {
    $table = Get-ProcessTable
    $desc = Get-Descendants -RootPid $launcherPid -Table $table
    $result.processTree = @($table | Where-Object { $desc.Contains([int]$_.ProcessId) } | ForEach-Object {
        [ordered]@{ pid = [int]$_.ProcessId; parentPid = [int]$_.ParentProcessId; name = $_.Name; commandLine = $_.CommandLine }
    })
    & (Join-Path $PSScriptRoot "readProcessEnvironment.ps1") -ProcessId $launcherPid -OutFile (Join-Path $OutDir "launcher-process-env.json") | Out-Null
    & (Join-Path $PSScriptRoot "readProcessEnvironment.ps1") -ProcessId ([int]$bunChild.ProcessId) -OutFile (Join-Path $OutDir "bun-child-process-env.json") | Out-Null
    $result.launcherEnvironment = Get-Content -LiteralPath (Join-Path $OutDir "launcher-process-env.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    $result.bunChildEnvironment = Get-Content -LiteralPath (Join-Path $OutDir "bun-child-process-env.json") -Raw -Encoding UTF8 | ConvertFrom-Json
}

# Cleanup: terminate only the process tree started by this probe.
$allTable = Get-ProcessTable
$descSet = Get-Descendants -RootPid $launcherPid -Table $allTable
$killOrder = @($allTable | Where-Object { $descSet.Contains([int]$_.ProcessId) -and [int]$_.ProcessId -ne $launcherPid } | Sort-Object { if ($_.Name -eq "bun.exe") { 0 } else { 1 } })
$stopped = @()
foreach ($row in $killOrder) {
    try { Stop-Process -Id ([int]$row.ProcessId) -Force -ErrorAction SilentlyContinue; $stopped += [int]$row.ProcessId } catch { }
}
try { if (-not $launcher.HasExited) { $launcher.Kill(); $stopped += $launcherPid } } catch { }
Start-Sleep -Seconds 1
$remaining = @(Get-CimInstance Win32_Process | Where-Object { $descSet.Contains([int]$_.ProcessId) } | ForEach-Object { [int]$_.ProcessId })
$result.cleanup = [ordered]@{ stoppedPids = $stopped; remainingPids = $remaining }

$result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $OutDir "launcher-env-probe.json") -Encoding UTF8
Write-Output ("bunChildFound=" + $result.bunChildFound + " launcherPid=" + $launcherPid + " out=" + $OutDir)
