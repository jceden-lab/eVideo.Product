# delivered 20261225003315196
. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job70: terminate the leftover guest app processes, run the product's own uninstaller in
# silent mode (default: "同时删除用户数据" NOT checked) and verify what is removed vs retained.
$ErrorActionPreference = 'Continue'
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o') }
$installRoot = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable"
$dataRoot = "$env:LOCALAPPDATA\eVideoV2\data"
$proj = 'C:\EVProjects\r4-demo-project'

Get-Process | Where-Object { $_.Name -match '^(bun|launcher|startupLauncher|msedgewebview2)$' } | ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch { } }
Start-Sleep -Seconds 4
$r.remainingAppProcesses = @(Get-Process | Where-Object { $_.Name -match 'eVideo|startupLauncher|^launcher$|^bun$|msedgewebview2' } | ForEach-Object { "$($_.Name):$($_.Id)" })

function Snapshot-Data {
  return @(Get-ChildItem -LiteralPath $dataRoot -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName.Substring($dataRoot.Length + 1)) $($_.Length) $($_.LastWriteTimeUtc.ToString('o'))" })
}
$r.before = @{
  installRootExists = Test-Path -LiteralPath $installRoot
  appDirExists = Test-Path -LiteralPath "$installRoot\app"
  uninstallerExists = Test-Path -LiteralPath "$installRoot\UninstallNSIS.exe"
  uninstallRegistryKey = Test-Path -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable'
  desktopShortcut = Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'eVideo V2.lnk')
  userDataFiles = Snapshot-Data
  projectFolderExists = Test-Path -LiteralPath $proj
  projectFolderItems = @(Get-ChildItem -LiteralPath $proj -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
}

$uninst = "$installRoot\UninstallNSIS.exe"
if (Test-Path -LiteralPath $uninst) {
  $p = Start-Process -FilePath $uninst -ArgumentList '/S' -PassThru
  if (-not $p.WaitForExit(120000)) { try { $p.Kill() } catch { }; $r.uninstallExit = 'timeout' } else { $r.uninstallExit = $p.ExitCode }
} else { $r.uninstallExit = 'uninstaller-missing' }
Start-Sleep -Seconds 8
$r.uninstallExit = "$($r.uninstallExit)"

$r.after = @{
  installRootExists = Test-Path -LiteralPath $installRoot
  appDirExists = Test-Path -LiteralPath "$installRoot\app"
  uninstallerExists = Test-Path -LiteralPath $uninst
  installRootItems = @(Get-ChildItem -LiteralPath $installRoot -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
  uninstallRegistryKey = Test-Path -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable'
  desktopShortcut = Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'eVideo V2.lnk')
  startMenuShortcut = Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Programs')) 'eVideo V2.lnk')
  userDataFiles = Snapshot-Data
  licenseCredentialsRetained = Test-Path -LiteralPath "$dataRoot\license\licenseCredentials.json"
  userProfileRetained = Test-Path -LiteralPath "$dataRoot\user-profile.json"
  modelCatalogRetained = Test-Path -LiteralPath "$dataRoot\localModelCatalog\modelCatalog.sqlite"
  projectFolderExists = Test-Path -LiteralPath $proj
  projectFolderItems = @(Get-ChildItem -LiteralPath $proj -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
}
Save-EvJson $r '70-uninstall-retention.json' | Out-Null
Write-Output ($r | ConvertTo-Json -Depth 6)
