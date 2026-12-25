Say 'JOB06 C data isolation (runtime-observed paths): begin'
$local = $env:LOCALAPPDATA
$v1Inst = Get-V1InstallDir
$v2Inst = Get-V2InstallDir
$s1 = Get-AppSnapshot 'v1'
$s2 = Get-AppSnapshot 'v2'

function FileEvidence([string]$p) {
  $e = [ordered]@{ path = $p; exists = (Test-Path -LiteralPath $p); bytes = $null; sha256 = $null; hashNote = $null; createdUtc = $null; mtimeUtc = $null }
  if ($e.exists) {
    $i = Get-Item -LiteralPath $p
    $e.bytes = $i.Length
    $e.createdUtc = $i.CreationTimeUtc.ToString('o')
    $e.mtimeUtc = $i.LastWriteTimeUtc.ToString('o')
    if ($i.Length -le 4194304) {
      try { $e.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() } catch { $e.hashNote = ('locked-or-unreadable: ' + $_.Exception.Message) }
    }
  }
  return $e
}

$v1ExpectedRoot = Join-Path $local 'eVideo\data'
$v2ProtectedRoot = Join-Path $local 'eVideoV2\data'
$v1NamespaceData = Join-Path $local 'local.evideo.desktop\data'
$v2NamespaceData = Join-Path $local 'local.evideo.desktop.v2\data'

