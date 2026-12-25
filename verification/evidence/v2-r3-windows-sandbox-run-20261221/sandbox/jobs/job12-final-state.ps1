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
    v1ExpectedProtectedRoot = (Test-Path (Join-Path $local 'eVideo\data'))
    v1ActualNamespaceData = Get-DirListing (Join-Path $local 'local.evideo.desktop\data') -MaxFiles 5
    v2ProtectedRoot = Get-DirListing (Join-Path $local 'eVideoV2\data') -MaxFiles 5
    v2NamespaceData = Get-DirListing (Join-Path $local 'local.evideo.desktop.v2\data') -MaxFiles 5
  }
  uninstallKeys = [ordered]@{
    v1 = Get-UninstallInfo 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.stable'
    v2 = Get-UninstallInfo 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable'
  }
  shortcuts = [ordered]@{
    desktop = @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath('Desktop')) -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
    startMenu = @(Get-ChildItem -LiteralPath ([Environment]::GetFolderPath('Programs')) -Force -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  }
  testProjectFinalFile = 'C:\EVTest\project-r3-copy2\project.json'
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
$pf = 'C:\EVTest\project-r3-copy2\project.json'
if (Test-Path -LiteralPath $pf) { Copy-Item -LiteralPath $pf -Destination 'C:\EVOutput\40b-project-r3-copy2-project.json' -Force; Say ("copied project.json bytes=" + (Get-Item -LiteralPath $pf).Length) }
Say ("final: v1IdentityOk=" + $final.v1.ok + " v2IdentityOk=" + $final.v2.ok + " v1Port=" + $final.v1.runtime.port + " v2Port=" + $final.v2.runtime.port)
Say ("final: v1UninstallKeyExists=" + $final.uninstallKeys.v1.exists + " v2UninstallKeyExists=" + $final.uninstallKeys.v2.exists + " desktop=[" + ($final.shortcuts.desktop -join ', ') + "]")
Say ("final: v1DataFiles=" + $final.dataDirs.v1ActualNamespaceData.fileCount + " v2ProtectedFiles=" + $final.dataDirs.v2ProtectedRoot.fileCount + " v2NsFiles=" + $final.dataDirs.v2NamespaceData.fileCount)
Say 'JOB12 DONE'
