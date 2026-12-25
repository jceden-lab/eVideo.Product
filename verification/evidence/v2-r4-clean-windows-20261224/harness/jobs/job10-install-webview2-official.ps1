. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job10: guest-only environment remediation — install the official Microsoft-signed
# WebView2 Evergreen Standalone Installer (x64) inside the disposable sandbox.
# The host is not touched. The installer binary was downloaded from Microsoft's official
# go.microsoft.com fwlink and its Authenticode signature was verified on the host first.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job10 official WebView2 runtime install start'

function Get-Wv2State {
  $state = @{}
  $keys = @(
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}'
  )
  foreach ($k in $keys) {
    $v = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
    if ($v) { $state[$k] = @{ pv = $v.pv; name = $v.name; location = $v.location; uninstallCmd = $v.UninstallString } }
  }
  $dir = 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application'
  $state['folders'] = @(Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
  $state['exeFiles'] = @(Get-ChildItem -LiteralPath $dir -Recurse -Filter msedgewebview2.exe -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
  $state['uninstallEntries'] = @(Get-ChildItem 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall','HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall','HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall' -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue; if ($p.DisplayName -match 'WebView2') { "$($p.DisplayName) | $($p.DisplayVersion) | $($_.PSChildName)" } })
  return $state
}

$r = [ordered]@{ capturedAt = (Get-Date).ToString('o') }
$r.before = Get-Wv2State

$exe = 'C:\EVInput\tools\MicrosoftEdgeWebView2RuntimeInstallerX64.exe'
$r.tool = @{ path = $exe; bytes = (Get-Item -LiteralPath $exe).Length; sha256 = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLower() }
$sig = Get-AuthenticodeSignature -LiteralPath $exe
$r.tool.signatureStatus = "$($sig.Status)"
$r.tool.signer = $sig.SignerCertificate.Subject
$r.tool.versionInfo = @{ fileVersion = (Get-Item -LiteralPath $exe).VersionInfo.FileVersion; productName = (Get-Item -LiteralPath $exe).VersionInfo.ProductName; company = (Get-Item -LiteralPath $exe).VersionInfo.CompanyName }
Write-EvLog "tool sig=$($r.tool.signatureStatus) signer=$($r.tool.signer)"

$started = Get-Date
$p = Start-Process -FilePath $exe -ArgumentList '/silent','/install' -PassThru -Wait
$r.exitCode = $p.ExitCode
$r.durationSeconds = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
Write-EvLog "official WebView2 installer exit=$($r.exitCode) duration=$($r.durationSeconds)s"

Start-Sleep -Seconds 5
$r.after = Get-Wv2State
$r.edgeUpdateProcesses = @(Get-Process | Where-Object { $_.Name -match 'MicrosoftEdgeUpdate|WebView2' } | ForEach-Object { "$($_.Name):$($_.Id)" })
Save-EvJson $r '10-webview2-official-install.json' | Out-Null
Write-EvLog 'job10 done'
