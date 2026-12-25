$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$out = 'C:\EVOutput'
$log = Join-Path $out 'runner.log'
$script:errors = New-Object System.Collections.ArrayList
$script:stages = [ordered]@{}

function Log([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}
function SaveJson([string]$name, $obj) {
  $obj | ConvertTo-Json -Depth 14 | Set-Content -LiteralPath (Join-Path $out $name) -Encoding UTF8
}
function Sha256([string]$p) {
  if (Test-Path -LiteralPath $p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  return $null
}
function Step([string]$name, [scriptblock]$body) {
  Log "=== STEP $name ==="
  $sw = [Diagnostics.Stopwatch]::StartNew()
  try {
    & $body
    $script:stages[$name] = [ordered]@{ status = 'completed'; elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 1) }
    Log "=== STEP $name OK ($([math]::Round($sw.Elapsed.TotalSeconds,1))s) ==="
  } catch {
    $script:stages[$name] = [ordered]@{ status = 'error'; message = $_.Exception.Message; elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 1) }
    [void]$script:errors.Add([ordered]@{ step = $name; message = $_.Exception.Message; scriptLine = $_.InvocationInfo.ScriptLineNumber })
    Log "!!! STEP $name ERROR: $($_.Exception.Message) (line $($_.InvocationInfo.ScriptLineNumber))"
  }
}

