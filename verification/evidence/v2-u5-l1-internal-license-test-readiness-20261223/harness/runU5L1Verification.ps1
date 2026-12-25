$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
$evidenceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$logs = Join-Path $evidenceRoot "logs"
$data = Join-Path $evidenceRoot "data"
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$results = [System.Collections.Generic.List[object]]::new()

function Write-Log([string]$name, [string]$content) {
    [System.IO.File]::WriteAllText((Join-Path $logs $name), $content, $utf8)
}

function Write-Json([string]$name, $value) {
    [System.IO.File]::WriteAllText((Join-Path $data $name), (($value | ConvertTo-Json -Depth 10) + "`n"), $utf8)
}

function Invoke-BunTest([string]$name, [string]$tsconfig, [string[]]$files) {
    $arguments = @("test", "--tsconfig", $tsconfig) + $files
    $output = & $bun @arguments 2>&1 | Out-String
    $code = $LASTEXITCODE
    Write-Log "$name.txt" $output
    $pass = [regex]::Match($output, "(?m)^\s*(\d+) pass\s*$")
    $fail = [regex]::Match($output, "(?m)^\s*(\d+) fail\s*$")
    $results.Add([ordered]@{
        name = $name
        kind = "bunTest"
        files = $files
        exitCode = $code
        passed = if ($pass.Success) { [int]$pass.Groups[1].Value } else { 0 }
        failed = if ($fail.Success) { [int]$fail.Groups[1].Value } else { -1 }
    })
    if ($code -ne 0) { throw "Test group failed: $name" }
}

