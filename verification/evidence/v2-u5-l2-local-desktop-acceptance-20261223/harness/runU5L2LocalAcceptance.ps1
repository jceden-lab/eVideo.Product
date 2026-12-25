[CmdletBinding()]
param(
    [string]$DataDirectory = (Join-Path $env:USERPROFILE "eVideoAcceptance\u5l2-license-internal-test-20261223")
)

# EVIDEO-V2-U5-L2 本机 Desktop 授权人工验收 —— 可自动化部分的采集脚本。
# 只做四件事：只读采集基线/保护核对 → 用 U5-L1 生命周期脚本启动隔离 internal-test 授权服务 →
# 运行回环夹具（WP1/WP3/WP2-WP4 自动化前置、WP5 代表性入口分类）→ 记录服务状态与结果。
# 管理凭据只在内存中生成并经进程环境传递，不写入脚本、证据、日志或仓库。
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
$evidenceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$logs = Join-Path $evidenceRoot "logs"
$data = Join-Path $evidenceRoot "data"
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$manage = Join-Path $repoRoot "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1"
$utf8 = New-Object System.Text.UTF8Encoding($false)
New-Item -ItemType Directory -Path $logs -Force | Out-Null
New-Item -ItemType Directory -Path $data -Force | Out-Null

function Write-Log([string]$name, [string]$content) {
    [System.IO.File]::WriteAllText((Join-Path $logs $name), $content, $utf8)
}

function Write-Json([string]$name, $value) {
    [System.IO.File]::WriteAllText((Join-Path $data $name), (($value | ConvertTo-Json -Depth 12) + "`n"), $utf8)
}

$actualBun = (& $bun --version 2>$null | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $actualBun -ne "1.4.4") { throw "Locked Bun 1.4.4 is required; got $actualBun" }

# ---------------------------------------------------------------------------
# 1. 只读基线
# ---------------------------------------------------------------------------
$porcelain = @(& git -C $repoRoot status --porcelain=v1 2>&1 | ForEach-Object { [string]$_ })
$tracked = @($porcelain | Where-Object { $_ -notmatch '^\?\?' })
$untracked = @($porcelain | Where-Object { $_ -match '^\?\?' })
$baseline = [ordered]@{
    capturedAt = (Get-Date -Format o)
    branch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>&1 | Out-String).Trim()
    head = (& git -C $repoRoot rev-parse HEAD 2>&1 | Out-String).Trim()
    upstream = (& git -C $repoRoot rev-parse --abbrev-ref "@{upstream}" 2>&1 | Out-String).Trim()
    aheadBehind = (& git -C $repoRoot status --short --branch 2>&1 | Select-Object -First 1 | Out-String).Trim()
    staged = @(& git -C $repoRoot diff --cached --name-only 2>&1).Count
    stash = @(& git -C $repoRoot stash list 2>&1 | Where-Object { $_ }).Count
    trackedModifiedEntries = $tracked.Count
    untrackedEntries = $untracked.Count
    mergeHeadPresent = Test-Path -LiteralPath (Join-Path $repoRoot ".git\MERGE_HEAD")
    rebaseHeadPresent = Test-Path -LiteralPath (Join-Path $repoRoot ".git\REBASE_HEAD")
    cherryPickHeadPresent = Test-Path -LiteralPath (Join-Path $repoRoot ".git\CHERRY_PICK_HEAD")
    worktrees = @(& git -C $repoRoot worktree list 2>&1 | ForEach-Object { [string]$_ })
}
Write-Json "git-baseline.json" $baseline

$toolchain = [ordered]@{
    capturedAt = (Get-Date -Format o)
    bunLocked = $actualBun
    bunLockedPath = $bun
    bunPathVersion = if (Get-Command bun.exe -ErrorAction SilentlyContinue) { (& bun.exe --version 2>$null | Out-String).Trim() } else { $null }
    node = (& node --version 2>$null | Out-String).Trim()
    git = (& git --version 2>$null | Out-String).Trim()
    powershell = $PSVersionTable.PSVersion.ToString()
    os = [System.Environment]::OSVersion.VersionString
    dataDirectory = $DataDirectory
}
Write-Json "toolchain.json" $toolchain

