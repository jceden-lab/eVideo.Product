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
$v2Prot = Join-Path $local 'eVideoV2\data'
$v2Ns = Join-Path $local 'local.evideo.desktop.v2\data'
$protListing = Get-DirListing $v2Prot -Hash
$nsListing = Get-DirListing $v2Ns -Hash
$idProfile = $null; $idVersion = $null
if ($r2.ready -and $r2.identity.json -and $r2.identity.json.data) { $idProfile = $r2.identity.json.data.profileId; $idVersion = $r2.identity.json.data.version }
$verdict = [ordered]@{
  v2InstallerExitZero = ($run.exitCode -eq 0 -and -not $run.timedOut)
  v2ReinstalledFilesPresent = ($v2Snap.installDirExists -and $v2Snap.installFilesSummary.fileCount -gt 1500)
  v2UninstallKeyRestored = ($v2Snap.uninstallKey.exists -and $v2Snap.uninstallKey.DisplayVersion -eq '2.0.0' -and $v2Snap.uninstallKey.DisplayName -eq 'eVideo V2')
  v2ShortcutsRestored = ($v2Snap.desktopShortcut.exists -and $v2Snap.startMenuShortcut.exists)
  v2RelaunchIdentityOk = ($r2.ready -and $idProfile -eq 'v2' -and $idVersion -eq '2.0.0')
  v2UserDataPreservedAcrossUninstallReinstall = ($protListing.exists -and $protListing.fileCount -ge 4 -and (Test-Path -LiteralPath (Join-Path $v2Prot 'user-profile.json')) -and (Test-Path -LiteralPath (Join-Path $v2Prot 'localModelCatalog\modelCatalog.sqlite')))
  v2NamespaceDataPresent = ($nsListing.exists -and $nsListing.fileCount -ge 60)
  v1StillOkAfterV2Reinstall = ($v1RunningBefore.ok -and $v1Alive.ok)
}
$res = [ordered]@{ v1RunningBefore = $v1RunningBefore; installerRun = $run; v2Launch = $r2; v2AfterReinstall = $v2Snap; v1AfterV2Reinstall = $v1Alive; v2ProtectedData = $protListing; v2NamespaceData = $nsListing; verdict = $verdict }
SaveJson '51-E2-reinstall-v2.json' $res
foreach ($k in $verdict.GetEnumerator()) { Say ("E2 verdict " + $k.Key + " = " + $k.Value) }
Say ("E2: v2 files=" + $v2Snap.installFilesSummary.fileCount + " key=" + $v2Snap.uninstallKey.DisplayName + "/" + $v2Snap.uninstallKey.DisplayVersion + " identity=" + $idProfile + "/" + $idVersion + " port=" + $r2.runtime.port + " v2ProtectedFiles=" + $protListing.fileCount + " v2NsFiles=" + $nsListing.fileCount)
Say 'JOB10 DONE'
