# RR-30/32/33: build the V2 dev desktop from the current working tree with an isolated
# build environment, then stop the auto-launched window so the repository dev data is untouched.
$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-rr30-32-33-pre-release-closure-20261224"
$ev   = Join-Path $root "verification\evidence\v2-rr30-32-33-pre-release-closure-20261224"
$bun  = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$settings = Join-Path $root "toonflow\data\settings.json"
$before = if (Test-Path $settings) { (Get-FileHash -Algorithm SHA256 -LiteralPath $settings).Hash } else { "absent" }
$runsBefore = @(Get-ChildItem (Join-Path $root "toonflow\data\creativeRuns") -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName.Substring($root.Length+1))|$($_.Length)|$($_.LastWriteTimeUtc.ToString('o'))" })

$env:PATH = "D:\DevHome\.bun\versions\1.4.4;" + $env:PATH
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"
$env:LOCALAPPDATA = Join-Path $iso "build\localappdata"
$env:APPDATA      = Join-Path $iso "build\appdata"
$env:TEMP         = Join-Path $iso "build\temp"
$env:TMP          = Join-Path $iso "build\temp"
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $iso "build\webview2"
Remove-Item Env:EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS -ErrorAction SilentlyContinue

$out = Join-Path $ev "logs\00-dev-build.stdout.txt"
$err = Join-Path $ev "logs\00-dev-build.stderr.txt"
$started = Get-Date
$p = Start-Process -FilePath $bun -ArgumentList @("apps/desktop/scripts/build.ts","dev","--profile","v2") `
  -WorkingDirectory (Join-Path $root "toonflow") -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput $out -RedirectStandardError $err

$killed = New-Object System.Collections.ArrayList
$deadline = (Get-Date).AddMinutes(14)
while (-not $p.HasExited -and (Get-Date) -lt $deadline) {
  $procs = Get-CimInstance Win32_Process | Where-Object {
    ($_.ExecutablePath -and $_.ExecutablePath -like "*dev-win-x64*") -or
    ($_.CommandLine -and $_.CommandLine -like "*dev-win-x64*")
  }
  foreach ($q in $procs) {
    if ($q.ProcessId -eq $p.Id) { continue }
    try {
      & taskkill /F /T /PID $q.ProcessId 2>$null | Out-Null
      [void]$killed.Add("$($q.ProcessId):$($q.Name)")
    } catch { }
  }
  Start-Sleep -Milliseconds 100
  $p.Refresh()
}
if (-not $p.HasExited) { try { $p.WaitForExit(180000) | Out-Null } catch { } }
$after = if (Test-Path $settings) { (Get-FileHash -Algorithm SHA256 -LiteralPath $settings).Hash } else { "absent" }
$runsAfter = @(Get-ChildItem (Join-Path $root "toonflow\data\creativeRuns") -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName.Substring($root.Length+1))|$($_.Length)|$($_.LastWriteTimeUtc.ToString('o'))" })
$buildStdout = if (Test-Path $out) { Get-Content -LiteralPath $out -Raw } else { "" }
$buildComplete = $buildStdout -match "electrobun build complete"
$summary = [ordered]@{
  startedAt = $started.ToString("o")
  finishedAt = (Get-Date).ToString("o")
  buildComplete = $buildComplete
  exitCode = $p.ExitCode
  exitNote = if ($buildComplete) { "dev build produced output; the harness terminated the auto-launched launcher" } else { "build did not report completion" }
  syntheticTestModelsEnabled = $false
  killedAutoLaunched = @($killed)
  repoSettingsUnchanged = ($before -eq $after)
  repoSettingsSha256Before = $before
  repoSettingsSha256After = $after
  repoCreativeRunsUnchanged = ((@($runsBefore) -join "`n") -eq (@($runsAfter) -join "`n"))
  repoCreativeRunsFiles = $runsAfter.Count
}
$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $ev "data\dev-build-summary.json") -Encoding UTF8
$summary | ConvertTo-Json -Depth 5