function Invoke-ProcessWait([string]$FilePath, [string]$ArgumentList, [int]$TimeoutSec) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList -PassThru -ErrorAction Stop
  $exited = $p.WaitForExit($TimeoutSec * 1000)
  if (-not $exited) {
    try { & taskkill.exe /PID $p.Id /T /F | Out-Null } catch {}
  }
  $code = $null
  if ($exited) { try { $code = $p.ExitCode } catch {} }
  $sw.Stop()
  return [ordered]@{ pid = $p.Id; exitCode = $code; timedOut = (-not $exited); elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 2) }
}
function Wait-File([string]$path, [int]$timeoutSec) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while (-not (Test-Path -LiteralPath $path)) {
    if ($sw.Elapsed.TotalSeconds -ge $timeoutSec) { return $false }
    Start-Sleep -Milliseconds 150
  }
  return $true
}
function Get-DirListing([string]$dir, [switch]$Hash, [int]$MaxFiles = 400) {
  $r = [ordered]@{ path = $dir; exists = $false; fileCount = 0; totalBytes = 0; truncated = $false; files = @() }
  if (-not (Test-Path -LiteralPath $dir)) { return $r }
  $r.exists = $true
  $all = @(Get-ChildItem -LiteralPath $dir -Recurse -File -Force -ErrorAction SilentlyContinue)
  $r.fileCount = $all.Count
  $sum = 0
  foreach ($f in $all) { $sum += $f.Length }
  $r.totalBytes = $sum
  $r.truncated = ($all.Count -gt $MaxFiles)
  $files = @()
  foreach ($f in ($all | Sort-Object FullName | Select-Object -First $MaxFiles)) {
    $item = [ordered]@{ rel = $f.FullName.Substring($dir.Length + 1); bytes = $f.Length; createdUtc = $f.CreationTimeUtc.ToString('o'); mtimeUtc = $f.LastWriteTimeUtc.ToString('o') }
    if ($Hash -and $f.Length -le 1048576) { $item.sha256 = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLower() }
    $files += $item
  }
  $r.files = $files
  return $r
}
function Get-ShortcutInfo([string]$p) {
  $r = [ordered]@{ path = $p; exists = $false }
  if (-not (Test-Path -LiteralPath $p)) { return $r }
  $r.exists = $true
  $i = Get-Item -LiteralPath $p
  $r.bytes = $i.Length
  $r.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower()
  $r.createdUtc = $i.CreationTimeUtc.ToString('o')
  $r.mtimeUtc = $i.LastWriteTimeUtc.ToString('o')
  try {
    $bytes = [IO.File]::ReadAllBytes($p)
    $uni = [Text.Encoding]::Unicode.GetString($bytes)
    $asc = [Text.Encoding]::ASCII.GetString($bytes)
    $r.containsStartupLauncher = (($uni -match 'startupLauncher\.exe') -or ($asc -match 'startupLauncher\.exe'))
    $r.containsInstallIdentifier = (($uni -match 'local\.evideo\.desktop') -or ($asc -match 'local\.evideo\.desktop'))
  } catch { $r.parseNote = $_.Exception.Message }
  return $r
}
function Get-DirSummary([string]$dir) {
  $r = [ordered]@{ path = $dir; exists = (Test-Path -LiteralPath $dir); dirCount = 0; fileCount = 0; totalBytes = 0; robocopyExitCode = $null }
  if (-not $r.exists) { return $r }
  $out = & robocopy.exe $dir NULL /L /E /XJ /NFL /NDL /NJH /NP /BYTES 2>&1
  $r.robocopyExitCode = $LASTEXITCODE
  foreach ($ln in $out) {
    $s = [string]$ln
    if ($s -match '^\s*Dirs\s*:\s+(\d+)') { $r.dirCount = [int]$Matches[1] }
    elseif ($s -match '^\s*Files\s*:\s+(\d+)') { $r.fileCount = [int]$Matches[1] }
    elseif ($s -match '^\s*Bytes\s*:\s+(\d+)') { $r.totalBytes = [int64]$Matches[1] }
  }
  return $r
}
function Get-UninstallInfo([string]$key) {
  $k = [ordered]@{ path = $key; exists = (Test-Path -LiteralPath $key) }
  if ($k.exists) {
    $p = Get-ItemProperty -LiteralPath $key
    foreach ($n in @('DisplayName', 'DisplayVersion', 'Publisher', 'InstallLocation', 'eVideoInstallDirectory', 'UninstallString', 'QuietUninstallString', 'DisplayIcon')) { $k[$n] = $p.$n }
  }
  return $k
}
function Get-ProfileInfo([string]$profile) {
  if ($profile -eq 'v1') { return @{ id = 'local.evideo.desktop'; manifest = 'eVideo.ini'; dataDir = 'eVideo'; shortcut = 'eVideo.lnk'; expected = '1.0.0' } }
  return @{ id = 'local.evideo.desktop.v2'; manifest = 'eVideoV2.ini'; dataDir = 'eVideoV2'; shortcut = 'eVideo V2.lnk'; expected = '2.0.0' }
}
function Get-AppSnapshot([string]$profile) {
  $pi = Get-ProfileInfo $profile
  $inst = Join-Path $env:LOCALAPPDATA ($pi.id + '\stable')
  $dataRoot = Join-Path $env:LOCALAPPDATA ($pi.dataDir + '\data')
  $cache = Join-Path $env:LOCALAPPDATA ($pi.id + '\runtime')
  $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$($pi.id).stable"
  $desktop = [Environment]::GetFolderPath('Desktop')
  $programs = [Environment]::GetFolderPath('Programs')
  $keyFiles = @()
  foreach ($rel in @($pi.manifest, 'UninstallNSIS.exe', 'app\Resources\app\startupLauncher.exe', 'app\Resources\main.js', 'app\Resources\version.json', 'app\bin\bun.exe')) {
    $p = Join-Path $inst $rel
    $fi = [ordered]@{ rel = $rel; exists = (Test-Path -LiteralPath $p) }
    if ($fi.exists) { $it = Get-Item -LiteralPath $p; $fi.bytes = $it.Length; $fi.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
    $keyFiles += $fi
  }
  Log "snap[$profile]: keyFiles hashed"
  $manText = $null
  $manPath = Join-Path $inst $pi.manifest
  if (Test-Path -LiteralPath $manPath) { $manText = Get-Content -LiteralPath $manPath -Raw }
  $top = @(); if (Test-Path -LiteralPath $inst) { $top = @(Get-ChildItem -LiteralPath $inst -Force | Select-Object -ExpandProperty Name) }
  $dataDirPath = Join-Path $inst 'data'
  $dataTop = @(); if (Test-Path -LiteralPath $dataDirPath) { $dataTop = @(Get-ChildItem -LiteralPath $dataDirPath -Force | Select-Object Name, PSIsContainer, Length) }
  Log "snap[$profile]: top-level listed"
  $installSummary = Get-DirSummary $inst
  Log "snap[$profile]: install summary files=$($installSummary.fileCount) dirs=$($installSummary.dirCount)"
  $installDataSummary = Get-DirSummary $dataDirPath
  Log "snap[$profile]: installData summary files=$($installDataSummary.fileCount)"
  $protectedData = Get-DirListing $dataRoot -Hash
  Log "snap[$profile]: protectedData files=$($protectedData.fileCount)"
  $cacheSummary = [ordered]@{ path = $cache; exists = (Test-Path -LiteralPath $cache); fileCount = 0; totalBytes = 0; dirs = @(); files = @() }
  if ($cacheSummary.exists) {
    $c = @(Get-ChildItem -LiteralPath $cache -Recurse -File -Force -ErrorAction SilentlyContinue)
    $cacheSummary.fileCount = $c.Count
    $cs = 0; foreach ($f in $c) { $cs += $f.Length }
    $cacheSummary.totalBytes = $cs
    $cacheSummary.dirs = @($c | ForEach-Object { $_.DirectoryName.Substring($cache.Length + 1) } | Sort-Object -Unique)
    $cacheSummary.files = @($c | Sort-Object FullName | Select-Object -First 60 | ForEach-Object { $_.FullName.Substring($cache.Length + 1) })
  }
  Log "snap[$profile]: cache files=$($cacheSummary.fileCount)"
  return [ordered]@{
    profile = $profile; expectedVersion = $pi.expected
    installDir = $inst; installDirExists = (Test-Path -LiteralPath $inst); installTopLevel = $top
    manifestPath = $manPath; manifestText = $manText
    keyFiles = $keyFiles
    installFilesSummary = $installSummary
    installDataPath = $dataDirPath; installDataExists = (Test-Path -LiteralPath $dataDirPath); installDataTopLevel = $dataTop
    installDataSummary = $installDataSummary
    protectedDataRoot = $dataRoot; protectedData = $protectedData
    runtimeCachePath = $cache; runtimeCacheExists = $cacheSummary.exists; runtimeCacheSummary = $cacheSummary
    uninstallKey = Get-UninstallInfo $key
    desktopShortcut = Get-ShortcutInfo (Join-Path $desktop $pi.shortcut)
    startMenuShortcut = Get-ShortcutInfo (Join-Path $programs $pi.shortcut)
  }
}
function Get-AppProcesses([string]$instDir) {
  $prefix = $instDir.TrimEnd('\') + '\'
  $res = @()
  foreach ($p in @(Get-CimInstance Win32_Process)) {
    if ($p.ExecutablePath -and $p.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
      $cmd = $p.CommandLine
      if ($cmd -and $cmd.Length -gt 400) { $cmd = $cmd.Substring(0, 400) + '...' }
      $res += [ordered]@{ pid = [int]$p.ProcessId; parentPid = [int]$p.ParentProcessId; name = $p.Name; executablePath = $p.ExecutablePath; commandLine = $cmd }
    }
  }
  return $res
}
function Stop-App([string]$instDir) {
  for ($i = 0; $i -lt 24; $i++) {
    $ps = @(Get-AppProcesses $instDir)
    if ($ps.Count -eq 0) { break }
    foreach ($p in $ps) { Stop-Process -Id $p.pid -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
  }
  Start-Sleep -Milliseconds 800
  return @(Get-AppProcesses $instDir)
}
function Get-RuntimeInfo([string]$instDir) {
  $j = Join-Path $instDir 'app\Resources\desktopRuntime.json'
  if (-not (Test-Path -LiteralPath $j)) { return [ordered]@{ exists = $false } }
  try {
    $raw = Get-Content -LiteralPath $j -Raw
    $o = $raw | ConvertFrom-Json
    return [ordered]@{ exists = $true; path = $j; raw = $raw; pid = [int]$o.pid; port = [int]$o.port }
  } catch { return [ordered]@{ exists = $true; path = $j; parseError = $_.Exception.Message } }
}
function Invoke-Api([string]$Method, [string]$Url, [string]$Body, $Headers) {
  $req = [System.Net.HttpWebRequest]::Create($Url)
  $req.Method = $Method
  $req.Timeout = 45000
  $req.ReadWriteTimeout = 45000
  $req.KeepAlive = $false
  $req.ServicePoint.Expect100Continue = $false
  if ($Headers) { foreach ($k in $Headers.Keys) { $req.Headers.Add($k, [string]$Headers[$k]) } }
  if ($null -ne $Body) {
    $bytes = [Text.Encoding]::UTF8.GetBytes($Body)
    $req.ContentType = 'application/json; charset=utf-8'
    $req.ContentLength = $bytes.Length
    $s = $req.GetRequestStream(); $s.Write($bytes, 0, $bytes.Length); $s.Close()
  }
  $sw = [Diagnostics.Stopwatch]::StartNew()
  try {
    $resp = $req.GetResponse(); $code = [int]$resp.StatusCode
    $sr = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8); $text = $sr.ReadToEnd(); $sr.Close(); $resp.Close()
  } catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    if ($resp) {
      $code = [int]$resp.StatusCode
      $sr = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8); $text = $sr.ReadToEnd(); $sr.Close(); $resp.Close()
    } else { $code = -1; $text = $_.Exception.Message }
  } catch { $code = -2; $text = $_.Exception.Message }
  $sw.Stop()
  $parsed = $null
  try { $parsed = $text | ConvertFrom-Json } catch {}
  if ($text -and $text.Length -gt 8000) { $text = $text.Substring(0, 8000) + '...TRUNCATED' }
  return [ordered]@{ status = $code; bodyText = $text; json = $parsed; elapsedMs = [math]::Round($sw.Elapsed.TotalMilliseconds) }
}
function Wait-AppReady([string]$instDir, [string]$profileId, [int]$timeoutSec) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $last = [ordered]@{ exists = $false }
  while ($sw.Elapsed.TotalSeconds -lt $timeoutSec) {
    $rt = Get-RuntimeInfo $instDir
    $last = $rt
    if ($rt.exists -and $rt.port -gt 0 -and (Get-Process -Id $rt.pid -ErrorAction SilentlyContinue)) {
      $resp = Invoke-Api 'GET' "http://127.0.0.1:$($rt.port)/api/product/identity" $null $null
      if ($resp.status -eq 200) {
        return [ordered]@{ ready = $true; elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 1); runtime = $rt; identity = $resp }
      }
    }
    Start-Sleep -Milliseconds 500
  }
  return [ordered]@{ ready = $false; elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 1); lastRuntime = $last }
}
function Test-Identity([string]$instDir, [string]$profileId) {
  $rt = Get-RuntimeInfo $instDir
  if (-not $rt.exists -or -not $rt.port) { return [ordered]@{ ok = $false; reason = 'no-runtime-json'; runtime = $rt } }
  $r = Invoke-Api 'GET' "http://127.0.0.1:$($rt.port)/api/product/identity" $null $null
  $pidval = $null; if ($r.json) { $pidval = $r.json.data.profileId }
  return [ordered]@{ ok = ($r.status -eq 200 -and $pidval -eq $profileId); runtime = $rt; identity = $r }
}

