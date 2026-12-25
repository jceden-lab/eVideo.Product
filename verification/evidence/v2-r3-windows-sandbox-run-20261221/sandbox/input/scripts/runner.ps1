$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$out = 'C:\EVOutput'
$log = Join-Path $out 'runner.log'

function Log([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}
function SaveJson([string]$name, $obj) {
  $obj | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath (Join-Path $out $name) -Encoding UTF8
}
function Sha256([string]$p) {
  if (Test-Path -LiteralPath $p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  return $null
}

Log 'runner start (smoke stage 0)'
$info = [ordered]@{
  stage = 'smoke'
  capturedAt = (Get-Date).ToString('o')
  user = (whoami)
  isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  computerName = $env:COMPUTERNAME
  os = (Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture, LastBootUpTime)
  localAppData = $env:LOCALAPPDATA
  userProfile = $env:USERPROFILE
  desktop = [Environment]::GetFolderPath('Desktop')
  programs = [Environment]::GetFolderPath('Programs')
  mapped = [ordered]@{
    v1 = (Get-ChildItem -LiteralPath 'C:\EVInput\v1' -ErrorAction SilentlyContinue | Select-Object Name, Length)
    v2 = (Get-ChildItem -LiteralPath 'C:\EVInput\v2' -ErrorAction SilentlyContinue | Select-Object Name, Length)
    scripts = (Get-ChildItem -LiteralPath 'C:\EVInput\scripts' -ErrorAction SilentlyContinue | Select-Object Name, Length)
  }
  v1Sha256 = (Sha256 'C:\EVInput\v1\eVideo-Setup-1.0.0-Offline.exe')
  v2Sha256 = (Sha256 'C:\EVInput\v2\eVideo-V2-Setup-2.0.0-Offline.exe')
  cleanBaseline = [ordered]@{
    v1InstallDir = (Test-Path "$env:LOCALAPPDATA\local.evideo.desktop\stable")
    v2InstallDir = (Test-Path "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable")
    v1DataRoot = (Test-Path "$env:LOCALAPPDATA\eVideo\data")
    v2DataRoot = (Test-Path "$env:LOCALAPPDATA\eVideoV2\data")
    v1UninstallKey = (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.stable')
    v2UninstallKey = (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\local.evideo.desktop.v2.stable')
  }
}
SaveJson '00-smoke-environment.json' $info
Log 'smoke done'
