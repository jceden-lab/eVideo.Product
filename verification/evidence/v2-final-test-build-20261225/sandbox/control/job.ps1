# delivered 20261225111654662
. 'C:\EVInput\scripts\guest-lib.ps1'
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
Copy-Item $log (Join-Path $global:EvOut 'app.log') -Force
"copied app.log: $((Get-Item (Join-Path $global:EvOut 'app.log')).Length) bytes"
"--- full app.log"
Get-Content $log -Encoding UTF8
"--- installed tree (top)"
Get-ChildItem "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable" -ErrorAction SilentlyContinue | Select-Object Name,Length | Format-Table -AutoSize | Out-String | Write-Output
"--- data dir"
Get-ChildItem "$env:LOCALAPPDATA\eVideoV2" -Recurse -File -ErrorAction SilentlyContinue | Select-Object FullName,Length | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- desktop shortcut"
Test-Path "$env:USERPROFILE\Desktop\eVideo V2.lnk"
