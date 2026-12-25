Say 'JOB09 E1 uninstall V2 keep V1: begin'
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
Say ("E1 before: v1 files=$($before.v1.installFilesSummary.fileCount) v2 files=$($before.v2.installFilesSummary.fileCount) v1ActualDataFiles=$($before.v1ActualData.fileCount) v2ProtectedFiles=$($before.v2ProtectedData.fileCount) v2NsFiles=$($before.v2NamespaceData.fileCount)")
Say 'JOB09 E1: closing V2'
$stopLeft = @(Stop-App $v2)
$v1BeforeOk = Test-Identity $v1 'v1'
# closed-state hash of v2 protected data
$v2ProtectedClosed = Get-DirListing $v2Protected -Hash
Say "E1: V2 closed (remaining=$($stopLeft.Count)); V1 before uninstall ok=$($v1BeforeOk.ok)"
$un = Invoke-ProcessWait (Join-Path $v2 'UninstallNSIS.exe') '/S' 600
Say "E1: V2 uninstaller returned exit=$($un.exitCode) timedOut=$($un.timedOut) elapsed=$($un.elapsedSec)s; waiting for uninstall completion"
$sw = [Diagnostics.Stopwatch]::StartNew()
while ($sw.Elapsed.TotalSeconds -lt 120) {
  $stillApp = Test-Path -LiteralPath (Join-Path $v2 'app')
  $stillKey = Test-Path -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable'
  if ((-not $stillApp) -and (-not $stillKey)) { break }
  Start-Sleep -Milliseconds 500
}
Say "E1: V2 uninstall settle wait=$([math]::Round($sw.Elapsed.TotalSeconds,1))s"
Start-Sleep -Seconds 2
$after = [ordered]@{
  v1 = Get-AppSnapshot 'v1'
  v2 = Get-AppSnapshot 'v2'
  v1ActualData = Get-DirListing $v1ActualData -Hash
  v2ProtectedData = Get-DirListing $v2Protected -Hash
  v2NamespaceData = Get-DirListing $v2NsData -Hash
}
$v1AfterOk = Test-Identity $v1 'v1'
function KeyHashLine($snap) { return (($snap.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') }
function DataSig($lst) { return (($lst.files | ForEach-Object { "$($_.rel)=$($_.bytes)" }) -join '|') }
$verdict = [ordered]@{
  v2UninstallEntryRemoved = (-not $after.v2.uninstallKey.exists)
  v2ShortcutsRemoved = ((-not $after.v2.desktopShortcut.exists) -and (-not $after.v2.startMenuShortcut.exists))
  v2AppProgramFilesRemoved = ((-not (Test-Path -LiteralPath (Join-Path $v2 'app'))) -and (-not (Test-Path -LiteralPath (Join-Path $v2 'UninstallNSIS.exe'))) -and (-not (Test-Path -LiteralPath (Join-Path $v2 'eVideoV2.ini'))))
  v2ResidualInstallDirExists = $after.v2.installDirExists
  v2ProtectedUserDataRetained = ($after.v2ProtectedData.exists -and $after.v2ProtectedData.fileCount -eq $before.v2ProtectedData.fileCount -and $after.v2ProtectedData.totalBytes -eq $before.v2ProtectedData.totalBytes)
  v2NamespaceDataRetained = ($after.v2NamespaceData.exists -and (DataSig $after.v2NamespaceData) -eq (DataSig $before.v2NamespaceData))
  v1StillRunningAfterV2Uninstall = $v1AfterOk.ok
  v1StillAliveCheckBefore = $v1BeforeOk.ok
  v1ProgramFilesIntact = ((KeyHashLine $after.v1) -eq (KeyHashLine $before.v1))
  v1UninstallKeyIntact = ($after.v1.uninstallKey.exists -and $before.v1.uninstallKey.exists -and $after.v1.uninstallKey.DisplayVersion -eq '1.0.0' -and $after.v1.uninstallKey.InstallLocation -eq $before.v1.uninstallKey.InstallLocation -and $after.v1.uninstallKey.UninstallString -eq $before.v1.uninstallKey.UninstallString)
  v1ShortcutsIntact = (($after.v1.desktopShortcut.exists -eq $before.v1.desktopShortcut.exists) -and ($after.v1.desktopShortcut.sha256 -eq $before.v1.desktopShortcut.sha256) -and ($after.v1.startMenuShortcut.exists -eq $before.v1.startMenuShortcut.exists) -and ($after.v1.startMenuShortcut.sha256 -eq $before.v1.startMenuShortcut.sha256))
  v1ActualDataEntriesIntact = ((DataSig $after.v1ActualData) -eq (DataSig $before.v1ActualData))
  v1InstallFileCountIntact = ($after.v1.installFilesSummary.fileCount -eq $before.v1.installFilesSummary.fileCount)
}
$res = [ordered]@{ before = $before; stopV2Remaining = $stopLeft; v1BeforeOk = $v1BeforeOk; uninstallerRun = $un; after = $after; v2ProtectedDataClosedBeforeUninstall = $v2ProtectedClosed; v1AfterOk = $v1AfterOk; verdict = $verdict }
SaveJson '50-E1-uninstall-v2.json' $res
foreach ($k in $verdict.GetEnumerator()) { Say ("E1 verdict " + $k.Key + " = " + $k.Value) }
Say ("E1 v2Residual top=[" + ($after.v2.installTopLevel -join ', ') + "] v1IdentityAfter=" + $v1AfterOk.ok + " v1InstallFilesAfter=" + $after.v1.installFilesSummary.fileCount)
Say 'JOB09 DONE'
