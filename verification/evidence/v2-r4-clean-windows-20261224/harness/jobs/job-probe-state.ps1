. 'C:\EVInput\scripts\guest-lib.ps1'
# Diagnostic probe: processes, visible windows, install log presence.
Write-EvLog 'probe state'
Get-Process | Where-Object { $_.Name -match 'eVideo|setup|explorer|WebView|msedge|check|runtime' } | Select-Object Id, Name, MainWindowTitle, StartTime | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 220 | Write-Output
"--- temp install logs"
Get-ChildItem $env:TEMP -Filter 'eVideo*' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length) $($_.LastWriteTime)" }
if (Test-Path "$env:TEMP\eVideoWebView2Check.log") { Get-Content "$env:TEMP\eVideoWebView2Check.log" }
if (Test-Path "$env:TEMP\eVideoInstall.log") { Get-Content "$env:TEMP\eVideoInstall.log" }
"--- motw on local copy"
Get-Item 'C:\EVWork\eVideo-V2-Setup-2.0.0-Offline.exe' -Stream * -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Stream) $($_.Length)" }
"--- installed dir"
Test-Path "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable"
"--- explorer cmdlines"
Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Select-Object ProcessId, ParentProcessId, CommandLine | Format-List | Out-String -Width 200 | Write-Output
"--- all non-system procs started after 23:17"
Get-CimInstance Win32_Process | Where-Object { $_.CreationDate -gt (Get-Date '2026-12-24 23:17:00') } | Select-Object ProcessId, ParentProcessId, Name, CommandLine | Format-Table -AutoSize | Out-String -Width 220 | Write-Output
