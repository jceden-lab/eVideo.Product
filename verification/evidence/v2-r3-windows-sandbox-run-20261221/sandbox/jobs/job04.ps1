Say 'JOB04 C data isolation: begin'
$v1Inst = Get-V1InstallDir
$v2Inst = Get-V2InstallDir
$s1 = Get-AppSnapshot 'v1'
$s2 = Get-AppSnapshot 'v2'
$p1 = @(Get-AppProcesses $v1Inst)
$p2 = @(Get-AppProcesses $v2Inst)
$root1 = Join-Path $env:LOCALAPPDATA 'eVideo\data'
$root2 = Join-Path $env:LOCALAPPDATA 'eVideoV2\data'

function FileEvidence([string]$p) {
  $e = [ordered]@{ path = $p; exists = (Test-Path -LiteralPath $p); bytes = $null; sha256 = $null; createdUtc = $null; mtimeUtc = $null }
  if ($e.exists) {
    $i = Get-Item -LiteralPath $p
    $e.bytes = $i.Length
    $e.createdUtc = $i.CreationTimeUtc.ToString('o')
    $e.mtimeUtc = $i.LastWriteTimeUtc.ToString('o')
    if ($i.Length -le 4194304) { $e.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  }
  return $e
}

$v1cat = FileEvidence (Join-Path $root1 'localModelCatalog\modelCatalog.sqlite')
$v2cat = FileEvidence (Join-Path $root2 'localModelCatalog\modelCatalog.sqlite')
$v1prof = FileEvidence (Join-Path $root1 'user-profile.json')
$v2prof = FileEvidence (Join-Path $root2 'user-profile.json')
$v1settings = FileEvidence (Join-Path $v1Inst 'data\settings.json')
$v2settings = FileEvidence (Join-Path $v2Inst 'data\settings.json')
$v1InstallCatalogDir = FileEvidence (Join-Path $v1Inst 'data\localModelCatalog\modelCatalog.sqlite')
$v2InstallCatalogDir = FileEvidence (Join-Path $v2Inst 'data\localModelCatalog\modelCatalog.sqlite')
$v1InstallProfile = FileEvidence (Join-Path $v1Inst 'data\user-profile.json')
$v2InstallProfile = FileEvidence (Join-Path $v2Inst 'data\user-profile.json')

$checks = [ordered]@{
  v1CatalogInV1ProtectedRoot = $v1cat.exists
  v2CatalogInV2ProtectedRoot = $v2cat.exists
  distinctCatalogHashes = ($v1cat.exists -and $v2cat.exists -and $v1cat.sha256 -ne $v2cat.sha256)
  v1ProfileInV1ProtectedRoot = $v1prof.exists
  v2ProfileInV2ProtectedRoot = $v2prof.exists
  v1CatalogNotInInstallDir = (-not $v1InstallCatalogDir.exists)
  v2CatalogNotInInstallDir = (-not $v2InstallCatalogDir.exists)
  v1ProfileNotInInstallDir = (-not $v1InstallProfile.exists)
  v2ProfileNotInInstallDir = (-not $v2InstallProfile.exists)
  v1SettingsInInstallData = $v1settings.exists
  v2SettingsInInstallData = $v2settings.exists
  v1RuntimeCacheHasBunAndFfmpeg = (@($s1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($s1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
  v2RuntimeCacheHasBunAndFfmpeg = (@($s2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($s2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
}
$c = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  v1ProtectedRoot = $root1
  v2ProtectedRoot = $root2
  v1InstallDataDir = (Join-Path $v1Inst 'data')
  v2InstallDataDir = (Join-Path $v2Inst 'data')
  v1RuntimeCacheRoot = $s1.runtimeCachePath
  v2RuntimeCacheRoot = $s2.runtimeCachePath
  v1ModelCatalog = $v1cat
  v2ModelCatalog = $v2cat
  v1UserProfile = $v1prof
  v2UserProfile = $v2prof
  v1InstallSettings = $v1settings
  v2InstallSettings = $v2settings
  v1CatalogInInstallDir = $v1InstallCatalogDir
  v2CatalogInInstallDir = $v2InstallCatalogDir
  v1ProfileInInstallDir = $v1InstallProfile
  v2ProfileInInstallDir = $v2InstallProfile
  checks = $checks
  snapshots = [ordered]@{ v1 = $s1; v2 = $s2 }
  processesV1 = $p1
  processesV2 = $p2
}
SaveJson '30-C-data-isolation.json' $c
Say "JOB04 C saved: v1Catalog=$($v1cat.exists) [$($v1cat.bytes)B created=$($v1cat.createdUtc)] v2Catalog=$($v2cat.exists) [$($v2cat.bytes)B created=$($v2cat.createdUtc)] distinctHashes=$($checks.distinctCatalogHashes)"
Say "JOB04 C profile: v1=$($v1prof.exists) [$($v1prof.bytes)B] v2=$($v2prof.exists) [$($v2prof.bytes)B]; settings v1=$($v1settings.exists) v2=$($v2settings.exists); catalogInInstallDir v1=$($v1InstallCatalogDir.exists) v2=$($v2InstallCatalogDir.exists)"
Say "JOB04 C counts: v1DataFiles=$($s1.protectedData.fileCount) v2DataFiles=$($s2.protectedData.fileCount) v1InstallDataFiles=$($s1.installDataSummary.fileCount) v2InstallDataFiles=$($s2.installDataSummary.fileCount)"
Say ("JOB04 DONE checks=" + (($checks.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ';'))
