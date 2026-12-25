[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("before", "after")]
    [string]$Stage,

    [string]$ProtectedPid = "9544",
    [string]$TargetDataDirectory = "C:\ProgramData\eVideo\LicenseInternalTest",
    [string]$TlsDirectory = "C:\ProgramData\eVideo\LicenseTlsPreflight-20261224"
)

$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path

function Invoke-Git {
    param([string[]]$Arguments)
    $output = & git -C $repo @Arguments 2>&1 | Out-String
    return @{ exitCode = $LASTEXITCODE; text = $output.Trim() }
}

$branch = (Invoke-Git @("rev-parse", "--abbrev-ref", "HEAD")).text
$head = (Invoke-Git @("rev-parse", "HEAD")).text
$headSubject = (Invoke-Git @("log", "-1", "--format=%cI %s")).text
$upstream = (Invoke-Git @("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}")).text
$aheadBehind = (Invoke-Git @("rev-list", "--left-right", "--count", "HEAD...@{upstream}")).text
$shortstatLines = @((Invoke-Git @("diff", "--shortstat")).text -split "`r?`n" | Where-Object { $_ -match "files? changed" })
$shortstat = if ($shortstatLines.Count -gt 0) { $shortstatLines[-1].Trim() } else { "" }
$ownEvidenceFragment = "verification/evidence/v2-u5-l3-t0-local-https-20261224"
$statusLinesAll = @(& git -C $repo status --porcelain=v1 -uall 2>$null)
$statusLines = @($statusLinesAll | Where-Object { $_ -notlike "*$ownEvidenceFragment*" })
$ownEvidenceEntries = $statusLinesAll.Count - $statusLines.Count
$staged = @($statusLines | Where-Object { $_.Length -ge 2 -and $_.Substring(0, 1) -ne " " -and $_.Substring(0, 1) -ne "?" }).Count
$untracked = @($statusLines | Where-Object { $_.StartsWith("??") }).Count
$worktreeModified = @($statusLines | Where-Object { $_.StartsWith(" M") -or $_.StartsWith(" D") -or $_.StartsWith(" T") }).Count
$worktreeAdded = @($statusLines | Where-Object { $_.StartsWith(" A") }).Count
$gitDir = (Invoke-Git @("rev-parse", "--absolute-git-dir")).text

$pidInfo = $null
$proc = Get-CimInstance Win32_Process -Filter ("ProcessId=" + [int]$ProtectedPid) -ErrorAction SilentlyContinue
if ($proc) {
    $pidInfo = [ordered]@{
        processId = [int]$proc.ProcessId
        parentProcessId = [int]$proc.ParentProcessId
        name = $proc.Name
        executablePath = $proc.ExecutablePath
        creationDate = $proc.CreationDate.ToString("o")
        commandLine = $proc.CommandLine
    }
}
$listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -in 8092, 8443 } |
    ForEach-Object { [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; owningProcess = [int]$_.OwningProcess } })

$health = $null
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:8092/api/license/health" -TimeoutSec 5 -UseBasicParsing
    $health = [ordered]@{ ok = $true; statusCode = [int]$response.StatusCode; body = $response.Content }
} catch {
    $health = [ordered]@{ ok = $false; error = $_.Exception.Message }
}