function Invoke-CommandLog([string]$name, [string]$workingDirectory, [string[]]$arguments) {
    Push-Location $workingDirectory
    try {
        $output = & $bun @arguments 2>&1 | Out-String
        $code = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    Write-Log "$name.txt" $output
    $results.Add([ordered]@{ name = $name; kind = "command"; exitCode = $code; passed = 1; failed = 0 })
    if ($code -ne 0) { throw "Command failed: $name" }
    return $output
}

New-Item -ItemType Directory -Path $logs -Force | Out-Null
New-Item -ItemType Directory -Path $data -Force | Out-Null

$actualBun = (& $bun --version 2>$null | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $actualBun -ne "1.4.4") { throw "Locked Bun 1.4.4 is required; got $actualBun" }

Invoke-BunTest "01-licenseInternalTestReadiness" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseInternalTestReadiness.test.ts")
Invoke-BunTest "02-licenseReverseProxyBoundary" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseReverseProxyBoundary.test.ts")
Invoke-BunTest "03-licenseBuildConfig" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseBuildConfig.test.ts")
Invoke-BunTest "04-u2-licenseService" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseService.test.ts")
Invoke-BunTest "05-u2-licenseMigrationSafety" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseMigrationSafety.test.ts")
Invoke-BunTest "06-u2-licenseWindowsAcl" "toonflow/apps/licenseServer/tsconfig.json" @("verification/licenseWindowsAcl.test.ts")
Invoke-BunTest "07-u3-desktopLicense" "toonflow/apps/licenseServer/tsconfig.json" @("verification/desktopLicense.test.ts")
Invoke-BunTest "08-u4-serverLicensePolicy" "toonflow/apps/server/tsconfig.json" @("verification/serverLicensePolicy.test.ts")

$smokeOutput = Invoke-CommandLog "09-u2-licenseServiceSmoke" $repoRoot @("verification/licenseServiceSmoke.ts")
$smoke = $smokeOutput | ConvertFrom-Json
$results.Add([ordered]@{ name = "09-u2-smoke-json"; kind = "observation"; exitCode = 0; ok = [bool]$smoke.ok; steps = [int]$smoke.stepCount })
if (-not $smoke.ok) { throw "U2 isolated smoke failed" }

Invoke-CommandLog "10-typecheck-licenseServer" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/licenseServer", "typecheck") | Out-Null
Invoke-CommandLog "11-typecheck-desktop" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/desktop", "typecheck") | Out-Null
Invoke-CommandLog "12-typecheck-server" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/server", "typecheck") | Out-Null
Invoke-CommandLog "13-typecheck-web" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/web", "typecheck") | Out-Null

$parserLines = [System.Collections.Generic.List[string]]::new()
$psFiles = @(Get-ChildItem -LiteralPath (Join-Path $repoRoot "toonflow\apps\licenseServer\deploy\internal-test") -Filter "*.ps1" | Sort-Object Name)
foreach ($file in $psFiles) {
    $tokens = $null
    $errors = $null
    [System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$tokens, [ref]$errors) | Out-Null
    if ($errors -and $errors.Count -gt 0) {
        $parserLines.Add("FAIL " + $file.Name + " " + (($errors | ForEach-Object { $_.Message }) -join "; "))
        throw "PowerShell syntax failure: $($file.Name)"
    }
    $parserLines.Add("OK   " + $file.Name)
}
Write-Log "14-powershell-syntax.txt" (($parserLines -join "`n") + "`n")
$results.Add([ordered]@{ name = "14-powershell-syntax"; kind = "staticParser"; exitCode = 0; passed = $psFiles.Count; failed = 0 })

$doctorDirectory = Join-Path $env:TEMP ("evideo-verify-u5-l1-doctor-" + [guid]::NewGuid().ToString("N"))
$doctorOutput = Invoke-CommandLog "15-doctor" $repoRoot @("verification/evideoVerify.ts", "doctor", "--data-dir", $doctorDirectory)
$doctor = $doctorOutput | ConvertFrom-Json
$results.Add([ordered]@{
    name = "15-doctor-json"
    kind = "observation"
    exitCode = 0
    bunMatchesLock = [bool]$doctor.bunMatchesLock
    isolatedDataDirectory = [bool]$doctor.isolatedDataDirectory
    productVerificationImports = @($doctor.productVerificationImports).Count
})
$resolvedDoctor = [System.IO.Path]::GetFullPath($doctorDirectory)
$resolvedTemp = [System.IO.Path]::GetFullPath($env:TEMP)
if ($resolvedDoctor.StartsWith($resolvedTemp, [System.StringComparison]::OrdinalIgnoreCase) -and (Split-Path $resolvedDoctor -Leaf).StartsWith("evideo-verify-u5-l1-doctor-")) {
    Remove-Item -LiteralPath $resolvedDoctor -Recurse -Force -ErrorAction SilentlyContinue
} else {
    throw "Refusing to clean a non-isolated doctor directory."
}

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
    "v2-u5-2-engineering-gap-closure-20261223"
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
    } else {
        $installerResults.Add([ordered]@{ path = $entry.path; exists = $false; expectedSha256 = $entry.expectedSha256 })
    }
}
Write-Json "protected-installers.json" $installerResults

$priorProtectedPath = Join-Path $repoRoot "verification\evidence\v2-u5-2-engineering-gap-closure-20261223\data\protected-main-artifacts.json"
$priorProtected = @(Get-Content -LiteralPath $priorProtectedPath -Raw | ConvertFrom-Json)
$mainArtifacts = [System.Collections.Generic.List[object]]::new()
foreach ($entry in $priorProtected) {
    $full = Join-Path $repoRoot $entry.path
    if (Test-Path -LiteralPath $full -PathType Leaf) {
        $item = Get-Item -LiteralPath $full
        $priorTimeValue = $entry.lastWriteTime
        if ($priorTimeValue -is [DateTime]) {
            $priorTime = $priorTimeValue
        } else {
            $priorTime = [DateTime]::Parse(
                [string]$priorTimeValue,
                [System.Globalization.CultureInfo]::InvariantCulture,
                [System.Globalization.DateTimeStyles]::RoundtripKind
            )
        }
        $sameTime = [Math]::Abs(($item.LastWriteTime.ToUniversalTime() - $priorTime.ToUniversalTime()).TotalMilliseconds) -lt 1
        $mainArtifacts.Add([ordered]@{
            path = $entry.path
            exists = $true
            bytes = $item.Length
            priorBytes = [int64]$entry.bytes
            lastWriteTime = $item.LastWriteTime.ToString("o")
            priorLastWriteTime = $priorTime.ToString("o")
            unchanged = ($item.Length -eq [int64]$entry.bytes -and $sameTime)
        })
    } else {
        $mainArtifacts.Add([ordered]@{ path = $entry.path; exists = $false; priorBytes = [int64]$entry.bytes })
    }
}
Write-Json "protected-main-artifacts.json" $mainArtifacts

