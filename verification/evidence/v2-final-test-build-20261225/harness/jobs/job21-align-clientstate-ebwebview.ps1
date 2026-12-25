. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job21: guest-only remediation attempt 4 — complete the alignment of the EdgeUpdate
# ClientState record with the runtime files the sandbox image actually ships.
# ClientState still pointed EBWebView/UninstallString at 158.0.4370.45 (folder absent).
$ErrorActionPreference = 'Continue'
Write-EvLog 'job21 align ClientState EBWebView start'
$stateKey = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$v = '159.0.4402.78'
$dir = "C:\Program Files (x86)\Microsoft\EdgeWebView\Application\$v"
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o'); before = @{}; changed = @() }
$p = Get-ItemProperty $stateKey
$r.before.EBWebView = $p.EBWebView
$r.before.pv = $p.pv
$r.before.UninstallString = $p.UninstallString
$r.before.LatestRecommendedVersion = $p.LatestRecommendedVersion
$r.setupExeExists = Test-Path -LiteralPath (Join-Path $dir 'Installer\setup.exe')

Set-ItemProperty -Path $stateKey -Name EBWebView -Value $dir
$r.changed += "EBWebView=$dir"
Set-ItemProperty -Path $stateKey -Name LatestRecommendedVersion -Value $v
$r.changed += "LatestRecommendedVersion=$v"
if ($r.setupExeExists) {
  Set-ItemProperty -Path $stateKey -Name UninstallString -Value (Join-Path $dir 'Installer\setup.exe')
  $r.changed += 'UninstallString'
}
$p2 = Get-ItemProperty $stateKey
$r.after = @{ EBWebView = $p2.EBWebView; pv = $p2.pv; LatestRecommendedVersion = $p2.LatestRecommendedVersion; UninstallString = $p2.UninstallString }
Save-EvJson $r '21-webview2-clientstate-alignment.json' | Out-Null
Write-EvLog "job21 done EBWebView=$($r.after.EBWebView) setupExeExists=$($r.setupExeExists)"