# ---------------------------------------------------------------------------
# 2. 受保护产物核对（R3 安装包、R3/U2/U3/U4/U5 证据目录、主工作区 V2 构建制品）
# ---------------------------------------------------------------------------
$verifyScript = Join-Path $repoRoot "verification\evideoVerify.ts"
$protected = [System.Collections.Generic.List[object]]::new()
$protectedNames = @(
    "v2-r3-data-path-fix-20261221",
    "v2-r3-minimal-isolation-20261221",
    "v2-r3-windows-installation-20261221",
    "v2-r3-windows-sandbox-acceptance-20261221",
    "v2-r3-windows-sandbox-run-20261221",
    "v2-r3a-product-identity-20261218",
    "v2-u2-license-service-20261222",
    "v2-u3-desktop-license-20261222",
    "v2-u3-desktop-license-acceptance-20261222",
    "v2-u4-local-server-license-20261222",
    "v2-u4-plugin-server-gateway-20261222",
    "v2-u5-2-engineering-gap-closure-20261223",
    "v2-u5-l1-internal-license-test-readiness-20261223"
)
foreach ($name in $protectedNames) {
    $directory = Join-Path (Join-Path $repoRoot "verification\evidence") $name
    $output = & $bun $verifyScript verify-manifest --dir $directory 2>&1 | Out-String
    $code = $LASTEXITCODE
    $parsed = $null
    try { $parsed = $output | ConvertFrom-Json } catch { }
    $protected.Add([ordered]@{
        name = $name
        exitCode = $code
        ok = if ($parsed) { [bool]$parsed.ok } else { $false }
        checked = if ($parsed) { [int]$parsed.checked } else { 0 }
        missing = if ($parsed) { @($parsed.missing).Count } else { -1 }
        mismatched = if ($parsed) { @($parsed.mismatched).Count } else { -1 }
        extra = if ($parsed) { @($parsed.extra).Count } else { -1 }
    })
    if ($code -ne 0 -or -not $parsed -or -not $parsed.ok) { throw "Protected evidence verification failed: $name" }
}
Write-Json "protected-evidence-verification.json" $protected

$installers = @(
    [ordered]@{ path = "out/r3DataPathFixArtifacts/20261221-154000/v1/eVideo-Setup-1.0.0-Offline.exe"; expectedSha256 = "73ad915a94e7579bde574c3e26a2118085a927573b9a15b899c02e9f4f2cabbf" },
    [ordered]@{ path = "out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe"; expectedSha256 = "613917bd3ff4a7c3d76f30c4a89a250b3223bc0bb9236d0d8049e944ae1642f3" }
)
$installerResults = [System.Collections.Generic.List[object]]::new()
foreach ($entry in $installers) {
    $full = Join-Path $repoRoot $entry.path
    if (Test-Path -LiteralPath $full -PathType Leaf) {
        $actual = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLowerInvariant()
        $installerResults.Add([ordered]@{
            path = $entry.path
            exists = $true
            bytes = (Get-Item -LiteralPath $full).Length
            sha256 = $actual
            expectedSha256 = $entry.expectedSha256
            matches = ($actual -eq $entry.expectedSha256)
        })
        if ($actual -ne $entry.expectedSha256) { throw "Protected installer hash mismatch: $($entry.path)" }
    } else {
        $installerResults.Add([ordered]@{ path = $entry.path; exists = $false; expectedSha256 = $entry.expectedSha256 })
        throw "Protected installer missing: $($entry.path)"
    }
}
Write-Json "protected-installers.json" $installerResults

