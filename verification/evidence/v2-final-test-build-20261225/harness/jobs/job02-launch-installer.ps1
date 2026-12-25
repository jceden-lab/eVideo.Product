. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job02: copy the fixed installer into the guest and start it through the Windows shell
# (so the real startup chain inherits the guest USER environment variable NODE_USE_SYSTEM_CA=1).
$ErrorActionPreference = 'Continue'
Write-EvLog 'job02 launch installer start'
$r = [ordered]@{}
$r.capturedAt = (Get-Date).ToString('o')

New-Item -ItemType Directory -Path 'C:\EVWork' -Force | Out-Null
$src = 'C:\EVInput\artifacts\eVideo-V2-Setup-2.0.0-Offline.exe'
$dst = 'C:\EVWork\eVideo-V2-Setup-2.0.0-Offline.exe'
if (-not (Test-Path -LiteralPath $dst)) { Copy-Item -LiteralPath $src -Destination $dst -Force }
$fi = Get-Item -LiteralPath $dst
$r.localCopy = @{ path = $dst; bytes = $fi.Length; sha256 = (Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash.ToLower() }
Write-EvLog "installer copied sha256=$($r.localCopy.sha256)"

# Record the trust/env prerequisites visible to a fresh process in this session.
$r.prereq = @{
  currentUserRootHasOwnerCa = ((Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.Thumbprint -eq '63654FF4724475C91A783B2D64F110CB42090552' }).Count -eq 1)
  userEnvNodeUseSystemCa = [Environment]::GetEnvironmentVariable('NODE_USE_SYSTEM_CA', 'User')
}

# Launch through the already-running Explorer shell (it received the WM_SETTINGCHANGE broadcast).
$before = @(Get-Process | ForEach-Object { $_.Id })
& explorer.exe $dst
Start-Sleep -Seconds 4
$new = Get-Process | Where-Object { $_.Id -notin $before }
$r.launchedAt = (Get-Date).ToString('o')
$r.newProcessesAfterShellLaunch = @($new | ForEach-Object { @{ id = $_.Id; name = $_.Name; title = $_.MainWindowTitle; path = $_.Path } })
Write-EvLog ("shell launch new procs: " + (($new | ForEach-Object { "$($_.Name):$($_.Id)" }) -join ', '))

Save-EvJson $r '02-installer-launch.json' | Out-Null
Write-EvLog 'job02 done'
