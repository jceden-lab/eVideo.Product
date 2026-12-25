. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job17: look for Edge/Chromium installer logs and temp artefacts to explain code 11.
$ErrorActionPreference = 'Continue'
"--- C:\Windows\Temp (recent)"; Get-ChildItem 'C:\Windows\Temp' -Force -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 25 | ForEach-Object { "$($_.LastWriteTime.ToString('HH:mm:ss')) $($_.Name) $($_.Length)" }
"--- user temp (recent, filtered)"; Get-ChildItem $env:TEMP -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'edge|chrome|webview|install|tmp' } | Sort-Object LastWriteTime -Descending | Select-Object -First 25 | ForEach-Object { "$($_.LastWriteTime.ToString('HH:mm:ss')) $($_.Name) $($_.Length)" }
"--- systemprofile temp"; Get-ChildItem 'C:\Windows\System32\config\systemprofile\AppData\Local\Temp' -Force -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length)" }
"--- EdgeUpdate install cache"; Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeUpdate\Install' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.LastWriteTime.ToString('HH:mm:ss'))" }
"--- EdgeUpdate Download cache"; Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeUpdate\Download' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 20 | ForEach-Object { "$($_.FullName) $($_.Length)" }
"--- whoami for edgeupdate"; Get-CimInstance Win32_Process -Filter "Name='MicrosoftEdgeUpdate.exe' OR Name LIKE 'MicrosoftEdgeWeb%'" | ForEach-Object { $o = $_.GetOwner(); "pid=$($_.ProcessId) owner=$($o.Domain)\$($o.User) session=$($_.SessionId) cmd=$($_.CommandLine)" }
"--- sessions"; query session 2>&1 | Out-String
