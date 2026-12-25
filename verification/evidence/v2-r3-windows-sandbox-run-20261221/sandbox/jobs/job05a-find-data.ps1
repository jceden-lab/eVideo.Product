Say 'JOB05a locate runtime data: begin'
$roaming = $env:APPDATA
$local = $env:LOCALAPPDATA
Say "APPDATA=$roaming LOCALAPPDATA=$local"
$roamingTop = @(Get-ChildItem -LiteralPath $roaming -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
$localTop = @(Get-ChildItem -LiteralPath $local -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
Say ("APPDATA top: " + ($roamingTop -join ', '))
Say ("LOCALAPPDATA top: " + ($localTop -join ', '))

$found = @()
foreach ($base in @($roaming, $local)) {
  $hits = @(Get-ChildItem -LiteralPath $base -Recurse -Depth 6 -File -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -in @('user-profile.json', 'modelCatalog.sqlite', 'settings.json', 'project.json', 'eVideo.ini', 'eVideoV2.ini') })
  foreach ($h in $hits) {
    $found += [ordered]@{ fullName = $h.FullName; bytes = $h.Length; createdUtc = $h.CreationTimeUtc.ToString('o'); mtimeUtc = $h.LastWriteTimeUtc.ToString('o') }
  }
}
Say "found count=$($found.Count)"
foreach ($f in $found) { Say ("  found: " + $f.fullName + " [" + $f.bytes + "B created=" + $f.createdUtc + "]") }

$dirs = @()
foreach ($base in @($roaming, $local)) {
  foreach ($name in @('eVideo', 'eVideoV2', 'local.evideo.desktop', 'local.evideo.desktop.v2')) {
    $p = Join-Path $base $name
    if (Test-Path -LiteralPath $p) {
      $sub = @(Get-ChildItem -LiteralPath $p -Directory -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
      $dirs += [ordered]@{ path = $p; subDirs = $sub }
    }
  }
}
SaveJson '05a-runtime-data-locations.json' ([ordered]@{ capturedAt = (Get-Date).ToString('o'); appData = $roaming; localAppData = $local; appDataTop = $roamingTop; localAppDataTop = $localTop; found = $found; candidateDirs = $dirs })
Say 'JOB05a DONE'