$toolchain = [ordered]@{
    capturedAt = (Get-Date -Format o)
    bunLocked = $actualBun
    bunLockedPath = $bun
    bunPath = (Get-Command bun.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
    bunPathVersion = if (Get-Command bun.exe -ErrorAction SilentlyContinue) { (& bun.exe --version 2>$null | Out-String).Trim() } else { $null }
    node = (& node --version 2>$null | Out-String).Trim()
    git = (& git --version 2>$null | Out-String).Trim()
    openssl = if (Get-Command openssl.exe -ErrorAction SilentlyContinue) { (& openssl.exe version 2>$null | Out-String).Trim() } else { $null }
    sevenZip = if (Test-Path -LiteralPath "C:\Program Files\7-Zip\7z.exe") { "present" } else { "missing" }
    nsis = if (Test-Path -LiteralPath "C:\Program Files (x86)\NSIS\makensis.exe") { "present" } else { "missing" }
    nginx = if (Get-Command nginx.exe -ErrorAction SilentlyContinue) { "present" } else { "missing" }
    caddy = if (Get-Command caddy.exe -ErrorAction SilentlyContinue) { "present" } else { "missing" }
}
Write-Json "toolchain.json" $toolchain

$gitDir = Join-Path $repoRoot ".git"
$finalWorktree = [ordered]@{
    capturedAt = (Get-Date -Format o)
    branch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>&1 | Out-String).Trim()
    head = (& git -C $repoRoot rev-parse HEAD 2>&1 | Out-String).Trim()
    upstream = (& git -C $repoRoot rev-parse --abbrev-ref "@{upstream}" 2>&1 | Out-String).Trim()
    aheadBehind = (& git -C $repoRoot status --short --branch 2>&1 | Select-Object -First 1 | Out-String).Trim()
    staged = (& git -C $repoRoot diff --cached --name-only 2>&1 | Out-String).Trim()
    stash = (& git -C $repoRoot stash list 2>&1 | Out-String).Trim()
    mergeHeadPresent = Test-Path -LiteralPath (Join-Path $gitDir "MERGE_HEAD")
    rebaseHeadPresent = Test-Path -LiteralPath (Join-Path $gitDir "REBASE_HEAD")
    cherryPickHeadPresent = Test-Path -LiteralPath (Join-Path $gitDir "CHERRY_PICK_HEAD")
    statusPorcelainV2 = (& git -C $repoRoot status --porcelain=v2 2>&1 | Out-String)
}
Write-Json "final-worktree.json" $finalWorktree

$summary = [ordered]@{
    generatedAt = (Get-Date -Format o)
    task = "EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS"
    bun = $actualBun
    allExitCodesZero = (@($results | Where-Object { $_.exitCode -ne 0 }).Count -eq 0)
    results = $results
    doctor = [ordered]@{
        bunMatchesLock = [bool]$doctor.bunMatchesLock
        isolatedDataDirectory = [bool]$doctor.isolatedDataDirectory
        productVerificationImports = @($doctor.productVerificationImports).Count
    }
}
Write-Json "test-summary.json" $summary
Write-Output ("U5L1_VERIFICATION_COMPLETE=" + $summary.allExitCodesZero)
