Say 'JOB10 E2 reinstall V2: begin'
$local = $env:LOCALAPPDATA
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$v1RunningBefore = Test-Identity $v1 'v1'
Say "E2: V1 running before V2 reinstall = $($v1RunningBefore.ok)"
$run = Invoke-ProcessWait 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe' '/S' 900
Say "E2: V2 installer exit=$($run.exitCode) timedOut=$($run.timedOut) elapsed=$($run.elapsedSec)s"
Say 'E2: launching reinstalled V2'
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$r2 = Wait-AppReady $v2 'v2' 240
Say "E2: V2 ready=$($r2.ready) elapsed=$($r2.elapsedSec) port=$($r2.runtime.port) pid=$($r2.runtime.pid)"
Start-Sleep -Seconds 3
$v2Snap = Get-AppSnapshot 'v2'
$v1Alive = Test-Identity $v1 'v1'
$v2Protected = Join-Path $local 'eVideoV2\data'
$v2ServerData = Join-Path $v2 'data'
$v1Protected = Join-Path $local 'eVideo\data'
$v1ServerData = Join-Path $v1 'data'
$protListing = Get-DirListing $v2Protected -Hash
$serverListing = Get-DirListing $v2ServerData -Hash -MaxFiles 120
$portV2 = [int]$r2.runtime.port
$h2 = @{ Origin = "http://127.0.0.1:$portV2"; 'x-toonflow-workspace' = '1' }
$settingsAfter = Invoke-Api 'GET' "http://127.0.0.1:$portV2/api/settings/get" $null $h2
$markerAfter = $null
if ($settingsAfter.json -and $settingsAfter.json.data) { $markerAfter = [string]$settingsAfter.json.data.acceptanceMarker }
$idProfile = $null; $idVersion = $null
if ($r2.ready -and $r2.identity.json -and $r2.identity.json.data) { $idProfile = $r2.identity.json.data.profileId; $idVersion = $r2.identity.json.data.version }
$verdict = [ordered]@{
  v2InstallerExitZero = ($run.exitCode -eq 0 -and -not $run.timedOut)
  v2ReinstalledFilesPresent = ($v2Snap.installDirExists -and $v2Snap.installFilesSummary.fileCount -gt 1500)
  v2UninstallKeyRestored = ($v2Snap.uninstallKey.exists -and $v2Snap.uninstallKey.DisplayVersion -eq '2.0.0' -and $v2Snap.uninstallKey.DisplayName -eq 'eVideo V2')
  v2ShortcutsRestored = ($v2Snap.desktopShortcut.exists -and $v2Snap.startMenuShortcut.exists)
  v2RelaunchIdentityOk = ($r2.ready -and $idProfile -eq 'v2' -and $idVersion -eq '2.0.0')
  v2ProtectedUserDataPreservedAcrossUninstallReinstall = ($protListing.exists -and (Test-Path -LiteralPath (Join-Path $v2Protected 'user-profile.json')) -and (Test-Path -LiteralPath (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite')))
  v2ServerDataPresent = ($serverListing.exists -and (Test-Path -LiteralPath (Join-Path $v2ServerData 'settings.json')))
  v2SettingsMarkerPreserved = ($markerAfter -eq 'data-path-fix-v2')
  v1StillOkAfterV2Reinstall = ($v1RunningBefore.ok -and $v1Alive.ok)
  v1ProtectedDataPresent = (Test-Path -LiteralPath (Join-Path $v1Protected 'user-profile.json'))
  v1ServerDataPresent = (Test-Path -LiteralPath (Join-Path $v1ServerData 'settings.json'))
}
$res = [ordered]@{ v1RunningBefore = $v1RunningBefore; installerRun = $run; v2Launch = $r2; settingsAfter = $settingsAfter; v2AfterReinstall = $v2Snap; v1AfterV2Reinstall = $v1Alive; v2ProtectedData = $protListing; v2ServerData = $serverListing; verdict = $verdict }
SaveJson '51-E2-reinstall-v2.json' $res
foreach ($k in $verdict.GetEnumerator()) { Say ("E2 verdict " + $k.Key + " = " + $k.Value) }
Say ("E2: v2 files=" + $v2Snap.installFilesSummary.fileCount + " key=" + $v2Snap.uninstallKey.DisplayName + "/" + $v2Snap.uninstallKey.DisplayVersion + " identity=" + $idProfile + "/" + $idVersion + " port=" + $r2.runtime.port + " v2ProtectedFiles=" + $protListing.fileCount + " v2ServerFiles=" + $serverListing.fileCount)
Say 'JOB10 DONE'
