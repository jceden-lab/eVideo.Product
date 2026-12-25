Say 'JOB05b inspect dirs/logs: begin'
$local = $env:LOCALAPPDATA
$dirs = @("$local\local.evideo.desktop", "$local\local.evideo.desktop.v2", "$local\eVideo", "$local\eVideoV2")
$dirInfo = @()
foreach ($d in $dirs) {
  $e = [ordered]@{ path = $d; exists = (Test-Path -LiteralPath $d); topLevel = @(); dataListing = $null }
  if ($e.exists) {
    $e.topLevel = @(Get-ChildItem -LiteralPath $d -Force | ForEach-Object { [ordered]@{ name = $_.Name; container = $_.PSIsContainer; bytes = $(if ($_.PSIsContainer) { $null } else { $_.Length }); createdUtc = $_.CreationTimeUtc.ToString('o') } })
    if (Test-Path -LiteralPath (Join-Path $d 'data')) { $e.dataListing = Get-DirListing (Join-Path $d 'data') -Hash }
  }
  $dirInfo += $e
}
$stableData = @()
foreach ($inst in @("$local\local.evideo.desktop\stable", "$local\local.evideo.desktop.v2\stable")) {
  $sd = Join-Path $inst 'data'
  $stableData += [ordered]@{
    path = $sd; exists = (Test-Path -LiteralPath $sd)
    topLevel = @(Get-ChildItem -LiteralPath $sd -Force -ErrorAction SilentlyContinue | ForEach-Object { [ordered]@{ name = $_.Name; container = $_.PSIsContainer; bytes = $(if ($_.PSIsContainer) { $null } else { $_.Length }); mtimeUtc = $_.LastWriteTimeUtc.ToString('o') } })
    summary = Get-DirSummary $sd
  }
}
$logs = @()
foreach ($inst in @("$local\local.evideo.desktop\stable", "$local\local.evideo.desktop.v2\stable")) {
  foreach ($sub in @('app\bin', 'app\Resources')) {
    $bd = Join-Path $inst $sub
    $logs += [ordered]@{ dir = $bd; exists = (Test-Path -LiteralPath $bd); entries = @(Get-ChildItem -LiteralPath $bd -Force -ErrorAction SilentlyContinue | Select-Object -First 25 | ForEach-Object { [ordered]@{ name = $_.Name; container = $_.PSIsContainer; bytes = $_.Length } }) }
  }
  foreach ($candidate in @((Join-Path $inst 'app\bin\app.log'), (Join-Path $inst 'app\Resources\app.log'))) {
    if (Test-Path -LiteralPath $candidate) {
      $it = Get-Item -LiteralPath $candidate
      $tail = @()
      try { $tail = @(Get-Content -LiteralPath $candidate -Tail 25 -ErrorAction SilentlyContinue) } catch {}
      $logs += [ordered]@{ logPath = $candidate; exists = $true; bytes = $it.Length; tail = $tail }
    }
  }
}
SaveJson '05b-dir-inspection.json' ([ordered]@{ capturedAt = (Get-Date).ToString('o'); dirs = $dirInfo; stableData = $stableData; logsAndBins = $logs })
foreach ($e in $dirInfo) {
  if ($e.exists) {
    Say ("dir " + $e.path + " top=[" + (($e.topLevel | ForEach-Object { $_.name }) -join ', ') + "]")
    if ($e.dataListing) { Say ("  data files=" + $e.dataListing.fileCount + " -> " + (($e.dataListing.files | ForEach-Object { $_.rel + ':' + $_.bytes }) -join ', ')) }
  } else { Say ("dir " + $e.path + " DOES NOT EXIST") }
}
foreach ($s in $stableData) { Say ("installData " + $s.path + " exists=" + $s.exists + " files=" + $s.summary.fileCount + " top=[" + (($s.topLevel | ForEach-Object { $_.name }) -join ', ') + "]") }
foreach ($l in $logs) {
  if ($l.logPath) { Say ("LOG " + $l.logPath + " bytes=" + $l.bytes); foreach ($t in $l.tail) { Say ("    " + $t) } }
  elseif ($l.dir) { Say ("LIST " + $l.dir + " exists=" + $l.exists + " entries=[" + (($l.entries | ForEach-Object { $_.name }) -join ', ') + "]") }
}
Say 'JOB05b DONE'
