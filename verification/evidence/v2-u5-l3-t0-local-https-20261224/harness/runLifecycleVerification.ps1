[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$EvidenceDirectory,
    [string]$TlsDirectory = "C:\ProgramData\eVideo\LicenseTlsPreflight-20261224",
    [string]$DataDirectory = "C:\ProgramData\eVideo\LicenseInternalTest",
    [string]$BunPath = "D:\DevHome\.bun\versions\1.4.4\bun.exe",
    [int]$Port = 8443,
    [int]$ProtectedPid = 9544
)

$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
$manage = Join-Path $repo "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1"
$logs = Join-Path $EvidenceDirectory "logs"
$data = Join-Path $EvidenceDirectory "data"
# 权威操作文档（docs/eVideoV2U5L1InternalTestLicenseOperations.md）与 U5-L3A 生命周期测试都用
# Windows PowerShell 5.1 调用生命周期脚本；本预检按同一宿主执行。
$manageHost = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$curl = Join-Path $env:SystemRoot "System32\curl.exe"
$openssl = "C:\Program Files\OpenSSL-Win64\bin\openssl.exe"
$caPath = Join-Path $TlsDirectory "ca.pem"
$leafPath = Join-Path $TlsDirectory "leaf.pem"
$leafKeyPath = Join-Path $TlsDirectory "leaf.key"
$untrustedCaPath = Join-Path $TlsDirectory "untrusted-ca.pem"

$utf8 = New-Object System.Text.UTF8Encoding($false)
function Write-TextFile {
    param([string]$Path, [string]$Text)
    [System.IO.File]::WriteAllText($Path, $Text, $utf8)
}
function Redact {
    param([string]$Text)
    if ($null -eq $Text) { return "" }
    return ($Text -replace [regex]::Escape($TlsDirectory), "<TLS_DIR>")
}
function Invoke-Native {
    param([string]$File, [string[]]$Arguments)
    # 用文件重定向而不是管道：生命周期脚本会用 Start-Process 派生长期运行的服务进程，
    # 子进程会继承管道写端导致 ReadToEnd 永不返回。文件重定向没有这个问题。
    $stamp = [Guid]::NewGuid().ToString("N")
    $outFile = Join-Path $env:TEMP ("t0-native-" + $stamp + ".out.txt")
    $errFile = Join-Path $env:TEMP ("t0-native-" + $stamp + ".err.txt")
    $argLine = ($Arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join " "
    $process = Start-Process -FilePath $File -ArgumentList $argLine -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru
    $process.WaitForExit()
    $stdout = ""
    $stderr = ""
    foreach ($pair in @(@($outFile, "out"), @($errFile, "err"))) {
        if (Test-Path -LiteralPath $pair[0]) {
            try {
                $stream = [System.IO.File]::Open($pair[0], [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                try {
                    $reader = New-Object System.IO.StreamReader($stream)
                    $text = $reader.ReadToEnd()
                } finally { $stream.Dispose() }
            } catch { $text = "" }
            if ($pair[1] -eq "out") { $stdout = $text } else { $stderr = $text }
        }
    }
    return [ordered]@{ exitCode = $process.ExitCode; stdout = $stdout.Trim(); stderr = $stderr.Trim() }
}
function Invoke-Manage {
    param([string]$Action, [string]$TrustedRoot)
    $arguments = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $manage, "-Action", $Action, "-DataDirectory", $DataDirectory)
    if ($Action -eq "Start") {
        $arguments += @("-BunPath", $BunPath, "-ListenAddress", "127.0.0.1", "-ListenPort", "$Port",
            "-CertificatePath", $leafPath, "-PrivateKeyPath", $leafKeyPath)
        if ($TrustedRoot) { $arguments += @("-TrustedRootCertificatePath", $TrustedRoot) }
    } elseif ($Action -eq "Status" -or $Action -eq "Health") {
        $arguments += @("-ListenAddress", "127.0.0.1", "-ListenPort", "$Port", "-CertificatePath", $leafPath, "-PrivateKeyPath", $leafKeyPath)
        if ($TrustedRoot) { $arguments += @("-TrustedRootCertificatePath", $TrustedRoot) }
    }
    $result = Invoke-Native -File $manageHost -Arguments $arguments
    $result["command"] = Redact (($Action + " " + (($arguments | Select-Object -Skip 4) -join " ")))
    return $result
}
function Get-ListenerSnapshot {
    return @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $_.LocalPort -in 8092, $Port } |
        ForEach-Object { [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; owningProcess = [int]$_.OwningProcess } })
}

