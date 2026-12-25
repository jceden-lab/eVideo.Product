. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job13: quick state snapshot — one screenshot plus process/window lists.
$name = 'shot'
$m = [regex]::Match($env:EV_SHOT_NAME, '^[a-z0-9\-]+$')
if ($env:EV_SHOT_NAME) { $name = $env:EV_SHOT_NAME }
Get-EvShot ("state-" + (Get-Date -Format 'HHmmss')) | Out-Null
$procs = @(Get-Process | Where-Object { $_.Name -match 'eVideo|msedgewebview2|MicrosoftEdge|bun|launcher|startupLauncher' } | ForEach-Object { "$($_.Name):$($_.Id):$($_.MainWindowTitle)" })
"procs: " + ($procs -join ' ; ')
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