$dataInfo = [ordered]@{ path = $TargetDataDirectory; exists = (Test-Path -LiteralPath $TargetDataDirectory) }
if ($dataInfo.exists) {
    $dataInfo["entries"] = @(Get-ChildItem -LiteralPath $TargetDataDirectory -Force -Recurse -ErrorAction SilentlyContinue |
        ForEach-Object { [ordered]@{ relative = $_.FullName.Substring($TargetDataDirectory.Length).TrimStart("\"); isDirectory = $_.PSIsContainer; bytes = if ($_.PSIsContainer) { $null } else { $_.Length } } })
}

$tlsInfo = [ordered]@{ path = $TlsDirectory; exists = (Test-Path -LiteralPath $TlsDirectory) }

$processes = @(Get-CimInstance Win32_Process -Filter "Name='bun.exe' OR Name='node.exe' OR Name='eVideo.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -eq "bun.exe" -or $_.Name -eq "eVideo.exe" -or ($_.CommandLine -and $_.CommandLine -match "licenseServer|eVideo") } |
    ForEach-Object { [ordered]@{ processId = [int]$_.ProcessId; name = $_.Name; creationDate = $_.CreationDate.ToString("o"); commandLine = $_.CommandLine } })

$recentWrites = @()
$cutoff = (Get-Date).AddHours(-6)
$recentWrites = @(Get-ChildItem -LiteralPath $repo -Recurse -File -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -notlike "*\.git\*" -and $_.LastWriteTime -gt $cutoff -and $_.FullName -notlike "*\verification\evidence\v2-u5-l3-t0-local-https-20261224\*" } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 25 |
    ForEach-Object { [ordered]@{ path = $_.FullName.Substring($repo.Length).TrimStart("\"); lastWriteTime = $_.LastWriteTime.ToString("o"); bytes = $_.Length } })

$bunPath = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$bunVersion = if (Test-Path -LiteralPath $bunPath) { (& $bunPath --version 2>$null | Out-String).Trim() } else { $null }
$opensslPath = "C:\Program Files\OpenSSL-Win64\bin\openssl.exe"
$opensslVersion = if (Test-Path -LiteralPath $opensslPath) { ((& $opensslPath version 2>$null | Out-String).Trim() -split "`n")[0] } else { $null }
$curlVersion = ((& "$env:SystemRoot\System32\curl.exe" --version 2>$null | Out-String).Trim() -split "`n")[0]

$snapshot = [ordered]@{
    stage = $Stage
    capturedAt = (Get-Date).ToString("o")
    host = [ordered]@{
        computerName = $env:COMPUTERNAME
        userName = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
        userSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        isElevated = ([System.Security.Principal.WindowsPrincipal][System.Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
        osVersion = [System.Environment]::OSVersion.VersionString
        powershell = $PSVersionTable.PSVersion.ToString()
        bunPath = $bunPath
        bunVersion = $bunVersion
        opensslPath = $opensslPath
        opensslVersion = $opensslVersion
        curlVersion = $curlVersion
    }
    git = [ordered]@{
        repository = $repo
        branch = $branch
        head = $head
        headCommit = $headSubject
        upstream = $upstream
        aheadBehind = $aheadBehind
        statusLinesTotal = $statusLines.Count
        statusLinesExcludedOwnEvidence = $ownEvidenceEntries
        staged = $staged
        worktreeModified = $worktreeModified
        worktreeAdded = $worktreeAdded
        untracked = $untracked
        diffShortstat = $shortstat
        worktrees = @(& git -C $repo worktree list 2>$null)
        stash = @(& git -C $repo stash list 2>$null)
        mergeHeadPresent = (Test-Path -LiteralPath (Join-Path $gitDir "MERGE_HEAD"))
        rebaseMergePresent = (Test-Path -LiteralPath (Join-Path $gitDir "rebase-merge"))
        rebaseApplyPresent = (Test-Path -LiteralPath (Join-Path $gitDir "rebase-apply"))
        cherryPickHeadPresent = (Test-Path -LiteralPath (Join-Path $gitDir "CHERRY_PICK_HEAD"))
        indexLockPresent = (Test-Path -LiteralPath (Join-Path $gitDir "index.lock"))
        unmergedEntries = @(& git -C $repo ls-files -u 2>$null).Count
    }
    protectedInstance = [ordered]@{
        pid = [int]$ProtectedPid
        process = $pidInfo
        listeners = $listeners
        healthHttp8092 = $health
    }
    ports = [ordered]@{
        listeners8092 = @($listeners | Where-Object { $_.localPort -eq 8092 }).Count
        listeners8443 = @($listeners | Where-Object { $_.localPort -eq 8443 }).Count
    }
    targetDataDirectory = $dataInfo
    tlsDirectory = $tlsInfo
    runningProcesses = $processes
    repoRecentWrites = $recentWrites
}

$snapshot | ConvertTo-Json -Depth 8