$summary = [ordered]@{
    startedAt = (Get-Date).ToString("o")
    lifecycleHost = $manageHost
    lifecycleHostVersion = (& $manageHost -NoProfile -Command '$PSVersionTable.PSVersion.ToString()' | Out-String).Trim()
    steps = [ordered]@{}
    checks = [ordered]@{}
}

# ---------- 0. 启动前前置条件 ----------
if (Test-Path -LiteralPath $DataDirectory) { throw "目标内测数据目录已存在，停止执行：$DataDirectory" }
if (@(Get-ListenerSnapshot | Where-Object { $_.localPort -eq $Port }).Count -gt 0) { throw "端口 $Port 已被占用，停止执行。" }
$protectedBefore = Get-CimInstance Win32_Process -Filter "ProcessId=$ProtectedPid" -ErrorAction SilentlyContinue
if (-not $protectedBefore) { throw "受保护实例 PID $ProtectedPid 不存在，停止执行。" }
$summary.steps.preflight = [ordered]@{
    dataDirectoryExists = $false
    portFree = $true
    protectedProcessPresent = $true
    protectedProcessCreationDate = $protectedBefore.CreationDate.ToString("o")
}

# 管理员令牌只在内存中，用于 Start 与一次带 Bearer 的只读管理探针；不写入任何文件。
$tokenBytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Fill($tokenBytes)
$adminToken = ($tokenBytes | ForEach-Object { $_.ToString("x2") }) -join ""
$env:EV_LICENSE_ADMIN_TOKEN = $adminToken

