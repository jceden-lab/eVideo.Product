# Round-2 retest: rebuild the V2 dev build from the current working tree (documented launch method)
# with isolated build-time env, and stop the auto-launched window immediately.
$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-m5-desktop-retest-20261223"
$ev   = Join-Path $root "verification\evidence\v2-m5-real-desktop-retest-20261223"
$bun  = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$settings = Join-Path $root "toonflow\data\settings.json"
$before = (Get-FileHash -Algorithm SHA256 -LiteralPath $settings).Hash
$env:PATH = "D:\DevHome\.bun\versions\1.4.4;" + $env:PATH
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"
$env:LOCALAPPDATA = Join-Path $iso "build\localappdata"
$env:APPDATA      = Join-Path $iso "build\appdata"
$env:TEMP         = Join-Path $iso "build\temp"
$env:TMP          = Join-Path $iso "build\temp"
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $iso "build\webview2"
foreach ($d in @($env:LOCALAPPDATA, $env:APPDATA, $env:TEMP, $env:WEBVIEW2_USER_DATA_FOLDER)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
$out = Join-Path $ev "logs\01-dev-build.stdout.txt"
$err = Join-Path $ev "logs\01-dev-build.stderr.txt"
$started = Get-Date
$p = Start-Process -FilePath $bun -ArgumentList @("apps/desktop/scripts/build.ts","dev","--profile","v2") `
  -WorkingDirectory (Join-Path $root "toonflow") -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput $out -RedirectStandardError $err
$killed = New-Object System.Collections.ArrayList
$deadline = (Get-Date).AddMinutes(12)
while (-not $p.HasExited -and (Get-Date) -lt $deadline) {
  $procs = Get-CimInstance Win32_Process | Where-Object {
    ($_.ExecutablePath -and $_.ExecutablePath -like "*dev-win-x64*") -or
    ($_.CommandLine -and $_.CommandLine -like "*dev-win-x64*")
  }
  foreach ($q in $procs) {
    if ($q.ProcessId -eq $p.Id) { continue }
    try { & taskkill /F /T /PID $q.ProcessId 2>$null | Out-Null; [void]$killed.Add("$($q.ProcessId):$($q.Name)") } catch { }
  }
  Start-Sleep -Milliseconds 200
  $p.Refresh()
}
if (-not $p.HasExited) { try { $p.WaitForExit(120000) | Out-Null } catch { } }
$after = (Get-FileHash -Algorithm SHA256 -LiteralPath $settings).Hash
$summary = [ordered]@{
  startedAt = $started.ToString("o")
  finishedAt = (Get-Date).ToString("o")
  exitCode = $p.ExitCode
  killedAutoLaunched = @($killed)
  repoSettingsUnchanged = ($before -eq $after)
  repoSettingsSha256Before = $before
  repoSettingsSha256After = $after
}
$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $ev "data\dev-build-summary.json") -Encoding UTF8
$summary | ConvertTo-Json -Depth 5