$priorProtectedPath = Join-Path $repoRoot "verification\evidence\v2-u5-l1-internal-license-test-readiness-20261223\data\protected-main-artifacts.json"
$priorProtected = @(Get-Content -LiteralPath $priorProtectedPath -Raw | ConvertFrom-Json)
$mainArtifacts = [System.Collections.Generic.List[object]]::new()
foreach ($entry in $priorProtected) {
    $full = Join-Path $repoRoot $entry.path
    if (Test-Path -LiteralPath $full -PathType Leaf) {
        $item = Get-Item -LiteralPath $full
        # U5-L1 快照的 lastWriteTime 只保留到秒（ConvertTo-Json 的本地化 DateTime 文本），因此按 1 秒容差比较。
        $priorTime = [DateTime]::Parse([string]$entry.lastWriteTime, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind)
        $sameTime = [Math]::Abs(($item.LastWriteTime.ToUniversalTime() - $priorTime.ToUniversalTime()).TotalMilliseconds) -lt 1000
        $mainArtifacts.Add([ordered]@{
            path = $entry.path
            exists = $true
            bytes = $item.Length
            priorBytes = [int64]$entry.bytes
            lastWriteTime = $item.LastWriteTime.ToString("o")
            priorLastWriteTime = $priorTime.ToString("o")
            toleranceMs = 1000
            unchanged = ($item.Length -eq [int64]$entry.bytes -and $sameTime)
        })
        if (-not ($item.Length -eq [int64]$entry.bytes -and $sameTime)) { throw "Protected main artifact changed: $($entry.path)" }
    } else {
        $mainArtifacts.Add([ordered]@{ path = $entry.path; exists = $false; priorBytes = [int64]$entry.bytes })
        throw "Protected main artifact missing: $($entry.path)"
    }
}
Write-Json "protected-main-artifacts.json" $mainArtifacts

# ---------------------------------------------------------------------------
# 3. 启动隔离 internal-test 授权服务（管理凭据只在内存与进程环境）
# ---------------------------------------------------------------------------
$tokenBytes = New-Object byte[] 24
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($tokenBytes)
$adminToken = ($tokenBytes | ForEach-Object { $_.ToString("x2") }) -join ""
$env:EV_LICENSE_ADMIN_TOKEN = $adminToken

# 生命周期脚本 Start 会派生常驻的授权服务进程并继承调用方 stdout 管道；
# 用管道捕获输出会一直等到服务退出（实测挂起）。改为 Start-Process 重定向到文件，只等待脚本进程本身。
function Read-SharedText {
    # Start 的输出重定向句柄会被派生的常驻服务进程继承，文件在服务运行期间保持占用；
    # 用 FileShare.ReadWrite 共享读取，避免 “being used by another process”。
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return "" }
    $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $reader = New-Object System.IO.StreamReader($stream)
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    } finally {
        $stream.Dispose()
    }
}