try {
    # ---------- 1. Start ----------
    $start = Invoke-Manage -Action "Start" -TrustedRoot $caPath
    Write-TextFile (Join-Path $logs "05-lifecycle-start.json") (($start | ConvertTo-Json -Depth 6))
    if ($start.exitCode -ne 0) { throw "Start 失败（exit $($start.exitCode)）：$(Redact $start.stderr)" }
    $startRecord = $start.stdout | ConvertFrom-Json
    $newPid = [int]$startRecord.record.pid
    $summary.steps.start = [ordered]@{ exitCode = $start.exitCode; pid = $newPid; mode = $startRecord.record.mode; tls = $startRecord.record.tls; host = $startRecord.record.host; port = $startRecord.record.port }

    $pidFile = Join-Path $DataDirectory "server.pid.json"
    Write-TextFile (Join-Path $data "pid-file-record.json") (Get-Content -LiteralPath $pidFile -Raw)
    Write-TextFile (Join-Path $logs "06-server-stdout.log") (Redact (Get-Content -LiteralPath $startRecord.record.stdoutLog -Raw))
    Write-TextFile (Join-Path $logs "07-server-stderr.log") (Redact (Get-Content -LiteralPath $startRecord.record.stderrLog -Raw))
    $serverStdout = Get-Content -LiteralPath $startRecord.record.stdoutLog -Raw
    $serverStderr = Get-Content -LiteralPath $startRecord.record.stderrLog -Raw
    $summary.checks.serverLogContainsAdminToken = ($serverStdout -match [regex]::Escape($adminToken)) -or ($serverStderr -match [regex]::Escape($adminToken))
    $summary.checks.serverLogContainsPrivateKeyMarker = ($serverStdout -match "PRIVATE KEY") -or ($serverStderr -match "PRIVATE KEY")
    $summary.checks.serverLogContainsCertificatePath = ($serverStdout -match [regex]::Escape($TlsDirectory)) -or ($serverStderr -match [regex]::Escape($TlsDirectory))
    $summary.checks.pidFileContainsCertificatePath = ((Get-Content -LiteralPath $pidFile -Raw) -match [regex]::Escape($TlsDirectory))
    $summary.checks.pidFileContainsAdminToken = ((Get-Content -LiteralPath $pidFile -Raw) -match [regex]::Escape($adminToken))
    $summary.checks.newPidDiffersFromProtected = ($newPid -ne $ProtectedPid)
    $summary.steps.afterStartListeners = Get-ListenerSnapshot
    $newProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$newPid"
    $summary.steps.newProcess = [ordered]@{
        processId = [int]$newProcess.ProcessId
        name = $newProcess.Name
        creationDate = $newProcess.CreationDate.ToString("o")
        commandLine = $newProcess.CommandLine
    }
    $summary.checks.newProcessCommandLineHasNoCertificatePath = ($newProcess.CommandLine -notmatch [regex]::Escape($TlsDirectory))

    # ---------- 2. Status ----------
    $status = Invoke-Manage -Action "Status" -TrustedRoot $caPath
    Write-TextFile (Join-Path $logs "08-lifecycle-status.json") ($status | ConvertTo-Json -Depth 6)
    $summary.steps.status = [ordered]@{ exitCode = $status.exitCode; stdout = $status.stdout }

    # ---------- 3. Health（完整校验，正确 CA） ----------
    $healthTrusted = Invoke-Manage -Action "Health" -TrustedRoot $caPath
    Write-TextFile (Join-Path $logs "09-lifecycle-health-with-ca.json") ($healthTrusted | ConvertTo-Json -Depth 6)
    $summary.steps.healthWithCa = [ordered]@{ exitCode = $healthTrusted.exitCode; stdout = $healthTrusted.stdout }

    # ---------- 4. Health（系统默认信任库，CA 未安装 → 必须失败） ----------
    $healthSystem = Invoke-Manage -Action "Health" -TrustedRoot $null
    Write-TextFile (Join-Path $logs "10-lifecycle-health-system-store.json") ($healthSystem | ConvertTo-Json -Depth 6)
    $summary.steps.healthSystemStore = [ordered]@{ exitCode = $healthSystem.exitCode; stdout = $healthSystem.stdout }

    # ---------- 5. Health（错误 CA → 必须失败） ----------
    $healthWrong = Invoke-Manage -Action "Health" -TrustedRoot $untrustedCaPath
    Write-TextFile (Join-Path $logs "11-lifecycle-health-wrong-ca.json") ($healthWrong | ConvertTo-Json -Depth 6)
    $summary.steps.healthWrongCa = [ordered]@{ exitCode = $healthWrong.exitCode; stdout = $healthWrong.stdout }

    # ---------- 6. Bun 探针（TLS 版本 / 证书校验 / 管理 API） ----------
    $env:EV_PROBE_ADMIN_TOKEN = $adminToken
    $env:EV_PROBE_TLS_DIRECTORY = $TlsDirectory
    try {
        $probe = Invoke-Native -File $BunPath -Arguments @((Join-Path $PSScriptRoot "probeTls.ts"))
    } finally {
        Remove-Item Env:\EV_PROBE_ADMIN_TOKEN -ErrorAction SilentlyContinue
        Remove-Item Env:\EV_PROBE_TLS_DIRECTORY -ErrorAction SilentlyContinue
    }
    Write-TextFile (Join-Path $logs "12-tls-and-api-probe.json") $probe.stdout
    if ($probe.exitCode -ne 0) { Write-TextFile (Join-Path $logs "12-tls-and-api-probe.stderr.txt") (Redact $probe.stderr) }
    $summary.steps.tlsAndApiProbe = [ordered]@{ exitCode = $probe.exitCode; outputFile = "logs/12-tls-and-api-probe.json"; stderr = (Redact $probe.stderr) }

    # ---------- 7. curl（Schannel 完整校验）探针 ----------
    $curlLines = [System.Collections.Generic.List[string]]::new()
    $curlCases = @(
        @{ name = "trusted-ca-health"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "--cacert", $caPath, "-w", '\n[curl] http=%{http_code} ssl_verify_result=%{ssl_verify_result} scheme=%{scheme}', "https://127.0.0.1:$Port/api/license/health") },
        @{ name = "system-store-no-ca"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "https://127.0.0.1:$Port/api/license/health") },
        @{ name = "wrong-ca"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "--cacert", $untrustedCaPath, "https://127.0.0.1:$Port/api/license/health") },
        @{ name = "hostname-localhost-not-in-san"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "--cacert", $caPath, "https://localhost:$Port/api/license/health") },
        @{ name = "tls12-only"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "--tlsv1.2", "--tls-max", "1.2", "--cacert", $caPath, "https://127.0.0.1:$Port/api/license/health") },
        @{ name = "tls11-only"; args = @("-sS", "--fail", "--max-time", "5", "--ssl-no-revoke", "--tlsv1.1", "--tls-max", "1.1", "--cacert", $caPath, "https://127.0.0.1:$Port/api/license/health") },
        @{ name = "plain-http-to-tls-port"; args = @("-sS", "--fail", "--max-time", "5", "http://127.0.0.1:$Port/api/license/health") }
    )
    foreach ($case in $curlCases) {
        $r = Invoke-Native -File $curl -Arguments $case.args
        $curlLines.Add("### " + $case.name)
        $curlLines.Add("command: curl.exe " + (Redact (($case.args | ForEach-Object { if ($_ -match "\s") { '"' + $_ + '"' } else { $_ } }) -join " ")))
        $curlLines.Add("exitCode: " + $r.exitCode)
        if ($r.stdout) { $curlLines.Add("stdout: " + (Redact $r.stdout)) }
        if ($r.stderr) { $curlLines.Add("stderr: " + (Redact $r.stderr)) }
        $curlLines.Add("")
    }
    Write-TextFile (Join-Path $logs "13-curl-probes.txt") ($curlLines -join "`r`n")
    $summary.steps.curlProbes = "logs/13-curl-probes.txt"

    # ---------- 8. openssl s_client 探针 ----------
    $opensslLines = [System.Collections.Generic.List[string]]::new()
    $opensslCases = @(
        @{ name = "tls1_2-verify-ip"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-CAfile", $caPath, "-verify_ip", "127.0.0.1", "-verify_return_error", "-tls1_2") },
        @{ name = "tls1_3-verify-ip"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-CAfile", $caPath, "-verify_ip", "127.0.0.1", "-verify_return_error", "-tls1_3") },
        @{ name = "tls1_1-attempt"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-CAfile", $caPath, "-verify_ip", "127.0.0.1", "-verify_return_error", "-tls1_1", "-cipher", "DEFAULT@SECLEVEL=0") },
        @{ name = "wrong-ca"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-CAfile", $untrustedCaPath, "-verify_ip", "127.0.0.1", "-verify_return_error", "-tls1_2") },
        @{ name = "hostname-mismatch"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-CAfile", $caPath, "-verify_hostname", "localhost", "-verify_return_error", "-tls1_2") },
        @{ name = "system-store-only"; args = @("s_client", "-connect", "127.0.0.1:$Port", "-verify_ip", "127.0.0.1", "-verify_return_error", "-tls1_2") }
    )
    foreach ($case in $opensslCases) {
        $r = Invoke-Native -File $openssl -Arguments $case.args
        $opensslLines.Add("### " + $case.name)
        $opensslLines.Add("exitCode: " + $r.exitCode)
        $filtered = @(($r.stdout -split "`r?`n") | Where-Object { $_ -match "^(Protocol|Cipher|Verification|Verify return code|New, |subject=|issuer=|depth=|verify error|Verification error)" -or $_ -match "Cipher is|no peer certificate|alert|error" } | Select-Object -First 14)
        foreach ($line in $filtered) { $opensslLines.Add("  " + $line.Trim()) }
        $errLines = @(($r.stderr -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -First 6)
        foreach ($line in $errLines) { $opensslLines.Add("  [stderr] " + $line.Trim()) }
        $opensslLines.Add("")
    }
    Write-TextFile (Join-Path $logs "14-openssl-probes.txt") ($opensslLines -join "`r`n")
    $summary.steps.opensslProbes = "logs/14-openssl-probes.txt"

    # ---------- 9. Stop ----------
    $stop = Invoke-Manage -Action "Stop" -TrustedRoot $null
    Write-TextFile (Join-Path $logs "15-lifecycle-stop.json") ($stop | ConvertTo-Json -Depth 6)
    $summary.steps.stop = [ordered]@{ exitCode = $stop.exitCode; stdout = $stop.stdout; stderr = (Redact $stop.stderr) }

    Start-Sleep -Milliseconds 500
    $summary.checks.newProcessGoneAfterStop = -not [bool](Get-Process -Id $newPid -ErrorAction SilentlyContinue)
    $summary.checks.pidFileRemovedAfterStop = -not (Test-Path -LiteralPath $pidFile)
    $summary.checks.portFreeAfterStop = (@(Get-ListenerSnapshot | Where-Object { $_.localPort -eq $Port }).Count -eq 0)
    $summary.steps.afterStopListeners = Get-ListenerSnapshot

    # ---------- 10. Stop 后 Status / Health（必须失败/未运行） ----------
    $statusAfter = Invoke-Manage -Action "Status" -TrustedRoot $caPath
    Write-TextFile (Join-Path $logs "16-lifecycle-status-after-stop.json") ($statusAfter | ConvertTo-Json -Depth 6)
    $summary.steps.statusAfterStop = [ordered]@{ exitCode = $statusAfter.exitCode; stdout = $statusAfter.stdout }
    $healthAfter = Invoke-Manage -Action "Health" -TrustedRoot $caPath
    Write-TextFile (Join-Path $logs "17-lifecycle-health-after-stop.json") ($healthAfter | ConvertTo-Json -Depth 6)
    $summary.steps.healthAfterStop = [ordered]@{ exitCode = $healthAfter.exitCode; stdout = $healthAfter.stdout }

    # ---------- 11. 受保护实例复核 ----------
    $protectedAfter = Get-CimInstance Win32_Process -Filter "ProcessId=$ProtectedPid" -ErrorAction SilentlyContinue
    $summary.checks.protectedProcessStillPresent = [bool]$protectedAfter
    $summary.checks.protectedCreationDateUnchanged = $protectedAfter -and ($protectedAfter.CreationDate.ToString("o") -eq $protectedBefore.CreationDate.ToString("o"))
    $summary.checks.protectedCommandLineUnchanged = $protectedAfter -and ($protectedAfter.CommandLine -eq $protectedBefore.CommandLine)
    $protectedHealth = $null
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:8092/api/license/health" -TimeoutSec 5 -UseBasicParsing
        $protectedHealth = [ordered]@{ ok = $true; statusCode = [int]$response.StatusCode; body = $response.Content }
    } catch { $protectedHealth = [ordered]@{ ok = $false; error = $_.Exception.Message } }
    $summary.checks.protectedHealthOk = [bool]$protectedHealth.ok
    $summary.steps.protectedInstanceAfter = [ordered]@{
        processId = [int]$ProtectedPid
        creationDate = if ($protectedAfter) { $protectedAfter.CreationDate.ToString("o") } else { $null }
        commandLine = if ($protectedAfter) { $protectedAfter.CommandLine } else { $null }
        listeners = Get-ListenerSnapshot
        health = $protectedHealth
    }

    # ---------- 12. 数据库与 ACL 检查 ----------
    $db = Invoke-Native -File $BunPath -Arguments @((Join-Path $PSScriptRoot "inspectDatabase.ts"), $DataDirectory)
    Write-TextFile (Join-Path $logs "18-database-inspection.json") $db.stdout
    $summary.steps.databaseInspection = [ordered]@{ exitCode = $db.exitCode; stderr = $db.stderr; outputFile = "logs/18-database-inspection.json" }

    $aclCheck = Invoke-Native -File $BunPath -Arguments @((Join-Path $repo "verification\checkLicenseDataAcl.ts"), "--dir", $DataDirectory)
    Write-TextFile (Join-Path $logs "19-data-acl-check.json") $aclCheck.stdout
    $summary.steps.dataAclCheck = [ordered]@{ exitCode = $aclCheck.exitCode; outputFile = "logs/19-data-acl-check.json" }
    $icaclsData = Invoke-Native -File "icacls.exe" -Arguments @($DataDirectory, "/T")
    Write-TextFile (Join-Path $logs "20-icacls-data-directory.txt") $icaclsData.stdout
    $summary.steps.icaclsDataDirectory = "logs/20-icacls-data-directory.txt"

    $summary.checks.dataDirectoryEntries = @(Get-ChildItem -LiteralPath $DataDirectory -Force -Recurse | ForEach-Object { $_.FullName.Substring($DataDirectory.Length).TrimStart("\") })
} finally {
    Remove-Item Env:\EV_LICENSE_ADMIN_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:\EV_PROBE_ADMIN_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:\EV_PROBE_TLS_DIRECTORY -ErrorAction SilentlyContinue
    $adminToken = $null
}

$summary.finishedAt = (Get-Date).ToString("o")
Write-TextFile (Join-Path $data "lifecycle-summary.json") ($summary | ConvertTo-Json -Depth 8)
$summary | ConvertTo-Json -Depth 4
