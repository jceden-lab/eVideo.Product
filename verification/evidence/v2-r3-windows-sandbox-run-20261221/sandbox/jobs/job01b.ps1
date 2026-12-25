# job rev 2
Say 'JOB01 A1 install V1: begin'
$pre = Get-AppSnapshot 'v1'
Say 'JOB01 pre-install snapshot done'
Say 'JOB01 running V1 installer /S'
$run = Invoke-ProcessWait 'C:\EVInput\v1\eVideo-Setup-1.0.0-Offline.exe' '/S' 900
Say "JOB01 installer exit=$($run.exitCode) timedOut=$($run.timedOut) elapsed=$($run.elapsedSec)s"
$installLogPath = Join-Path $env:TEMP 'eVideoInstall.log'
$installLog = $null
if (Test-Path -LiteralPath $installLogPath) { $installLog = Get-Content -LiteralPath $installLogPath -Raw }
Say 'JOB01 taking post-install snapshot'
$post = Get-AppSnapshot 'v1'
Say 'JOB01 saving 10-A1-v1-install.json'
SaveJson '10-A1-v1-install.json' ([ordered]@{ preInstallSnapshot = $pre; installerRun = $run; tempInstallLogPresent = ($null -ne $installLog); tempInstallLogText = $installLog; postInstall = $post })
Say "JOB01 DONE installDirExists=$($post.installDirExists) keyExists=$($post.uninstallKey.exists) desktopShortcut=$($post.desktopShortcut.exists) startMenuShortcut=$($post.startMenuShortcut.exists) cacheExists=$($post.runtimeCacheExists) cacheFiles=$($post.runtimeCacheSummary.fileCount) installFiles=$($post.installFilesSummary.fileCount)"
