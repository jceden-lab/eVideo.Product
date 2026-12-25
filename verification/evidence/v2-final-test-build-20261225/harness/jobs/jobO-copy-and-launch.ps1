. 'C:\EVInput\scripts\guest-lib.ps1'
New-Item -ItemType Directory -Path 'C:\EVWork' -Force | Out-Null
$src = 'C:\EVInput\artifacts\eVideo-V2-Setup-2.0.0-Offline.exe'
$dst = 'C:\EVWork\eVideo-V2-Setup-2.0.0-Offline.exe'
if (-not (Test-Path -LiteralPath $dst)) { Copy-Item -LiteralPath $src -Destination $dst -Force }
$fi = Get-Item -LiteralPath $dst
"copy: bytes=$($fi.Length) sha256=$((Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash.ToLower())"
$before = @(Get-Process | ForEach-Object { $_.Id })
& explorer.exe $dst
$found = $null
for ($i = 0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 500; $new = Get-Process | Where-Object { $_.Id -notin $before -and $_.Name -match 'eVideo-V2-Setup' }; if ($new) { $found = $new | Select-Object -First 1; break } }
if ($found) { "launched via shell pid=$($found.Id) after $($i * 0.5)s" } else { "shell launch produced no installer in 30s" }
Start-Sleep -Seconds 3
Get-Process | Where-Object { $_.Name -match 'eVideo-V2-Setup' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String | Write-Output
