# JOB08: bounded attempt to run the existing, unmodified eVideo V2 Desktop dev build inside the
# isolated guest (copied read-only input -> guest local disk) and observe whether the real Desktop
# process starts and talks to the LAN licence service over HTTPS. No product source was modified.
Say 'JOB08 desktop app launch attempt: begin'
$src = 'C:\EVInput\desktopapp\eVideoV2-dev'
$dst = 'C:\EVApp\eVideoV2-dev'
$out = [ordered]@{ capturedAtUtc = (Get-Date).ToUniversalTime().ToString('o'); executedIn = 'isolated Windows Sandbox guest ' + $env:COMPUTERNAME + ' / ' + $env:USERNAME }

$sw = [Diagnostics.Stopwatch]::StartNew()
$robo = & robocopy.exe $src $dst /E /NFL /NDL /NJH /NJS /NP 2>&1 | Out-String
$roboExit = $LASTEXITCODE
$sw.Stop()
$out.copy = [ordered]@{ source = $src; destination = $dst; robocopyExit = $roboExit; elapsedMs = [math]::Round($sw.Elapsed.TotalMilliseconds); files = @(Get-ChildItem -LiteralPath $dst -Recurse -File -Force -ErrorAction SilentlyContinue).Count }
Say ("copied dev build: exit=" + $roboExit + " files=" + $out.copy.files + " ms=" + $out.copy.elapsedMs)

$bin = Join-Path $dst 'bin'
$launcher = Join-Path $bin 'launcher.exe'
$out.files = [ordered]@{
  launcher = (Test-Path -LiteralPath $launcher)
  bun = (Test-Path -LiteralPath (Join-Path $bin 'bun.exe'))
  mainJs = (Test-Path -LiteralPath (Join-Path $dst 'Resources\main.js'))
  launcherSha256 = (Get-FileHash -LiteralPath $launcher -Algorithm SHA256).Hash.ToLower()
  bunSha256 = (Get-FileHash -LiteralPath (Join-Path $bin 'bun.exe') -Algorithm SHA256).Hash.ToLower()
  mainJsSha256 = (Get-FileHash -LiteralPath (Join-Path $dst 'Resources\main.js') -Algorithm SHA256).Hash.ToLower()
}
Say ("files present: launcher=" + $out.files.launcher + " bun=" + $out.files.bun + " mainJs=" + $out.files.mainJs + " launcherSha=" + $out.files.launcherSha256.Substring(0,16))

function Get-Tree([int]$RootPid) {
  $table = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine, ExecutablePath)
  $set = New-Object System.Collections.Generic.HashSet[int]
  [void]$set.Add($RootPid)
  $changed = $true
  while ($changed) {
    $changed = $false
    foreach ($row in $table) { if ($set.Contains([int]$row.ProcessId)) { continue }; if ($set.Contains([int]$row.ParentProcessId)) { [void]$set.Add([int]$row.ProcessId); $changed = $true } }
  }
  $rows = @()
  foreach ($row in $table) { if ($set.Contains([int]$row.ProcessId)) { $cmd = [string]$row.CommandLine; if ($cmd.Length -gt 300) { $cmd = $cmd.Substring(0,300) + '...' }; $rows += [ordered]@{ pid = [int]$row.ProcessId; parentPid = [int]$row.ParentProcessId; name = [string]$row.Name; exe = [string]$row.ExecutablePath; commandLine = $cmd } } }
  return @{ set = $set; rows = $rows }
}

$env = New-FreshEnv @{ 'EV_LICENSE_SERVICE_URL' = 'https://192.168.2.90:8443' } @()
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $launcher
$psi.WorkingDirectory = $bin
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $false
$psi.EnvironmentVariables.Clear()
foreach ($k in $env.Keys) { try { $psi.EnvironmentVariables[$k] = [string]$env[$k] } catch { } }
$proc = [System.Diagnostics.Process]::Start($psi)
$launcherPid = $proc.Id
$out.launch = [ordered]@{ launcherPid = $launcherPid; startedAtUtc = (Get-Date).ToUniversalTime().ToString('o'); envTls = (Get-TlsEnv $env); licenseServiceUrl = $env['EV_LICENSE_SERVICE_URL'] }
Say ("launcher started pid=" + $launcherPid + " EV_LICENSE_SERVICE_URL=" + $env['EV_LICENSE_SERVICE_URL'] + " NODE_USE_SYSTEM_CA=" + $env['NODE_USE_SYSTEM_CA'])

