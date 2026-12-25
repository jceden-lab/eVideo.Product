Say 'JOB02 A2 install V2: begin'
$v1Before = Get-AppSnapshot 'v1'
Say 'JOB02 v1Before captured'
Say 'JOB02 running V2 installer /S'
$run = Invoke-ProcessWait 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe' '/S' 900
Say "JOB02 V2 installer exit=$($run.exitCode) timedOut=$($run.timedOut) elapsed=$($run.elapsedSec)s"
$v2Post = Get-AppSnapshot 'v2'
$v1After = Get-AppSnapshot 'v1'
$cmp = [ordered]@{
  manifestTextSame = ($v1Before.manifestText -eq $v1After.manifestText)
  keyFilesSame = ((($v1Before.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|') -eq (($v1After.keyFiles | ForEach-Object { "$($_.rel)=$($_.sha256)" }) -join '|'))
  uninstallKeySame = ($v1Before.uninstallKey.exists -eq $v1After.uninstallKey.exists) -and ($v1Before.uninstallKey.DisplayVersion -eq $v1After.uninstallKey.DisplayVersion) -and ($v1Before.uninstallKey.InstallLocation -eq $v1After.uninstallKey.InstallLocation) -and ($v1Before.uninstallKey.UninstallString -eq $v1After.uninstallKey.UninstallString)
  shortcutsSame = ($v1Before.desktopShortcut.exists -eq $v1After.desktopShortcut.exists) -and ($v1Before.desktopShortcut.sha256 -eq $v1After.desktopShortcut.sha256) -and ($v1Before.startMenuShortcut.exists -eq $v1After.startMenuShortcut.exists) -and ($v1Before.startMenuShortcut.sha256 -eq $v1After.startMenuShortcut.sha256)
  installFileCountSame = ($v1Before.installFilesSummary.fileCount -eq $v1After.installFilesSummary.fileCount)
  installTotalBytesSame = ($v1Before.installFilesSummary.totalBytes -eq $v1After.installFilesSummary.totalBytes)
}
Say "JOB02 v1 unaffected checks: manifest=$($cmp.manifestTextSame) keyFiles=$($cmp.keyFilesSame) uninstallKey=$($cmp.uninstallKeySame) shortcuts=$($cmp.shortcutsSame) fileCount=$($cmp.installFileCountSame) bytes=$($cmp.installTotalBytesSame)"
SaveJson '11-A2-v2-install.json' ([ordered]@{ v1BeforeV2Install = $v1Before; v2InstallerRun = $run; v2PostInstall = $v2Post; v1AfterV2Install = $v1After; v1UnaffectedByV2Install = $cmp; distinctInstallDirs = ($v1After.installDir -ne $v2Post.installDir); distinctUninstallKeys = ($v1After.uninstallKey.path -ne $v2Post.uninstallKey.path) })
Say "JOB02 DONE v2InstallDirExists=$($v2Post.installDirExists) v2Files=$($v2Post.installFilesSummary.fileCount) v2KeyExists=$($v2Post.uninstallKey.exists) v2Display=$($v2Post.uninstallKey.DisplayName)/$($v2Post.uninstallKey.DisplayVersion) v2DesktopShortcut=$($v2Post.desktopShortcut.exists) v2StartMenuShortcut=$($v2Post.startMenuShortcut.exists) v2CacheDirs=$($v2Post.runtimeCacheSummary.dirs -join ';')"