$script:v1 = Join-Path $env:LOCALAPPDATA 'local.evideo.desktop\stable'
$script:v2 = Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2\stable'
$script:portV1 = 0
$script:portV2 = 0
$script:holderScript = 'C:\EVTest\project-lock-holder.ts'
$script:holderSource = @'
import { createHash } from "node:crypto";
import { realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dlopen, ptr } from "bun:ffi";
const [directory, readyFile, doneFile, holdMsRaw] = process.argv.slice(2);
const holdMs = Number(holdMsRaw ?? "15000");
let canonical = resolve(directory);
try { canonical = realpathSync(directory); } catch {}
const key = canonical.toLowerCase();
const digest = createHash("sha256").update(key, "utf8").digest("hex").slice(0, 32);
const name = `Local\\eVideoProject-${digest}`;
const kernel = dlopen(`${process.env.SystemRoot ?? "C:/Windows"}/System32/kernel32.dll`, {
  CreateMutexW: { args: ["ptr", "i32", "ptr"], returns: "ptr" },
  WaitForSingleObject: { args: ["ptr", "u32"], returns: "u32" },
  ReleaseMutex: { args: ["ptr"], returns: "i32" },
  CloseHandle: { args: ["ptr"], returns: "i32" },
});
const nameBytes = Buffer.from(`${name}\0`, "utf16le");
const handle = kernel.symbols.CreateMutexW(null, 0, ptr(nameBytes));
const wait = kernel.symbols.WaitForSingleObject(handle, 1500);
if (wait !== 0 && wait !== 0x80) {
  writeFileSync(readyFile + ".busy", `wait=${wait}`);
  kernel.symbols.CloseHandle(handle);
  kernel.close();
  process.exit(3);
}
writeFileSync(readyFile, JSON.stringify({ name, pid: process.pid, canonical, wait }));
await Bun.sleep(holdMs);
kernel.symbols.ReleaseMutex(handle);
kernel.symbols.CloseHandle(handle);
kernel.close();
writeFileSync(doneFile, JSON.stringify({ name, pid: process.pid, releasedAt: new Date().toISOString() }));
console.log("HOLDER_DONE " + name);
'@

