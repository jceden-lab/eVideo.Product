$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
$evidenceRoot = Join-Path $repoRoot "verification\evidence\v2-u5-2-engineering-gap-closure-20261223"
$logs = Join-Path $evidenceRoot "logs"
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$results = [System.Collections.Generic.List[object]]::new()

function Write-Log([string]$name, [string]$content) {
  [System.IO.File]::WriteAllText((Join-Path $logs $name), $content, $utf8)
}

function Invoke-BunTest([string]$name, [string]$tsconfig, [string]$file) {
  $arguments = @("test", "--tsconfig", $tsconfig, $file)
  $output = & $bun @arguments 2>&1 | Out-String
  $code = $LASTEXITCODE
  Write-Log "$name.txt" $output
  $pass = [regex]::Match($output, "(?m)^\s*(\d+) pass\s*$")
  $fail = [regex]::Match($output, "(?m)^\s*(\d+) fail\s*$")
  $results.Add([ordered]@{
    name = $name
    kind = "bunTest"
    file = $file
    exitCode = $code
    passed = if ($pass.Success) { [int]$pass.Groups[1].Value } else { 0 }
    failed = if ($fail.Success) { [int]$fail.Groups[1].Value } else { -1 }
  })
  if ($code -ne 0) { throw "测试失败：$name" }
}

