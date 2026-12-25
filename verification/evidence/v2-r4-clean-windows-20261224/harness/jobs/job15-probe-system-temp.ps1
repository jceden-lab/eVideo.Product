. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job15: inspect the machine-scope installer temp locations that EdgeUpdate's
# WebView2 installer uses (error 0x80040902 code 11 = cannot create temp directory).
$paths = @(
  'C:\Windows\Temp',
  'C:\Windows\System32\config\systemprofile',
  'C:\Windows\System32\config\systemprofile\AppData',
  'C:\Windows\System32\config\systemprofile\AppData\Local',
  'C:\Windows\System32\config\systemprofile\AppData\Local\Temp',
  'C:\Windows\SysWOW64\config\systemprofile\AppData\Local\Temp',
  'C:\Windows\ServiceProfiles\LocalService\AppData\Local\Temp',
  'C:\Windows\ServiceProfiles\NetworkService\AppData\Local\Temp',
  $env:TEMP
)
foreach ($p in $paths) {
  $exists = Test-Path -LiteralPath $p
  Write-Output ("{0} exists={1}" -f $p, $exists)
  if ($exists) { (Get-Acl -LiteralPath $p).AccessToString -split "`r?`n" | ForEach-Object { "    $_" } }
}
"--- system env"
"TEMP(machine)=" + (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').TEMP
"TMP(machine)=" + (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').TMP
"TEMP(user)=" + (Get-ItemProperty 'HKCU:\Environment').TEMP
"--- edgeupdate processes"
Get-CimInstance Win32_Process -Filter "Name='MicrosoftEdgeUpdate.exe'" | ForEach-Object { "pid=$($_.ProcessId) cmd=$($_.CommandLine)" }
"--- installer cache dir"
Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeUpdate\Install' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.LastWriteTime)" }
"--- disk free"; (Get-PSDrive C).Free
