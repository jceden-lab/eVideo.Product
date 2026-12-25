Say 'JOB11 E3 uninstall V1 keep V2: begin'
$local = $env:LOCALAPPDATA
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$v1ActualData = Join-Path $local 'local.evideo.desktop\data'
$v2Protected = Join-Path $local 'eVideoV2\data'
$v2NsData = Join-Path $local 'local.evideo.desktop.v2\data'
$before = [ordered]@{
  v1 = Get-AppSnapshot 'v1'
  v2 = Get-AppSnapshot 'v2'
  v1ActualData = Get-DirListing $v1ActualData -Hash
  v2ProtectedData = Get-DirListing $v2Protected -Hash
  v2NamespaceData = Get-DirListing $v2NsData -Hash
}
function KeyHashLine($snap) { return (($snap.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') }
function NameSig($lst) { return (($lst.files | ForEach-Object { $_.rel }) -join '|') }
function DataSig($lst) { return (($lst.files | ForEach-Object { "$($_.rel)=$($_.bytes)" }) -join '|') }
Say ("E3 before: v1 files=$($before.v1.installFilesSummary.fileCount) v2 files=$($before.v2.installFilesSummary.fileCount) v1ActualDataFiles=$($before.v1ActualData.fileCount) v2ProtectedFiles=$($before.v2ProtectedData.fileCount) v2NsFiles=$($before.v2NamespaceData.fileCount)")
$v2BeforeOk = Test-Identity $v2 'v2'
Say 'JOB11 E3: closing V1'
$stopLeft = @(Stop-App $v1)
Say "E3: V1 closed (remaining=$($stopLeft.Count)); V2 before uninstall ok=$($v2BeforeOk.ok)"
$un = Invoke-ProcessWait (Join-Path $v1 'UninstallNSIS.exe') '/S' 600
Say "E3: V1 uninstaller returned exit=$($un.exitCode) timedOut=$($un.timedOut) elapsed=$($un.elapsedSec)s; waiting for completion"
$sw = [Diagnostics.Stopwatch]::StartNew()
while ($sw.Elapsed.TotalSeconds -lt 120) {
  $stillApp = Test-Path -LiteralPath (Join-Path $v1 'app')
  $stillKey = Test-Path -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.stable'
  if ((-not $stillApp) -and (-not $stillKey)) { break }
  Start-Sleep -Milliseconds 500
}
Say "E3: V1 uninstall settle wait=$([math]::Round($sw.Elapsed.TotalSeconds,1))s"
Start-Sleep -Seconds 2
$v2AfterUninstallOk = Test-Identity $v2 'v2'
$afterUninstall = [ordered]@{ v1 = Get-AppSnapshot 'v1'; v2 = Get-AppSnapshot 'v2' }
Say "E3: after V1 uninstall: v1 app dir exists=$(Test-Path (Join-Path $v1 'app')) v1 residual top=[$($afterUninstall.v1.installTopLevel -join ', ')] v1 key exists=$($afterUninstall.v1.uninstallKey.exists) v2StillOk=$($v2AfterUninstallOk.ok)"
Say 'E3: restarting V2 after V1 uninstall'
$v2Stop = @(Stop-App $v2)
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$v2Relaunch = Wait-AppReady $v2 'v2' 240
Say "E3: V2 relaunch ready=$($v2Relaunch.ready) elapsed=$($v2Relaunch.elapsedSec) port=$($v2Relaunch.runtime.port) pid=$($v2Relaunch.runtime.pid)"
Start-Sleep -Seconds 3
$final = [ordered]@{
  v1 = Get-AppSnapshot 'v1'
  v2 = Get-AppSnapshot 'v2'
  v1ActualData = Get-DirListing $v1ActualData -Hash
  v2ProtectedData = Get-DirListing $v2Protected -Hash
  v2NamespaceData = Get-DirListing $v2NsData -Hash
}
$v2AfterRelaunchOk = Test-Identity $v2 'v2'
$idProfile = $null; $idVersion = $null
if ($v2Relaunch.ready -and $v2Relaunch.identity.json) { $idProfile = $v2Relaunch.identity.json.data.profileId; $idVersion = $v2Relaunch.identity.json.data.version }
$v2ProfileBefore = ($before.v2ProtectedData.files | Where-Object { $_.rel -eq 'user-profile.json' } | Select-Object -First 1)
$v2ProfileAfter = ($final.v2ProtectedData.files | Where-Object { $_.rel -eq 'user-profile.json' } | Select-Object -First 1)
$verdict = [ordered]@{
  v1UninstallEntryRemoved = (-not $final.v1.uninstallKey.exists)
  v1ShortcutsRemoved = ((-not $final.v1.desktopShortcut.exists) -and (-not $final.v1.startMenuShortcut.exists))
  v1ProgramFilesRemoved = ((-not (Test-Path -LiteralPath (Join-Path $v1 'app'))) -and (-not (Test-Path -LiteralPath (Join-Path $v1 'UninstallNSIS.exe'))) -and (-not (Test-Path -LiteralPath (Join-Path $v1 'eVideo.ini'))))
  v1ResidualInstallDirExists = $final.v1.installDirExists
  v1ResidualTopLevel = ($final.v1.installTopLevel -join ',')
  v1UserDataRetained = ($final.v1ActualData.exists -and $final.v1ActualData.fileCount -eq $before.v1ActualData.fileCount -and $final.v1ActualData.totalBytes -eq $before.v1ActualData.totalBytes)
  v2RespondingBeforeV1Uninstall = $v2BeforeOk.ok
  v2StillRunningAfterV1Uninstall = $v2AfterUninstallOk.ok
  v2RelaunchAfterV1UninstallIdentityOk = ($v2Relaunch.ready -and $idProfile -eq 'v2' -and $idVersion -eq '2.0.0')
  v2AfterRelaunchIdentityOk = $v2AfterRelaunchOk.ok
  v2ProgramFilesIntact = ((KeyHashLine $final.v2) -eq (KeyHashLine $before.v2))
  v2InstallFileCountAfter = $final.v2.installFilesSummary.fileCount
  v2InstallFileCountBefore = $before.v2.installFilesSummary.fileCount
  v2UninstallKeyIntact = ($final.v2.uninstallKey.exists -and $final.v2.uninstallKey.DisplayName -eq 'eVideo V2' -and $final.v2.uninstallKey.DisplayVersion -eq '2.0.0' -and $final.v2.uninstallKey.InstallLocation -eq $before.v2.uninstallKey.InstallLocation -and $final.v2.uninstallKey.UninstallString -eq $before.v2.uninstallKey.UninstallString)
  v2ShortcutsIntact = ($final.v2.desktopShortcut.exists -and $final.v2.desktopShortcut.sha256 -eq $before.v2.desktopShortcut.sha256 -and $final.v2.startMenuShortcut.exists -and $final.v2.startMenuShortcut.sha256 -eq $before.v2.startMenuShortcut.sha256)
  v2ProtectedDataFileNamesIntact = ((NameSig $final.v2ProtectedData) -eq (NameSig $before.v2ProtectedData))
  v2UserProfileHashIntact = ($v2ProfileBefore -and $v2ProfileAfter -and $v2ProfileBefore.sha256 -eq $v2ProfileAfter.sha256)
  v2ProtectedDataSizes = ("before=" + $before.v2ProtectedData.totalBytes + " after=" + $final.v2ProtectedData.totalBytes)
  v2NamespaceDataNamesIntact = ((NameSig $final.v2NamespaceData) -eq (NameSig $before.v2NamespaceData))
  v2NamespaceDataSigIntact = ((DataSig $final.v2NamespaceData) -eq (DataSig $before.v2NamespaceData))
}
$res = [ordered]@{
  before = $before; stopV1Remaining = $stopLeft; v2BeforeOk = $v2BeforeOk; uninstallerRun = $un
  afterV1Uninstall = $afterUninstall; v2AfterV1UninstallOk = $v2AfterUninstallOk
  v2StopBeforeRelaunchRemaining = $v2Stop; v2Relaunch = $v2Relaunch; v2AfterRelaunchOk = $v2AfterRelaunchOk
  final = $final; verdict = $verdict
}
SaveJson '52-E3-uninstall-v1.json' $res
foreach ($k in $verdict.GetEnumerator()) { Say ("E3 verdict " + $k.Key + " = " + $k.Value) }
Say ("E3: v1 residual top=[" + ($final.v1.installTopLevel -join ', ') + "] v1ActualDataFiles=" + $final.v1ActualData.fileCount + " v2Identity=" + $idProfile + "/" + $idVersion + " v2Port=" + $v2Relaunch.runtime.port)
Say 'JOB11 DONE'