$appLog = Join-Path $bin 'app.log'
$sw2 = [Diagnostics.Stopwatch]::StartNew()
$deadline = (Get-Date).AddSeconds(60)
$ready = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 800
  if (Test-Path -LiteralPath $appLog) {
    $txt = ''
    try { $txt = [IO.File]::ReadAllText($appLog) } catch { }
    # The Desktop app logs its bundled loopback service URL ("...http://127.0.0.1:<port>"); match on ASCII only
    # so the job script stays pure ASCII (Windows PowerShell 5.1 reads BOM-less scripts with the ANSI code page).
    if ($txt -match 'http://127\.0\.0\.1:\d+') { $ready = $true; break }
  }
}
$out.waitForLocalService = [ordered]@{ elapsedMs = [math]::Round($sw2.Elapsed.TotalMilliseconds); ready = $ready }
Say ("waited for desktop local service: ready=" + $ready + " ms=" + $out.waitForLocalService.elapsedMs)
Start-Sleep -Seconds 8

$tree = Get-Tree $launcherPid
$pids = @($tree.rows | ForEach-Object { $_.pid })
$out.processTree = $tree.rows
$out.processCount = $tree.rows.Count
$out.listeningByTree = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $pids -contains [int]$_.OwningProcess } | ForEach-Object { [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; owningProcess = [int]$_.OwningProcess } })
$out.tcpToServiceByTree = @(Get-NetTCPConnection -RemotePort 8443 -ErrorAction SilentlyContinue | Where-Object { $pids -contains [int]$_.OwningProcess } | ForEach-Object { [ordered]@{ localAddress = [string]$_.LocalAddress; localPort = [int]$_.LocalPort; remoteAddress = [string]$_.RemoteAddress; remotePort = [int]$_.RemotePort; state = [string]$_.State; owningProcess = [int]$_.OwningProcess } })
$out.windowTitles = @()
foreach ($row in $tree.rows) { $p = Get-Process -Id $row.pid -ErrorAction SilentlyContinue; if ($p -and $p.MainWindowTitle) { $out.windowTitles += ($row.name + ' :: ' + $p.MainWindowTitle) } }
if (Test-Path -LiteralPath $appLog) { $out.appLog = [IO.File]::ReadAllText($appLog) } else { $out.appLog = $null }
$out.desktopDataDirs = [ordered]@{
  localAppData_eVideoV2 = (Test-Path (Join-Path $env:LOCALAPPDATA 'eVideoV2\data'))
  localAppData_ns = (Test-Path (Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2\data'))
  webview2UserData = (Test-Path (Join-Path $bin 'bun.exe.WebView2'))
}
Say ("processCount=" + $out.processCount + " names=" + (($tree.rows | ForEach-Object { $_.name }) -join ',') + " windows=" + ($out.windowTitles -join ';'))
Say ("listening=" + (($out.listeningByTree | ForEach-Object { $_.localAddress + ':' + $_.localPort }) -join ',') + " tcpToService=" + $out.tcpToServiceByTree.Count)

# stop only the tree this job started
$stopped = @()
foreach ($row in @($tree.rows | Sort-Object { if ($_.name -eq 'bun.exe') { 0 } else { 1 } })) {
  try { Stop-Process -Id $row.pid -Force -ErrorAction SilentlyContinue; $stopped += $row.pid } catch { }
}
Start-Sleep -Seconds 2
$after = Get-Tree $launcherPid
$out.cleanup = [ordered]@{ stoppedPids = $stopped; remainingPids = @($after.rows | ForEach-Object { $_.pid }) }
SaveJson '08-desktop-app-launch.json' $out
Say ("cleanup: stopped=" + ($stopped -join ',') + " remaining=" + (@($after.rows | ForEach-Object { $_.pid }) -join ','))
Say 'JOB08 DONE'