function Invoke-Check([string]$name, [string]$workingDirectory, [string[]]$arguments) {
  Push-Location $workingDirectory
  try {
    $output = & $bun @arguments 2>&1 | Out-String
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  Write-Log "$name.txt" $output
  $results.Add([ordered]@{ name = $name; kind = "command"; exitCode = $code; passed = 1; failed = 0 })
  if ($code -ne 0) { throw "命令失败：$name" }
  return $output
}

Invoke-BunTest "01-licenseBuildConfig" "toonflow/apps/licenseServer/tsconfig.json" "verification/licenseBuildConfig.test.ts"
Invoke-BunTest "02-licenseMigrationSafety" "toonflow/apps/licenseServer/tsconfig.json" "verification/licenseMigrationSafety.test.ts"
Invoke-BunTest "03-licenseReverseProxyBoundary" "toonflow/apps/licenseServer/tsconfig.json" "verification/licenseReverseProxyBoundary.test.ts"
Invoke-BunTest "04-licenseWindowsAcl" "toonflow/apps/licenseServer/tsconfig.json" "verification/licenseWindowsAcl.test.ts"
Invoke-BunTest "05-licenseRestrictedWhitelist" "toonflow/apps/server/tsconfig.json" "verification/licenseRestrictedWhitelist.test.ts"

Invoke-BunTest "10-u2-licenseService" "toonflow/apps/licenseServer/tsconfig.json" "verification/licenseService.test.ts"
$smokeOutput = Invoke-Check "11-u2-licenseServiceSmoke" $repoRoot @("verification/licenseServiceSmoke.ts")
$smoke = $smokeOutput | ConvertFrom-Json
$results.Add([ordered]@{ name = "11-u2-smoke-json"; kind = "observation"; exitCode = 0; ok = [bool]$smoke.ok; steps = [int]$smoke.stepCount })
Invoke-BunTest "12-u3-desktopLicense" "toonflow/apps/licenseServer/tsconfig.json" "verification/desktopLicense.test.ts"
Invoke-BunTest "13-u3-desktopLicenseGateway" "toonflow/apps/server/tsconfig.json" "verification/desktopLicenseGateway.test.ts"
Invoke-BunTest "14-u3-desktopLicenseAcceptance" "toonflow/apps/licenseServer/tsconfig.json" "verification/desktopLicenseAcceptance.test.ts"

Invoke-BunTest "20-u4-serverLicensePolicy" "toonflow/apps/server/tsconfig.json" "verification/serverLicensePolicy.test.ts"
Invoke-BunTest "21-u4-serverLicenseHttpBypass" "toonflow/apps/server/tsconfig.json" "verification/serverLicenseHttpBypass.test.ts"
Invoke-BunTest "22-u4-serverLicenseInternalBypass" "toonflow/apps/server/tsconfig.json" "verification/serverLicenseInternalBypass.test.ts"
Invoke-BunTest "23-u4-serverLicenseGatewayHandoff" "toonflow/apps/server/tsconfig.json" "verification/serverLicenseGatewayHandoff.test.ts"
Invoke-BunTest "24-u4-serverLicenseIntegration" "toonflow/apps/licenseServer/tsconfig.json" "verification/serverLicenseIntegration.test.ts"
Invoke-BunTest "25-u4-serverLicensePluginServerGateway" "toonflow/apps/server/tsconfig.json" "verification/serverLicensePluginServerGateway.test.ts"
Invoke-BunTest "26-r2-controlledModelSafety" "toonflow/apps/licenseServer/tsconfig.json" "verification/controlledModelSafety.test.ts"

$existing = @(
  @("creativePlanV2", "verification/creativePlanV2.test.ts"),
  @("creativeRuns", "verification/creativeRuns.test.ts"),
  @("editing", "verification/editing.test.ts"),
  @("editingC3", "verification/editingC3.test.ts"),
  @("klingVideo45", "verification/klingVideo45.test.ts"),
  @("m0Migration", "verification/m0Migration.test.ts"),
  @("projectModel", "verification/projectModel.test.ts"),
  @("r3aProductIdentity", "verification/r3aProductIdentity.test.ts"),
  @("r3MinimalIsolation", "verification/r3MinimalIsolation.test.ts"),
  @("verificationTools", "verification/verificationTools.test.ts")
)
foreach ($entry in $existing) {
  Invoke-BunTest ("30-existing-" + $entry[0]) "toonflow/apps/server/tsconfig.json" $entry[1]
}

$nodeOutput = node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts 2>&1 | Out-String
$nodeCode = $LASTEXITCODE
Write-Log "40-node-policy-tests.txt" $nodeOutput
$nodePass = [regex]::Match($nodeOutput, "pass (\d+)")
$results.Add([ordered]@{
  name = "40-node-policy-tests"
  kind = "nodeTest"
  exitCode = $nodeCode
  passed = if ($nodePass.Success) { [int]$nodePass.Groups[1].Value } else { 0 }
  failed = if ($nodeCode -eq 0) { 0 } else { -1 }
})
if ($nodeCode -ne 0) { throw "Node 策略测试失败" }

Invoke-Check "50-typecheck-desktop" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/desktop", "typecheck") | Out-Null
Invoke-Check "51-typecheck-licenseServer" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/licenseServer", "typecheck") | Out-Null
Invoke-Check "52-typecheck-server" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/server", "typecheck") | Out-Null
Invoke-Check "53-typecheck-web" (Join-Path $repoRoot "toonflow") @("run", "--cwd", "apps/web", "typecheck") | Out-Null

$doctorDirectory = Join-Path $env:TEMP ("evideo-verify-u5-2-doctor-" + [guid]::NewGuid().ToString("N"))
$doctorOutput = Invoke-Check "60-doctor" $repoRoot @("verification/evideoVerify.ts", "doctor", "--data-dir", $doctorDirectory)
$doctor = $doctorOutput | ConvertFrom-Json
$results.Add([ordered]@{
  name = "60-doctor-json"
  kind = "observation"
  exitCode = 0
  bunMatchesLock = [bool]$doctor.bunMatchesLock
  isolatedDataDirectory = [bool]$doctor.isolatedDataDirectory
  productVerificationImports = @($doctor.productVerificationImports).Count
})

$summary = [ordered]@{
  generatedAt = (Get-Date -Format o)
  bun = $doctor.bun
  allExitCodesZero = (@($results | Where-Object { $_.exitCode -ne 0 }).Count -eq 0)
  results = $results
}
$summary | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $evidenceRoot "data\test-summary.json") -Encoding utf8
Write-Output ("U52_VERIFICATION_COMPLETE=" + $summary.allExitCodesZero)