$ev = [ordered]@{
  v1ExpectedProtectedRoot = [ordered]@{ path = $v1ExpectedRoot; exists = (Test-Path -LiteralPath $v1ExpectedRoot) }
  v2ProtectedRoot = [ordered]@{ path = $v2ProtectedRoot; exists = (Test-Path -LiteralPath $v2ProtectedRoot); listing = (Get-DirListing $v2ProtectedRoot -Hash) }
  v1NamespaceDataRoot = [ordered]@{ path = $v1NamespaceData; exists = (Test-Path -LiteralPath $v1NamespaceData); listing = (Get-DirListing $v1NamespaceData -Hash) }
  v2NamespaceDataRoot = [ordered]@{ path = $v2NamespaceData; exists = (Test-Path -LiteralPath $v2NamespaceData); listing = (Get-DirListing $v2NamespaceData -Hash) }
  v1InstallStableData = [ordered]@{ path = (Join-Path $v1Inst 'data'); summary = (Get-DirSummary (Join-Path $v1Inst 'data')); top = @(Get-ChildItem -LiteralPath (Join-Path $v1Inst 'data') -Force | Select-Object -ExpandProperty Name) }
  v2InstallStableData = [ordered]@{ path = (Join-Path $v2Inst 'data'); summary = (Get-DirSummary (Join-Path $v2Inst 'data')); top = @(Get-ChildItem -LiteralPath (Join-Path $v2Inst 'data') -Force | Select-Object -ExpandProperty Name) }
  v1 = [ordered]@{
    settings = FileEvidence (Join-Path $v1NamespaceData 'settings.json')
    userProfile = FileEvidence (Join-Path $v1NamespaceData 'user-profile.json')
    modelCatalog = FileEvidence (Join-Path $v1NamespaceData 'localModelCatalog\modelCatalog.sqlite')
    modelCatalogWal = FileEvidence (Join-Path $v1NamespaceData 'localModelCatalog\modelCatalog.sqlite-wal')
    modelCatalogShm = FileEvidence (Join-Path $v1NamespaceData 'localModelCatalog\modelCatalog.sqlite-shm')
    runtimeCacheRoot = $s1.runtimeCachePath
    runtimeCacheExists = $s1.runtimeCacheExists
    runtimeCacheDirs = $s1.runtimeCacheSummary.dirs
    runtimeCacheFiles = $s1.runtimeCacheSummary.files
    runtimeCacheBytes = $s1.runtimeCacheSummary.totalBytes
  }
  v2 = [ordered]@{
    settings = FileEvidence (Join-Path $v2NamespaceData 'settings.json')
    userProfile = FileEvidence (Join-Path $v2ProtectedRoot 'user-profile.json')
    modelCatalog = FileEvidence (Join-Path $v2ProtectedRoot 'localModelCatalog\modelCatalog.sqlite')
    modelCatalogWal = FileEvidence (Join-Path $v2ProtectedRoot 'localModelCatalog\modelCatalog.sqlite-wal')
    modelCatalogShm = FileEvidence (Join-Path $v2ProtectedRoot 'localModelCatalog\modelCatalog.sqlite-shm')
    runtimeCacheRoot = $s2.runtimeCachePath
    runtimeCacheExists = $s2.runtimeCacheExists
    runtimeCacheDirs = $s2.runtimeCacheSummary.dirs
    runtimeCacheFiles = $s2.runtimeCacheSummary.files
    runtimeCacheBytes = $s2.runtimeCacheSummary.totalBytes
    userProfileInNamespaceData = (Test-Path -LiteralPath (Join-Path $v2NamespaceData 'user-profile.json'))
    catalogInNamespaceData = (Test-Path -LiteralPath (Join-Path $v2NamespaceData 'localModelCatalog\modelCatalog.sqlite'))
  }
  processesV1 = @(Get-AppProcesses $v1Inst)
  processesV2 = @(Get-AppProcesses $v2Inst)
}
$ev.checks = [ordered]@{
  v1ExpectedProtectedRootCreated = $ev.v1ExpectedProtectedRoot.exists
  v1ProfileExists = $ev.v1.userProfile.exists
  v1CatalogExists = $ev.v1.modelCatalog.exists
  v1SettingsExists = $ev.v1.settings.exists
  v2ProfileInV2ProtectedRoot = $ev.v2.userProfile.exists
  v2CatalogInV2ProtectedRoot = $ev.v2.modelCatalog.exists
  v2SettingsInV2NamespaceData = $ev.v2.settings.exists
  distinctCatalogHashes = ($ev.v1.modelCatalog.sha256 -and $ev.v2.modelCatalog.sha256 -and $ev.v1.modelCatalog.sha256 -ne $ev.v2.modelCatalog.sha256)
  distinctProfileHashes = ($ev.v1.userProfile.sha256 -and $ev.v2.userProfile.sha256 -and $ev.v1.userProfile.sha256 -ne $ev.v2.userProfile.sha256)
  v1CatalogNotInV2Root = (-not (Test-Path -LiteralPath (Join-Path $v2ProtectedRoot 'localModelCatalog\v1.sqlite')))
  v2NamespaceHasNoProfileOrCatalog = ((-not $ev.v2.userProfileInNamespaceData) -and (-not $ev.v2.catalogInNamespaceData))
  v1CacheHasBunAndFfmpeg = (@($ev.v1.runtimeCacheDirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($ev.v1.runtimeCacheDirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
  v2CacheHasBunAndFfmpeg = (@($ev.v2.runtimeCacheDirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($ev.v2.runtimeCacheDirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
  stableDataHoldsOnlyInstallerPrerequisitesV1 = (($ev.v1InstallStableData.top -join ',') -eq 'ffmpeg')
  stableDataHoldsOnlyInstallerPrerequisitesV2 = (($ev.v2InstallStableData.top -join ',') -eq 'ffmpeg')
}
$ev.snapshots = [ordered]@{ v1 = $s1; v2 = $s2 }
SaveJson '31-C-data-isolation.json' $ev
foreach ($k in $ev.checks.GetEnumerator()) { Say ("C check " + $k.Key + " = " + $k.Value) }
Say ("V1 settings=" + $ev.v1.settings.path + " [" + $ev.v1.settings.bytes + "] profile=" + $ev.v1.userProfile.path + " [" + $ev.v1.userProfile.bytes + "] catalog=" + $ev.v1.modelCatalog.path + " [" + $ev.v1.modelCatalog.bytes + "]")
Say ("V2 settings=" + $ev.v2.settings.path + " [" + $ev.v2.settings.bytes + "] profile=" + $ev.v2.userProfile.path + " [" + $ev.v2.userProfile.bytes + "] catalog=" + $ev.v2.modelCatalog.path + " [" + $ev.v2.modelCatalog.bytes + "]")
Say ("V1 cache=" + $ev.v1.runtimeCacheRoot + " dirs=" + ($ev.v1.runtimeCacheDirs -join ';') + " bytes=" + $ev.v1.runtimeCacheBytes)
Say ("V2 cache=" + $ev.v2.runtimeCacheRoot + " dirs=" + ($ev.v2.runtimeCacheDirs -join ';') + " bytes=" + $ev.v2.runtimeCacheBytes)
Say 'JOB06 DONE'
