Say 'JOB04 C fixed data isolation: begin'
$local = $env:LOCALAPPDATA
$v1Inst = Get-V1InstallDir
$v2Inst = Get-V2InstallDir
$s1 = Get-AppSnapshot 'v1'
$s2 = Get-AppSnapshot 'v2'
$p1 = @(Get-AppProcesses $v1Inst)
$p2 = @(Get-AppProcesses $v2Inst)
$v1Protected = Join-Path $local 'eVideo\data'
$v2Protected = Join-Path $local 'eVideoV2\data'
$v1ServerData = Join-Path $v1Inst 'data'
$v2ServerData = Join-Path $v2Inst 'data'
$v1OldNamespaceData = Join-Path $local 'local.evideo.desktop\data'
$v2OldNamespaceData = Join-Path $local 'local.evideo.desktop.v2\data'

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

$v1Catalog = FileEvidence (Join-Path $v1Protected 'localModelCatalog\modelCatalog.sqlite')
$v2Catalog = FileEvidence (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite')
$v1Profile = FileEvidence (Join-Path $v1Protected 'user-profile.json')
$v2Profile = FileEvidence (Join-Path $v2Protected 'user-profile.json')
$v1Settings = FileEvidence (Join-Path $v1ServerData 'settings.json')
$v2Settings = FileEvidence (Join-Path $v2ServerData 'settings.json')
$v1CatalogInServer = FileEvidence (Join-Path $v1ServerData 'localModelCatalog\modelCatalog.sqlite')
$v2CatalogInServer = FileEvidence (Join-Path $v2ServerData 'localModelCatalog\modelCatalog.sqlite')
$v1ProfileInServer = FileEvidence (Join-Path $v1ServerData 'user-profile.json')
$v2ProfileInServer = FileEvidence (Join-Path $v2ServerData 'user-profile.json')
$v1ServerListing = Get-DirListing $v1ServerData -MaxFiles 120
$v2ServerListing = Get-DirListing $v2ServerData -MaxFiles 120
$v1ServerTop = @($v1ServerListing.files | ForEach-Object { ($_.rel -split '\\')[0] } | Sort-Object -Unique)
$v2ServerTop = @($v2ServerListing.files | ForEach-Object { ($_.rel -split '\\')[0] } | Sort-Object -Unique)

$checks = [ordered]@{
  v1CatalogInV1ProtectedRoot = $v1Catalog.exists
  v2CatalogInV2ProtectedRoot = $v2Catalog.exists
  v1ProfileInV1ProtectedRoot = $v1Profile.exists
  v2ProfileInV2ProtectedRoot = $v2Profile.exists
  v1SettingsInInstallData = $v1Settings.exists
  v2SettingsInInstallData = $v2Settings.exists
  v1CatalogNotInServerData = (-not $v1CatalogInServer.exists)
  v2CatalogNotInServerData = (-not $v2CatalogInServer.exists)
  v1ProfileNotInServerData = (-not $v1ProfileInServer.exists)
  v2ProfileNotInServerData = (-not $v2ProfileInServer.exists)
  v1OldNamespaceDataAbsent = (-not (Test-Path -LiteralPath $v1OldNamespaceData))
  v2OldNamespaceDataAbsent = (-not (Test-Path -LiteralPath $v2OldNamespaceData))
  distinctProtectedRoots = ($v1Protected -ne $v2Protected)
  distinctServerDataDirs = ($v1ServerData -ne $v2ServerData)
  v1ServerHasSettingsAndPlugins = ((@('settings.json','ext','nodes','skills','tools') | Where-Object { $v1ServerTop -contains $_ }).Count -eq 5)
  v2ServerHasSettingsAndPlugins = ((@('settings.json','ext','nodes','skills','tools') | Where-Object { $v2ServerTop -contains $_ }).Count -eq 5)
  v1RuntimeCacheMatchesProfile = ($s1.runtimeCachePath -ieq (Join-Path $local 'local.evideo.desktop\runtime'))
  v2RuntimeCacheMatchesProfile = ($s2.runtimeCachePath -ieq (Join-Path $local 'local.evideo.desktop.v2\runtime'))
  v1RuntimeCacheHasBunAndFfmpeg = (@($s1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($s1.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
  v2RuntimeCacheHasBunAndFfmpeg = (@($s2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^bun' }).Count -gt 0 -and @($s2.runtimeCacheSummary.dirs | Where-Object { $_ -match '^ffmpeg' }).Count -gt 0)
}

$c = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  v1ProtectedRoot = $v1Protected
  v2ProtectedRoot = $v2Protected
  v1InstallDataDir = $v1ServerData
  v2InstallDataDir = $v2ServerData
  v1OldNamespaceDataDir = $v1OldNamespaceData
  v2OldNamespaceDataDir = $v2OldNamespaceData
  v1ModelCatalog = $v1Catalog
  v2ModelCatalog = $v2Catalog
  v1UserProfile = $v1Profile
  v2UserProfile = $v2Profile
  v1InstallSettings = $v1Settings
  v2InstallSettings = $v2Settings
  v1CatalogInServerData = $v1CatalogInServer
  v2CatalogInServerData = $v2CatalogInServer
  v1ProfileInServerData = $v1ProfileInServer
  v2ProfileInServerData = $v2ProfileInServer
  v1ServerDataListing = $v1ServerListing
  v2ServerDataListing = $v2ServerListing
  checks = $checks
  snapshots = [ordered]@{ v1 = $s1; v2 = $s2 }
  processesV1 = $p1
  processesV2 = $p2
}
SaveJson '31-C-data-isolation.json' $c
foreach ($k in $checks.GetEnumerator()) { Say ("C check " + $k.Key + " = " + $k.Value) }
Say ("V1 settings=" + $v1Settings.path + " [" + $v1Settings.bytes + "] profile=" + $v1Profile.path + " [" + $v1Profile.bytes + "] catalog=" + $v1Catalog.path + " [" + $v1Catalog.bytes + "]")
Say ("V2 settings=" + $v2Settings.path + " [" + $v2Settings.bytes + "] profile=" + $v2Profile.path + " [" + $v2Profile.bytes + "] catalog=" + $v2Catalog.path + " [" + $v2Catalog.bytes + "]")
Say ("V1 cache=" + $s1.runtimeCachePath + " dirs=" + ($s1.runtimeCacheSummary.dirs -join ';'))
Say ("V2 cache=" + $s2.runtimeCachePath + " dirs=" + ($s2.runtimeCacheSummary.dirs -join ';'))
Say 'JOB04 DONE'