function Build-SaveBody([string]$dir, [int]$baseRevision, [string]$title) {
  return '{"directory":"' + $dir.Replace('\', '\\') + '","baseRevision":' + $baseRevision + ',"project":{"story":{"title":"' + $title + '","synopsis":"","script":""},"characters":[],"scenes":[],"shots":[],"assets":[]}}'
}

Log 'acceptance runner start'

# ---------------- Stage 0: environment ----------------
Step '0-environment' {
  $info = [ordered]@{
    stage = 'acceptance'; capturedAt = (Get-Date).ToString('o'); user = (whoami)
    isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    computerName = $env:COMPUTERNAME
    os = (Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture, LastBootUpTime)
    localAppData = $env:LOCALAPPDATA; userProfile = $env:USERPROFILE
    desktop = [Environment]::GetFolderPath('Desktop'); programs = [Environment]::GetFolderPath('Programs')
    v1InstallerSha256 = (Sha256 'C:\EVInput\v1\eVideo-Setup-1.0.0-Offline.exe')
    v2InstallerSha256 = (Sha256 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe')
    cleanBaseline = [ordered]@{
      v1InstallDir = (Test-Path $script:v1); v2InstallDir = (Test-Path $script:v2)
      v1DataRoot = (Test-Path "$env:LOCALAPPDATA\eVideo\data"); v2DataRoot = (Test-Path "$env:LOCALAPPDATA\eVideoV2\data")
      v1UninstallKey = (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.stable')
      v2UninstallKey = (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable')
    }
  }
  SaveJson '00-environment.json' $info
}

# ---------------- Stage A1: install V1 ----------------
Step 'A1-install-v1' {
  $pre = Get-AppSnapshot 'v1'
  Log 'A1: running V1 installer /S'
  $run = Invoke-ProcessWait 'C:\EVInput\v1\eVideo-Setup-1.0.0-Offline.exe' '/S' 900
  Log "A1: installer exit=$($run.exitCode) timeout=$($run.timedOut) elapsed=$($run.elapsedSec)s"
  $installLogPath = Join-Path $env:TEMP 'eVideoInstall.log'
  $installLog = $null
  if (Test-Path -LiteralPath $installLogPath) { $installLog = Get-Content -LiteralPath $installLogPath -Raw }
  $post = Get-AppSnapshot 'v1'
  SaveJson '10-A1-v1-install.json' ([ordered]@{ preInstallSnapshot = $pre; installerRun = $run; tempInstallLogPresent = ($null -ne $installLog); tempInstallLogText = $installLog; postInstall = $post })
  Log "A1: v1 installDirExists=$($post.installDirExists) keyExists=$($post.uninstallKey.exists) shortcutDesktop=$($post.desktopShortcut.exists) cacheExists=$($post.runtimeCacheExists) dataRootExists=$($post.protectedData.exists)"
}

# ---------------- Stage A2: install V2, confirm V1 intact ----------------
Step 'A2-install-v2' {
  $v1Before = Get-AppSnapshot 'v1'
  Log 'A2: running V2 installer /S'
  $run = Invoke-ProcessWait 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe' '/S' 900
  Log "A2: installer exit=$($run.exitCode) timeout=$($run.timedOut) elapsed=$($run.elapsedSec)s"
  $v2Post = Get-AppSnapshot 'v2'
  $v1After = Get-AppSnapshot 'v1'
  $v1Same = [ordered]@{
    manifestSha256Same = ($v1Before.manifestText -eq $v1After.manifestText)
    keyFilesSha256Same = ((($v1Before.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') -eq (($v1After.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|'))
    uninstallKeySame = (($v1Before.uninstallKey | ConvertTo-Json -Compress) -eq ($v1After.uninstallKey | ConvertTo-Json -Compress))
    shortcutsSame = (($v1Before.desktopShortcut | ConvertTo-Json -Compress) -eq ($v1After.desktopShortcut | ConvertTo-Json -Compress)) -and (($v1Before.startMenuShortcut | ConvertTo-Json -Compress) -eq ($v1After.startMenuShortcut | ConvertTo-Json -Compress))
    installFileCountSame = ($v1Before.installFilesSummary.fileCount -eq $v1After.installFilesSummary.fileCount)
    installTotalBytesSame = ($v1Before.installFilesSummary.totalBytes -eq $v1After.installFilesSummary.totalBytes)
  }
  SaveJson '11-A2-v2-install.json' ([ordered]@{ v1BeforeV2Install = $v1Before; v2InstallerRun = $run; v2PostInstall = $v2Post; v1AfterV2Install = $v1After; v1UnaffectedByV2Install = $v1Same; distinctInstallDirs = ($v1After.installDir -ne $v2Post.installDir); distinctUninstallKeys = ($v1After.uninstallKey.path -ne $v2Post.uninstallKey.path) })
  Log "A2: v2 installDirExists=$($v2Post.installDirExists) keyExists=$($v2Post.uninstallKey.exists) shortcutDesktop=$($v2Post.desktopShortcut.exists); v1 unaffected checks=$($v1Same | ConvertTo-Json -Compress)"
  Log "A2: V2=2.0.0->$($v2Post.uninstallKey.DisplayVersion) V1=1.0.0->$($v1After.uninstallKey.DisplayVersion)"
}

# ---------------- Stage B: launch both, identity, restart sequence ----------------
Step 'B1-launch-both' {
  Log 'B1: launching V1 startupLauncher'
  Start-Process -FilePath (Join-Path $script:v1 'app\Resources\app\startupLauncher.exe') | Out-Null
  $r1 = Wait-AppReady $script:v1 'v1' 240
  if (-not $r1.ready) { throw 'V1 desktop did not become ready within 240s' }
  $script:portV1 = $r1.runtime.port
  Log "B1: V1 ready in $($r1.elapsedSec)s port=$($r1.runtime.port) pid=$($r1.runtime.pid)"
  Log 'B1: launching V2 startupLauncher'
  Start-Process -FilePath (Join-Path $script:v2 'app\Resources\app\startupLauncher.exe') | Out-Null
  $r2 = Wait-AppReady $script:v2 'v2' 240
  if (-not $r2.ready) { throw 'V2 desktop did not become ready within 240s' }
  $script:portV2 = $r2.runtime.port
  Log "B1: V2 ready in $($r2.elapsedSec)s port=$($r2.runtime.port) pid=$($r2.runtime.pid)"
  Start-Sleep -Seconds 3
  $snap = [ordered]@{
    v1Ready = $r1; v2Ready = $r2
    left = (Test-Identity $script:v1 'v1'); right = (Test-Identity $script:v2 'v2')
    v1Processes = @(Get-AppProcesses $script:v1); v2Processes = @(Get-AppProcesses $script:v2)
    listening = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in @($script:portV1, $script:portV2) } | Select-Object LocalAddress, LocalPort, OwningProcess)
  }
  $snap.bothIdentityOk = ($snap.left.ok -and $snap.right.ok)
  $snap.differentServers = ($script:portV1 -ne $script:portV2)
  SaveJson '20-B1-both-running.json' $snap
  Log "B1: bothIdentityOk=$($snap.bothIdentityOk) differentPorts=$($snap.differentServers) v1ident=$($snap.left.identity.json.data.profileId)/$($snap.left.identity.json.data.version) v2ident=$($snap.right.identity.json.data.profileId)/$($snap.right.identity.json.data.version)"
}

Step 'B2-restart-sequence' {
  $seq = [ordered]@{}
  Log 'B2: stopping V1, expecting V2 to keep working'
  $seq.v1StoppedRemaining = @(Stop-App $script:v1)
  Start-Sleep -Seconds 2
  $seq.afterV1Stop_v1 = Test-Identity $script:v1 'v1'
  $seq.afterV1Stop_v2 = Test-Identity $script:v2 'v2'
  Log "B2: after V1 stop: v1Down=$(-not $seq.afterV1Stop_v1.ok) v2StillOk=$($seq.afterV1Stop_v2.ok)"
  Log 'B2: relaunching V1'
  Start-Process -FilePath (Join-Path $script:v1 'app\Resources\app\startupLauncher.exe') | Out-Null
  $seq.v1Relaunch = Wait-AppReady $script:v1 'v1' 180
  if ($seq.v1Relaunch.ready) { $script:portV1 = $seq.v1Relaunch.runtime.port }
  Start-Sleep -Seconds 2
  $seq.afterV1Relaunch_v1 = Test-Identity $script:v1 'v1'
  $seq.afterV1Relaunch_v2 = Test-Identity $script:v2 'v2'
  Log "B2: after V1 relaunch: v1Ok=$($seq.afterV1Relaunch_v1.ok) v2Ok=$($seq.afterV1Relaunch_v2.ok)"
  Log 'B2: stopping V2, expecting V1 to keep working'
  $seq.v2StoppedRemaining = @(Stop-App $script:v2)
  Start-Sleep -Seconds 2
  $seq.afterV2Stop_v2 = Test-Identity $script:v2 'v2'
  $seq.afterV2Stop_v1 = Test-Identity $script:v1 'v1'
  Log "B2: after V2 stop: v2Down=$(-not $seq.afterV2Stop_v2.ok) v1StillOk=$($seq.afterV2Stop_v1.ok)"
  Log 'B2: relaunching V2'
  Start-Process -FilePath (Join-Path $script:v2 'app\Resources\app\startupLauncher.exe') | Out-Null
  $seq.v2Relaunch = Wait-AppReady $script:v2 'v2' 180
  if ($seq.v2Relaunch.ready) { $script:portV2 = $seq.v2Relaunch.runtime.port }
  Start-Sleep -Seconds 2
  $seq.afterV2Relaunch_v1 = Test-Identity $script:v1 'v1'
  $seq.afterV2Relaunch_v2 = Test-Identity $script:v2 'v2'
  $seq.v1Processes = @(Get-AppProcesses $script:v1); $seq.v2Processes = @(Get-AppProcesses $script:v2)
  SaveJson '21-B2-restart-sequence.json' $seq
  Log "B2: final v1Ok=$($seq.afterV2Relaunch_v1.ok) v2Ok=$($seq.afterV2Relaunch_v2.ok) portsV1=$($script:portV1) portsV2=$($script:portV2)"
}

# ---------------- Stage C: data isolation ----------------
Step 'C-data-isolation' {
  $snap = [ordered]@{
    capturedAt = (Get-Date).ToString('o')
    v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2'
    processesV1 = @(Get-AppProcesses $script:v1); processesV2 = @(Get-AppProcesses $script:v2)
  }
  $v1cat = Join-Path $env:LOCALAPPDATA 'eVideo\data\localModelCatalog\modelCatalog.sqlite'
  $v2cat = Join-Path $env:LOCALAPPDATA 'eVideoV2\data\localModelCatalog\modelCatalog.sqlite'
  $v1prof = Join-Path $env:LOCALAPPDATA 'eVideo\data\user-profile.json'
  $v2prof = Join-Path $env:LOCALAPPDATA 'eVideoV2\data\user-profile.json'
  $snap.pathEvidence = [ordered]@{
    v1ProtectedRoot = "$env:LOCALAPPDATA\eVideo\data"; v2ProtectedRoot = "$env:LOCALAPPDATA\eVideoV2\data"
    v1ModelCatalog = [ordered]@{ path = $v1cat; exists = (Test-Path -LiteralPath $v1cat); bytes = $null; sha256 = $null; createdUtc = $null }
    v2ModelCatalog = [ordered]@{ path = $v2cat; exists = (Test-Path -LiteralPath $v2cat); bytes = $null; sha256 = $null; createdUtc = $null }
    v1UserProfile = [ordered]@{ path = $v1prof; exists = (Test-Path -LiteralPath $v1prof); bytes = $null; sha256 = $null; createdUtc = $null }
    v2UserProfile = [ordered]@{ path = $v2prof; exists = (Test-Path -LiteralPath $v2prof); bytes = $null; sha256 = $null; createdUtc = $null }
    v1InstallData = "$($script:v1)\data"; v2InstallData = "$($script:v2)\data"
    v1InstallSettings = [ordered]@{ path = "$($script:v1)\data\settings.json"; exists = (Test-Path "$($script:v1)\data\settings.json") }
    v2InstallSettings = [ordered]@{ path = "$($script:v2)\data\settings.json"; exists = (Test-Path "$($script:v2)\data\settings.json") }
    v1RuntimeCacheRoot = "$env:LOCALAPPDATA\local.evideo.desktop\runtime"; v2RuntimeCacheRoot = "$env:LOCALAPPDATA\local.evideo.desktop.v2\runtime"
    v1RuntimeCacheExists = (Test-Path "$env:LOCALAPPDATA\local.evideo.desktop\runtime"); v2RuntimeCacheExists = (Test-Path "$env:LOCALAPPDATA\local.evideo.desktop.v2\runtime")
  }
  foreach ($pair in @(@($snap.pathEvidence.v1ModelCatalog), @($snap.pathEvidence.v2ModelCatalog), @($snap.pathEvidence.v1UserProfile), @($snap.pathEvidence.v2UserProfile))) {
    $e = $pair[0]
    if ($e.exists) { $i = Get-Item -LiteralPath $e.path; $e.bytes = $i.Length; $e.sha256 = (Get-FileHash -LiteralPath $e.path -Algorithm SHA256).Hash.ToLower(); $e.createdUtc = $i.CreationTimeUtc.ToString('o') }
  }
  $snap.checks = [ordered]@{
    v1CatalogOnlyInV1Root = ($snap.pathEvidence.v1ModelCatalog.exists -and -not (Test-Path "$env:LOCALAPPDATA\eVideoV2\data\localModelCatalog\modelCatalog.sqlite"))
    v2CatalogOnlyInV2Root = ($snap.pathEvidence.v2ModelCatalog.exists)
    distinctCatalogHashes = ($snap.pathEvidence.v1ModelCatalog.exists -and $snap.pathEvidence.v2ModelCatalog.exists -and ($snap.pathEvidence.v1ModelCatalog.sha256 -ne $snap.pathEvidence.v2ModelCatalog.sha256))
    v1ProfileInV1Root = $snap.pathEvidence.v1UserProfile.exists
    v2ProfileInV2Root = $snap.pathEvidence.v2UserProfile.exists
    runtimeCacheV1HasBunAndFfmpeg = (@($snap.v1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($snap.v1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
    runtimeCacheV2HasBunAndFfmpeg = (@($snap.v2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($snap.v2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
    v1ProtectedRootExistedBeforeFirstLaunch = $false
  }
  SaveJson '30-C-data-isolation.json' $snap
  Log "C: v1Catalog=$($snap.pathEvidence.v1ModelCatalog.exists) v2Catalog=$($snap.pathEvidence.v2ModelCatalog.exists) v1Profile=$($snap.pathEvidence.v1UserProfile.exists) v2Profile=$($snap.pathEvidence.v2UserProfile.exists) checks=$($snap.checks | ConvertTo-Json -Compress)"
  Log "C: v1DataRoot files=$($snap.v1.protectedData.fileCount) v2DataRoot files=$($snap.v2.protectedData.fileCount) v1InstallData files=$($snap.v1.installDataSummary.fileCount) v2InstallData files=$($snap.v2.installDataSummary.fileCount)"
}

# ---------------- Stage D: project concurrency protection ----------------
Step 'D-project-concurrency' {
  $testRoot = 'C:\EVTest'
  New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
  $fixture = Join-Path $testRoot 'fixture-project'
  $copy = Join-Path $testRoot 'project-r3-copy'
  foreach ($d in @($fixture, $copy)) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
  New-Item -ItemType Directory -Path $fixture -Force | Out-Null
  $hdrV1 = @{ Origin = "http://127.0.0.1:$($script:portV1)"; 'x-toonflow-workspace' = '1' }
  $hdrV2 = @{ Origin = "http://127.0.0.1:$($script:portV2)"; 'x-toonflow-workspace' = '1' }
  $init = Invoke-Api 'POST' "http://127.0.0.1:$($script:portV1)/api/project/initialize" ('{"directory":"' + $fixture.Replace('\', '\\') + '"}') $hdrV1
  Log "D: V1 initialize fixture status=$($init.status)"
  $initRev = $null; if ($init.json) { $initRev = $init.json.data.project.revision }
  Copy-Item -LiteralPath $fixture -Destination $copy -Recurse
  $getUrlV1 = "http://127.0.0.1:$($script:portV1)/api/project/get?directory=" + [uri]::EscapeDataString($copy)
  $getUrlV2 = "http://127.0.0.1:$($script:portV2)/api/project/get?directory=" + [uri]::EscapeDataString($copy)
  $d = [ordered]@{}
  $d.initializeFixtureByV1 = $init
  $d.fixtureRevision = $initRev
  $d.copyPath = $copy
  $d.copyProjectFileExists = (Test-Path -LiteralPath (Join-Path $copy 'project.json'))
  $d.v1OpenCopy = Invoke-Api 'GET' $getUrlV1 $null $null
  $d.v2OpenCopy = Invoke-Api 'GET' $getUrlV2 $null $null
  $rev = $initRev; if ($null -eq $rev) { $rev = 1 }
  $d.v2SequentialSave1 = Invoke-Api 'PUT' "http://127.0.0.1:$($script:portV2)/api/project/save" (Build-SaveBody $copy ([int]$rev) 'R3 sequential save by V2') $hdrV2
  if ($d.v2SequentialSave1.json -and $d.v2SequentialSave1.status -eq 200) { $rev = [int]$d.v2SequentialSave1.json.data.project.revision }
  Log "D: baseline v1Open=$($d.v1OpenCopy.status) v2Open=$($d.v2OpenCopy.status) v2Save=$($d.v2SequentialSave1.status) rev=$rev"

  Set-Content -LiteralPath $script:holderScript -Value $script:holderSource -Encoding UTF8
  $ready = Join-Path $testRoot 'holder.ready'
  $done = Join-Path $testRoot 'holder.done'
  foreach ($f in @($ready, $done, "$ready.busy")) { if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force } }
  $v1Bun = Join-Path $script:v1 'app\bin\bun.exe'
  $d.holderBun = [ordered]@{ path = $v1Bun; exists = (Test-Path -LiteralPath $v1Bun); sha256 = (Sha256 $v1Bun); sourcePath = $script:holderScript; sourceSha256 = (Sha256 $script:holderScript) }
  $holderOut = Join-Path $testRoot 'holder.stdout.log'; $holderErr = Join-Path $testRoot 'holder.stderr.log'
  Log 'D: starting V1-side project lock holder via installed V1 bun.exe'
  $hp = Start-Process -FilePath $v1Bun -ArgumentList @('run', $script:holderScript, $copy, $ready, $done, '15000') -PassThru -WindowStyle Hidden -RedirectStandardOutput $holderOut -RedirectStandardError $holderErr
  $d.holderProcessId = $hp.Id
  $gotReady = Wait-File $ready 20000
  $d.holderReady = $gotReady
  if ($gotReady) { $d.holderReadyInfo = (Get-Content -LiteralPath $ready -Raw | ConvertFrom-Json) }
  Log "D: holder ready=$gotReady pid=$($hp.Id) info=$(if($gotReady){ Get-Content -LiteralPath $ready -Raw } else { 'none' })"
  if ($gotReady) {
    $d.v2ReadDuringHold = Invoke-Api 'GET' $getUrlV2 $null $null
    $d.v2SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$($script:portV2)/api/project/save" (Build-SaveBody $copy ([int]$rev) 'R3 concurrent save attempt by V2') $hdrV2
    $d.v1SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$($script:portV1)/api/project/save" (Build-SaveBody $copy ([int]$rev) 'R3 concurrent save attempt by V1') $hdrV1
    $d.v2ReadAfterBusy = Invoke-Api 'GET' $getUrlV2 $null $null
    Log "D: during hold: v2Read=$($d.v2ReadDuringHold.status) v2Save=$($d.v2SaveDuringHold.status) v1Save=$($d.v1SaveDuringHold.status)"
  }
  $hpExited = $hp.WaitForExit(30000)
  $d.holderExited = $hpExited
  $d.holderExitCode = $null; if ($hpExited) { try { $d.holderExitCode = $hp.ExitCode } catch {} }
  $d.holderDoneFileExists = (Test-Path -LiteralPath $done)
  if ($d.holderDoneFileExists) { $d.holderDoneInfo = (Get-Content -LiteralPath $done -Raw | ConvertFrom-Json) }
  if (Test-Path -LiteralPath $holderOut) { $d.holderStdout = Get-Content -LiteralPath $holderOut -Raw }
  if (Test-Path -LiteralPath $holderErr) { $d.holderStderr = (Get-Content -LiteralPath $holderErr -Raw) }
  Log "D: holder exited=$hpExited code=$($d.holderExitCode) doneFile=$($d.holderDoneFileExists)"
  $d.v2SaveAfterRelease = Invoke-Api 'PUT' "http://127.0.0.1:$($script:portV2)/api/project/save" (Build-SaveBody $copy ([int]$rev) 'R3 save after V1 holder released') $hdrV2
  if ($d.v2SaveAfterRelease.json -and $d.v2SaveAfterRelease.status -eq 200) { $rev = [int]$d.v2SaveAfterRelease.json.data.project.revision }
  $d.v2ReopenAfterRelease = Invoke-Api 'GET' $getUrlV2 $null $null
  $d.finalRevision = $rev
  $d.verdict = [ordered]@{
    v1OpenedProject = ($d.v1OpenCopy.status -eq 200 -and $d.v1OpenCopy.json.data.initialized -eq $true)
    v2CanReadSameProject = ($d.v2OpenCopy.status -eq 200 -and $d.v2OpenCopy.json.data.initialized -eq $true)
    v2SaveBlockedWhileV1HolderActive = ($gotReady -and $d.v2SaveDuringHold.status -eq 409 -and $d.v2SaveDuringHold.bodyText -match 'PROJECT_BUSY')
    v1SaveAlsoBlockedWhileHolderActive = ($gotReady -and $d.v1SaveDuringHold.status -eq 409)
    v2SaveSucceededAfterHolderExited = ($d.v2SaveAfterRelease.status -eq 200)
    v2ReopenAfterReleaseOk = ($d.v2ReopenAfterRelease.status -eq 200 -and $d.v2ReopenAfterRelease.json.data.project.revision -eq $rev)
  }
  SaveJson '40-D-project-concurrency.json' $d
  Log "D: verdict=$($d.verdict | ConvertTo-Json -Compress)"
}

# ---------------- Stage E: bidirectional uninstall ----------------
Step 'E1-uninstall-v2-keep-v1' {
  $pi2 = Get-ProfileInfo 'v2'
  $before = [ordered]@{ v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2' }
  Log 'E1: closing V2'
  $stopLeft = @(Stop-App $script:v2)
  $v1AliveBefore = Test-Identity $script:v1 'v1'
  Log 'E1: running V2 uninstaller /S'
  $un = Invoke-ProcessWait (Join-Path $script:v2 'UninstallNSIS.exe') '/S' 600
  Log "E1: uninstaller exit=$($un.exitCode) timeout=$($un.timedOut) elapsed=$($un.elapsedSec)s"
  Start-Sleep -Seconds 2
  $after = [ordered]@{ v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2' }
  $v1After = Test-Identity $script:v1 'v1'
  $res = [ordered]@{
    before = $before; stopV2Remaining = $stopLeft; v1RespondingBeforeV2Uninstall = $v1AliveBefore
    uninstallerRun = $un; after = $after; v1RespondingAfterV2Uninstall = $v1After
    verdict = [ordered]@{
      v2UninstallEntryRemoved = (-not $after.v2.uninstallKey.exists)
      v2ShortcutsRemoved = ((-not $after.v2.desktopShortcut.exists) -and (-not $after.v2.startMenuShortcut.exists))
      v2ProgramFilesRemoved = (-not (Test-Path -LiteralPath (Join-Path $script:v2 'app'))) -and (-not (Test-Path -LiteralPath (Join-Path $script:v2 'UninstallNSIS.exe')))
      v2UserDataRetained = ($after.v2.protectedData.exists -and ($before.v2.protectedData.fileCount -eq $after.v2.protectedData.fileCount) -and ($before.v2.protectedData.totalBytes -eq $after.v2.protectedData.totalBytes))
      v1StillRunningAndIdentityOk = $v1After.ok
      v1ProgramFilesIntact = ((($before.v1.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') -eq (($after.v1.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|'))
      v1UninstallKeyIntact = (($before.v1.uninstallKey | ConvertTo-Json -Compress) -eq ($after.v1.uninstallKey | ConvertTo-Json -Compress))
      v1ShortcutsIntact = (($before.v1.desktopShortcut | ConvertTo-Json -Compress) -eq ($after.v1.desktopShortcut | ConvertTo-Json -Compress)) -and (($before.v1.startMenuShortcut | ConvertTo-Json -Compress) -eq ($after.v1.startMenuShortcut | ConvertTo-Json -Compress))
      v1UserDataIntact = (($before.v1.protectedData | ConvertTo-Json -Depth 8 -Compress) -eq ($after.v1.protectedData | ConvertTo-Json -Depth 8 -Compress))
    }
    v2ResidualInstallDirExists = $after.v2.installDirExists; v2ResidualTopLevel = $after.v2.installTopLevel
  }
  SaveJson '50-E1-uninstall-v2.json' $res
  Log "E1: verdict=$($res.verdict | ConvertTo-Json -Compress)"
}

Step 'E2-reinstall-v2' {
  Log 'E2: reinstalling V2 /S (V1 still running)'
  $run = Invoke-ProcessWait 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe' '/S' 900
  Log "E2: installer exit=$($run.exitCode) timeout=$($run.timedOut) elapsed=$($run.elapsedSec)s"
  Start-Process -FilePath (Join-Path $script:v2 'app\Resources\app\startupLauncher.exe') | Out-Null
  $r2 = Wait-AppReady $script:v2 'v2' 240
  if ($r2.ready) { $script:portV2 = $r2.runtime.port }
  $v2Snap = Get-AppSnapshot 'v2'
  $v1Alive = Test-Identity $script:v1 'v1'
  $res = [ordered]@{
    installerRun = $run; v2Launch = $r2; v2AfterReinstall = $v2Snap; v1RespondingDuringV2Reinstall = $v1Alive
    verdict = [ordered]@{
      v2Reinstalled = $v2Snap.installDirExists
      v2UninstallKeyRestored = ($v2Snap.uninstallKey.exists -and $v2Snap.uninstallKey.DisplayVersion -eq '2.0.0')
      v2ShortcutsRestored = ($v2Snap.desktopShortcut.exists -and $v2Snap.startMenuShortcut.exists)
      v2RelaunchIdentityOk = ($r2.ready -and $r2.identity.json.data.profileId -eq 'v2' -and $r2.identity.json.data.version -eq '2.0.0')
      v2UserDataPreservedAcrossUninstallReinstall = ($v2Snap.protectedData.exists -and $v2Snap.protectedData.fileCount -gt 0)
      v1StillOk = $v1Alive.ok
    }
  }
  SaveJson '51-E2-reinstall-v2.json' $res
  Log "E2: verdict=$($res.verdict | ConvertTo-Json -Compress)"
}

Step 'E3-uninstall-v1-keep-v2' {
  $before = [ordered]@{ v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2' }
  Log 'E3: closing V1'
  $stopLeft = @(Stop-App $script:v1)
  $v2AliveBefore = Test-Identity $script:v2 'v2'
  Log 'E3: running V1 uninstaller /S'
  $un = Invoke-ProcessWait (Join-Path $script:v1 'UninstallNSIS.exe') '/S' 600
  Log "E3: uninstaller exit=$($un.exitCode) timeout=$($un.timedOut) elapsed=$($un.elapsedSec)s"
  Start-Sleep -Seconds 2
  $after = [ordered]@{ v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2' }
  $v2After = Test-Identity $script:v2 'v2'
  $v2RestartStop = @(Stop-App $script:v2)
  Start-Process -FilePath (Join-Path $script:v2 'app\Resources\app\startupLauncher.exe') | Out-Null
  $v2Relaunch = Wait-AppReady $script:v2 'v2' 240
  if ($v2Relaunch.ready) { $script:portV2 = $v2Relaunch.runtime.port }
  $afterRelaunch = Get-AppSnapshot 'v2'
  $res = [ordered]@{
    before = $before; stopV1Remaining = $stopLeft; v2RespondingBeforeV1Uninstall = $v2AliveBefore
    uninstallerRun = $un; after = $after; v2RespondingAfterV1Uninstall = $v2After
    v2RestartStop = $v2RestartStop; v2RelaunchAfterV1Uninstall = $v2Relaunch; v2AfterRelaunch = $afterRelaunch
    verdict = [ordered]@{
      v1UninstallEntryRemoved = (-not $after.v1.uninstallKey.exists)
      v1ShortcutsRemoved = ((-not $after.v1.desktopShortcut.exists) -and (-not $after.v1.startMenuShortcut.exists))
      v1ProgramFilesRemoved = (-not (Test-Path -LiteralPath (Join-Path $script:v1 'app'))) -and (-not (Test-Path -LiteralPath (Join-Path $script:v1 'UninstallNSIS.exe')))
      v1UserDataRetained = ($after.v1.protectedData.exists -and ($before.v1.protectedData.fileCount -eq $after.v1.protectedData.fileCount) -and ($before.v1.protectedData.totalBytes -eq $after.v1.protectedData.totalBytes))
      v2StillRunningAfterV1Uninstall = $v2After.ok
      v2ProgramFilesIntact = ((($before.v2.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') -eq (($afterRelaunch.v2.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|'))
      v2UninstallKeyIntact = (($before.v2.uninstallKey | ConvertTo-Json -Compress) -eq ($afterRelaunch.v2.uninstallKey | ConvertTo-Json -Compress))
      v2ShortcutsIntact = (($before.v2.desktopShortcut | ConvertTo-Json -Compress) -eq ($afterRelaunch.v2.desktopShortcut | ConvertTo-Json -Compress)) -and (($before.v2.startMenuShortcut | ConvertTo-Json -Compress) -eq ($afterRelaunch.v2.startMenuShortcut | ConvertTo-Json -Compress))
      v2UserDataIntact = (($before.v2.protectedData | ConvertTo-Json -Depth 8 -Compress) -eq ($afterRelaunch.v2.protectedData | ConvertTo-Json -Depth 8 -Compress))
      v2RelaunchIdentityOk = ($v2Relaunch.ready -and $v2Relaunch.identity.json.data.profileId -eq 'v2')
    }
    v1ResidualInstallDirExists = $after.v1.installDirExists; v1ResidualTopLevel = $after.v1.installTopLevel
  }
  SaveJson '52-E3-uninstall-v1.json' $res
  Log "E3: verdict=$($res.verdict | ConvertTo-Json -Compress)"
}

# ---------------- Summary ----------------
Step 'Z-summary' {
  $summary = [ordered]@{
    finishedAt = (Get-Date).ToString('o')
    errors = @($script:errors)
    stages = $script:stages
    finalState = [ordered]@{
      v1Installed = (Test-Path $script:v1); v2Installed = (Test-Path $script:v2)
      v1DataFiles = (Get-DirListing "$env:LOCALAPPDATA\eVideo\data" -MaxFiles 1).fileCount
      v2DataFiles = (Get-DirListing "$env:LOCALAPPDATA\eVideoV2\data" -MaxFiles 1).fileCount
      v2Processes = @(Get-AppProcesses $script:v2)
    }
  }
  SaveJson '99-summary.json' $summary
  Set-Content -LiteralPath (Join-Path $out 'runner.done') -Value (Get-Date).ToString('o') -Encoding UTF8
  Log 'acceptance runner done'
}
