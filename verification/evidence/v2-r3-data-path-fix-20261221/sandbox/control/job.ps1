Say 'JOB12 final state: begin'
$local = $env:LOCALAPPDATA
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$final = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  v1 = Test-Identity $v1 'v1'
  v2 = Test-Identity $v2 'v2'
  v1InstallDirExists = (Test-Path -LiteralPath $v1)
  v2InstallDirExists = (Test-Path -LiteralPath $v2)
  v1InstallTopLevel = @(Get-ChildItem -LiteralPath $v1 -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  v2InstallTopLevel = @(Get-ChildItem -LiteralPath $v2 -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  v1Processes = @(Get-AppProcesses $v1)
  v2Processes = @(Get-AppProcesses $v2)
  dataDirs = [ordered]@{
    v1ProtectedRoot = Get-DirListing (Join-Path $local 'eVideo\data') -MaxFiles 20
    v1InstallData = Get-DirListing (Join-Path $v1 'data') -MaxFiles 20
    v2ProtectedRoot = Get-DirListing (Join-Path $local 'eVideoV2\data') -MaxFiles 20
    v2InstallData = Get-DirListing (Join-Path $v2 'data') -MaxFiles 20
    v1OldNamespaceDataExists = (Test-Path -LiteralPath (Join-Path $local 'local.evideo.desktop\data'))
    v2OldNamespaceDataExists = (Test-Path -LiteralPath (Join-Path $local 'local.evideo.desktop.v2\data'))
  }
  uninstallKeys = [ordered]@{
    v1 = Get-UninstallInfo 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.stable'
    v2 = Get-UninstallInfo 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable'
  }
  shortcuts = [ordered]@{
    desktop = @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath('Desktop')) -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
    startMenu = @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath('Programs')) -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  }
  testProjectFiles = @('C:\EVTest\project-r3-copy2\project.json','C:\EVTest\persist-v1\project.json','C:\EVTest\persist-v2\project.json')
}
SaveJson '99-final-state.json' $final
foreach ($n in @('v1', 'v2')) {
  $ns = 'local.evideo.desktop'
  if ($n -eq 'v2') { $ns = 'local.evideo.desktop.v2' }
  $lp = Join-Path $local ($ns + '\stable\app\bin\app.log')
  if (Test-Path -LiteralPath $lp) {
    $txt = [IO.File]::ReadAllText($lp, [Text.Encoding]::UTF8)
    [IO.File]::WriteAllText((Join-Path 'C:\EVOutput' ('90-applog-' + $n + '.txt')), $txt, (New-Object System.Text.UTF8Encoding($false)))
    Say ("copied app log " + $n + " bytes=" + $txt.Length)
  }
}
foreach ($pair in @(
  @{ src = 'C:\EVTest\project-r3-copy2\project.json'; dst = '40b-project-r3-copy2-project.json' },
  @{ src = 'C:\EVTest\persist-v1\project.json'; dst = '40c-persist-v1-project.json' },
  @{ src = 'C:\EVTest\persist-v2\project.json'; dst = '40d-persist-v2-project.json' }
)) {
  if (Test-Path -LiteralPath $pair.src) {
    Copy-Item -LiteralPath $pair.src -Destination (Join-Path 'C:\EVOutput' $pair.dst) -Force
    Say ("copied " + $pair.dst + " bytes=" + (Get-Item -LiteralPath $pair.src).Length)
  }
}
Say ("final: v1IdentityOk=" + $final.v1.ok + " v2IdentityOk=" + $final.v2.ok + " v1Port=" + $final.v1.runtime.port + " v2Port=" + $final.v2.runtime.port)
Say ("final: v1UninstallKeyExists=" + $final.uninstallKeys.v1.exists + " v2UninstallKeyExists=" + $final.uninstallKeys.v2.exists + " desktop=[" + ($final.shortcuts.desktop -join ', ') + "]")
Say ("final: v1ProtectedFiles=" + $final.dataDirs.v1ProtectedRoot.fileCount + " v1InstallDataFiles=" + $final.dataDirs.v1InstallData.fileCount + " v2ProtectedFiles=" + $final.dataDirs.v2ProtectedRoot.fileCount + " v2InstallDataFiles=" + $final.dataDirs.v2InstallData.fileCount + " oldNs=" + $final.dataDirs.v1OldNamespaceDataExists + "/" + $final.dataDirs.v2OldNamespaceDataExists)
Say 'JOB12 DONE'