function Invoke-Manage {
    param([string]$Action, [string]$LogName)
    $outFile = Join-Path $logs $LogName
    $errFile = Join-Path $logs ($LogName -replace '\.txt$', '.stderr.txt')
    $argumentList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$manage`"", "-Action", $Action, "-DataDirectory", "`"$DataDirectory`"")
    if ($Action -eq "Start") { $argumentList += @("-BunPath", "`"$bun`"") }
    $process = Start-Process -FilePath "powershell.exe" -ArgumentList $argumentList -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru
    $null = $process.Handle
    if (-not $process.WaitForExit(180000)) {
        try { $process.Kill() } catch { }
        throw "License server lifecycle action timed out: $Action"
    }
    $text = ""
    $text = Read-SharedText -Path $outFile
    $parsed = $null
    try { $parsed = $text | ConvertFrom-Json } catch { }
    return [ordered]@{ exitCode = $process.ExitCode; text = $text; json = $parsed }
}

$startExit = 1
$liveExit = 1
$overall = $false
try {
    $start = Invoke-Manage -Action "Start" -LogName "01-server-start.txt"
    $startExit = $start.exitCode
    if ($startExit -ne 0) { throw "Internal-test License Server failed to start (exit $startExit)." }
    $startRecord = $start.json
    if (-not $startRecord -or -not $startRecord.health) { throw "Internal-test License Server start output was not a healthy record." }

    $status = Invoke-Manage -Action "Status" -LogName "02-server-status.txt"
    if ($status.exitCode -ne 0 -or -not $status.json -or -not $status.json.ok) { throw "Internal-test License Server status check failed." }

    $health = Invoke-Manage -Action "Health" -LogName "03-server-health.txt"
    if ($health.exitCode -ne 0) { throw "Internal-test License Server health check failed." }

    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 8092 -ErrorAction SilentlyContinue | ForEach-Object {
        [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; owningProcess = [int]$_.OwningProcess }
    })
    Write-Json "listener-8092.json" ([ordered]@{
        capturedAt = (Get-Date -Format o)
        addresses = @($listeners | ForEach-Object { $_.localAddress } | Sort-Object -Unique)
        loopbackOnly = (@($listeners | Where-Object { $_.localAddress -ne "127.0.0.1" }).Count -eq 0 -and $listeners.Count -gt 0)
        listeners = $listeners
    })
    if (@($listeners | Where-Object { $_.localAddress -ne "127.0.0.1" }).Count -gt 0) { throw "8092 is listening on a non-loopback address." }

    $aclOutput = & $bun (Join-Path $repoRoot "verification\checkLicenseDataAcl.ts") --dir $DataDirectory 2>&1 | Out-String
    Write-Log "04-license-data-acl.txt" $aclOutput
    if ($LASTEXITCODE -ne 0) { throw "License data directory ACL check failed." }

    # -----------------------------------------------------------------------
    # 4. 回环夹具（WP1/WP3 + WP2/WP4 自动化前置 + WP5 代表性入口分类）
    # -----------------------------------------------------------------------
    $env:EV_U5L2_REPO_ROOT = $repoRoot
    $env:EV_U5L2_BUN = $bun
    $env:EV_U5L2_SERVER_DATA_DIR = $DataDirectory
    $env:EV_U5L2_OUTPUT_DIR = $data
    $liveOutput = & $bun (Join-Path $evidenceRoot "harness\u5l2LiveAcceptance.ts") 2>&1 | Out-String
    $liveExit = $LASTEXITCODE
    Write-Log "05-live-acceptance.txt" $liveOutput

    $statusAfter = Invoke-Manage -Action "Status" -LogName "06-server-status-after.txt"

    $overall = ($startExit -eq 0 -and $liveExit -eq 0)
    $summary = [ordered]@{
        generatedAt = (Get-Date -Format o)
        task = "EVIDEO-V2-U5-L2-LOCAL-DESKTOP-ACCEPTANCE"
        bun = $actualBun
        serverStartExitCode = $startExit
        liveAcceptanceExitCode = $liveExit
        serverStartRecord = $startRecord
        serverStatusAfter = $statusAfter.json
        allPassed = $overall
    }
    Write-Json "summary.json" $summary
} catch {
    Write-Log "99-error.txt" ($_ | Out-String)
    Write-Json "summary.json" ([ordered]@{
        generatedAt = (Get-Date -Format o)
        task = "EVIDEO-V2-U5-L2-LOCAL-DESKTOP-ACCEPTANCE"
        bun = $actualBun
        serverStartExitCode = $startExit
        liveAcceptanceExitCode = $liveExit
        allPassed = $false
        error = ($_ | Out-String)
    })
    throw
} finally {
    Remove-Item Env:EV_LICENSE_ADMIN_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:EV_U5L2_REPO_ROOT, Env:EV_U5L2_BUN, Env:EV_U5L2_SERVER_DATA_DIR, Env:EV_U5L2_OUTPUT_DIR -ErrorAction SilentlyContinue
}

Write-Output ("U5L2_LOCAL_ACCEPTANCE_COMPLETE=" + $overall)
