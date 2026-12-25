$global:EVOut = 'C:\EVOutput'
$global:EVProgressLog = 'C:\EVOutput\progress.log'

function Trace([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $global:EVProgressLog -Value $line -Encoding UTF8
}
function Say([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $global:EVProgressLog -Value $line -Encoding UTF8
  Write-Output $line
}
function Esc-Json([string]$s) {
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  foreach ($ch in $s.ToCharArray()) {
    $code = [int]$ch
    if ($code -eq 34) { [void]$sb.Append('\"') }
    elseif ($code -eq 92) { [void]$sb.Append('\\') }
    elseif ($code -eq 8) { [void]$sb.Append('\b') }
    elseif ($code -eq 12) { [void]$sb.Append('\f') }
    elseif ($code -eq 10) { [void]$sb.Append('\n') }
    elseif ($code -eq 13) { [void]$sb.Append('\r') }
    elseif ($code -eq 9) { [void]$sb.Append('\t') }
    elseif ($code -lt 32 -or $code -gt 126) { [void]$sb.Append(('\u{0:x4}' -f $code)) }
    else { [void]$sb.Append($ch) }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}
function To-EvJson($v) {
  if ($null -eq $v) { return 'null' }
  if ($v -is [string]) { return (Esc-Json $v) }
  if ($v -is [char]) { return (Esc-Json ([string]$v)) }
  if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
  if ($v -is [int] -or $v -is [long] -or $v -is [int16] -or $v -is [byte] -or $v -is [sbyte] -or $v -is [uint16] -or $v -is [uint32] -or $v -is [uint64]) { return ([Convert]::ToString($v, [Globalization.CultureInfo]::InvariantCulture)) }
  if ($v -is [double] -or $v -is [single] -or $v -is [decimal]) { return ([Convert]::ToString($v, [Globalization.CultureInfo]::InvariantCulture)) }
  if ($v -is [System.Collections.IDictionary]) {
    $parts = @()
    foreach ($k in $v.Keys) { $parts += ((Esc-Json ([string]$k)) + ':' + (To-EvJson $v[$k])) }
    return ('{' + ($parts -join ',') + '}')
  }
  if ($v -is [System.Collections.IEnumerable]) {
    $parts = @()
    foreach ($item in $v) { $parts += (To-EvJson $item) }
    return ('[' + ($parts -join ',') + ']')
  }
  if ($v -is [System.Management.Automation.PSCustomObject]) {
    $parts = @()
    foreach ($p in $v.PSObject.Properties) { $parts += ((Esc-Json ([string]$p.Name)) + ':' + (To-EvJson $p.Value)) }
    return ('{' + ($parts -join ',') + '}')
  }
  return (Esc-Json ([string]$v))
}
function SaveJson([string]$name, $obj) {
  $json = To-EvJson $obj
  [IO.File]::WriteAllText((Join-Path $global:EVOut $name), $json, (New-Object System.Text.UTF8Encoding($false)))
}
function Sha256([string]$p) {
  if (Test-Path -LiteralPath $p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  return $null
}
function Invoke-ProcessWait([string]$FilePath, [string]$ArgumentList, [int]$TimeoutSec) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList -PassThru -ErrorAction Stop
  $exited = $p.WaitForExit($TimeoutSec * 1000)
  if (-not $exited) { try { & taskkill.exe /PID $p.Id /T /F | Out-Null } catch {} }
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
    if ($Hash -and $f.Length -le 1048576) {
      try { $h = Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256; if ($h) { $item.sha256 = $h.Hash.ToLower() } else { $item.hashNote = 'hash-unavailable' } }
      catch { $item.hashNote = ('hash-error: ' + $_.Exception.Message) }
    }
    $files += $item
  }
  $r.files = $files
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
function Get-ShortcutInfo([string]$p) {
  $r = [ordered]@{ path = $p; exists = $false }
  if (-not (Test-Path -LiteralPath $p)) { return $r }
  $r.exists = $true
  $i = Get-Item -LiteralPath $p
  $r.bytes = $i.Length
  $r.createdUtc = $i.CreationTimeUtc.ToString('o')
  $r.mtimeUtc = $i.LastWriteTimeUtc.ToString('o')
  $r.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower()
  try {
    $bytes = [IO.File]::ReadAllBytes($p)
    $uni = [Text.Encoding]::Unicode.GetString($bytes)
    $asc = [Text.Encoding]::ASCII.GetString($bytes)
    $r.containsStartupLauncher = (($uni -match 'startupLauncher\.exe') -or ($asc -match 'startupLauncher\.exe'))
    $r.containsInstallIdentifier = (($uni -match 'local\.evideo\.desktop') -or ($asc -match 'local\.evideo\.desktop'))
  } catch { $r.parseNote = $_.Exception.Message }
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
  Trace "snap[$profile]: begin"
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
  Trace "snap[$profile]: keyFiles hashed"
  $manText = $null
  $manPath = Join-Path $inst $pi.manifest
  if (Test-Path -LiteralPath $manPath) { $manText = Get-Content -LiteralPath $manPath -Raw }
  $top = @(); if (Test-Path -LiteralPath $inst) { $top = @(Get-ChildItem -LiteralPath $inst -Force | Select-Object -ExpandProperty Name) }
  $dataDirPath = Join-Path $inst 'data'
  $dataTop = @(); if (Test-Path -LiteralPath $dataDirPath) { $dataTop = @(Get-ChildItem -LiteralPath $dataDirPath -Force | Select-Object Name, PSIsContainer, Length) }
  Trace "snap[$profile]: top-level listed"
  $installSummary = Get-DirSummary $inst
  Trace "snap[$profile]: install summary files=$($installSummary.fileCount) dirs=$($installSummary.dirCount)"
  $installDataSummary = Get-DirSummary $dataDirPath
  Trace "snap[$profile]: installData summary files=$($installDataSummary.fileCount)"
  $protectedData = Get-DirListing $dataRoot -Hash
  Trace "snap[$profile]: protectedData files=$($protectedData.fileCount)"
  $cacheSummary = [ordered]@{ path = $cache; exists = (Test-Path -LiteralPath $cache); fileCount = 0; totalBytes = 0; dirs = @(); files = @() }
  if ($cacheSummary.exists) {
    $c = @(Get-ChildItem -LiteralPath $cache -Recurse -File -Force -ErrorAction SilentlyContinue)
    $cacheSummary.fileCount = $c.Count
    $cs = 0; foreach ($f in $c) { $cs += $f.Length }
    $cacheSummary.totalBytes = $cs
    $cacheSummary.dirs = @($c | ForEach-Object { $_.DirectoryName.Substring($cache.Length + 1) } | Sort-Object -Unique)
    $cacheSummary.files = @($c | Sort-Object FullName | Select-Object -First 60 | ForEach-Object { $_.FullName.Substring($cache.Length + 1) })
  }
  Trace "snap[$profile]: cache files=$($cacheSummary.fileCount)"
  $un = Get-UninstallInfo $key
  Trace "snap[$profile]: uninstallKey read exists=$($un.exists)"
  $ds = Get-ShortcutInfo (Join-Path $desktop $pi.shortcut)
  Trace "snap[$profile]: desktopShortcut read exists=$($ds.exists)"
  $ss = Get-ShortcutInfo (Join-Path $programs $pi.shortcut)
  Trace "snap[$profile]: startMenuShortcut read exists=$($ss.exists)"
  $snap = [ordered]@{
    profile = $profile; expectedVersion = $pi.expected
    installDir = $inst; installDirExists = (Test-Path -LiteralPath $inst); installTopLevel = $top
    manifestPath = $manPath; manifestText = $manText
    keyFiles = $keyFiles
    installFilesSummary = $installSummary
    installDataPath = $dataDirPath; installDataExists = (Test-Path -LiteralPath $dataDirPath); installDataTopLevel = $dataTop
    installDataSummary = $installDataSummary
    protectedDataRoot = $dataRoot; protectedData = $protectedData
    runtimeCachePath = $cache; runtimeCacheExists = $cacheSummary.exists; runtimeCacheSummary = $cacheSummary
    uninstallKey = $un
    desktopShortcut = $ds
    startMenuShortcut = $ss
  }
  Trace "snap[$profile]: assembled"
  return $snap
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
  if ($Body) {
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
function Build-SaveBody([string]$dir, [int]$baseRevision, [string]$title) {
  return '{"directory":"' + $dir.Replace('\', '\\') + '","baseRevision":' + $baseRevision + ',"project":{"story":{"title":"' + $title + '","synopsis":"","script":""},"characters":[],"scenes":[],"shots":[],"assets":[]}}'
}
function Get-V1InstallDir { return (Join-Path $env:LOCALAPPDATA 'local.evideo.desktop\stable') }
function Get-V2InstallDir { return (Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2\stable') }

