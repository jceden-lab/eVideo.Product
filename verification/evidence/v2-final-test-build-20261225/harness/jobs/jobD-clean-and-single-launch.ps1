. 'C:\EVInput\scripts\guest-lib.ps1'
# cleanup aborted attempt (guest only)
Get-Process | Where-Object { $_.Name -match 'eVideo-V2-Setup|checkWebView2' } | ForEach-Object { try { $_.Kill(); "killed $($_.Id)" } catch {} }
Start-Sleep -Seconds 2
$inst = Join-Path $env:LOCALAPPDATA 'local.evideo.desktop.v2'
if (Test-Path -LiteralPath $inst) { Remove-Item -LiteralPath $inst -Recurse -Force -ErrorAction SilentlyContinue; "removed $inst" }
Get-ChildItem $env:TEMP -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^ns' } | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue; "removed temp $($_.Name)" }
Start-Sleep -Seconds 2
"installDirExists=$(Test-Path -LiteralPath $inst)"
# single launch via shell (R4 method); wait longer for the shell-launched process to appear
$dst = 'C:\EVWork\eVideo-V2-Setup-2.0.0-Offline.exe'
$before = @(Get-Process | ForEach-Object { $_.Id })
& explorer.exe $dst
$found = $null
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 500
  $new = Get-Process | Where-Object { $_.Id -notin $before -and $_.Name -match 'eVideo-V2-Setup' }
  if ($new) { $found = $new | Select-Object -First 1; break }
}
if ($found) { "launched via shell pid=$($found.Id) after $($i * 0.5)s" }
else {
  "shell launch produced no installer in 20s; starting directly with user env"
  $env:NODE_USE_SYSTEM_CA = '1'
  $p = Start-Process -FilePath $dst -PassThru
  "direct pid=$($p.Id)"
}
Start-Sleep -Seconds 3
Get-Process | Where-Object { $_.Name -match 'eVideo-V2-Setup' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String | Write-Output
