. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job19: guest-only remediation attempt 3.
# (a) retry the official Microsoft-signed WebView2 159.0.4402.78 installer with TEMP/TMP pointed
#     at a fresh local folder (in case the sandbox user-profile temp is unusable for Edge setup);
# (b) if the runtime registry pointer is still stale, align it with the 159.0.4402.78 runtime
#     that is ALREADY present in the sandbox image (the image ships 159.0.4402.78 files while
#     HKLM EdgeUpdate Clients pv still says 158.0.4370.45, a folder that does not exist).
# Everything happens inside the disposable guest; the host is untouched.
$ErrorActionPreference = 'Continue'
Write-EvLog 'job19 temp override + registry alignment start'
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o') }
$clientKey = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$stateKey = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$r.before = @{ clientsPv = (Get-ItemProperty $clientKey -ErrorAction SilentlyContinue).pv; clientStatePv = (Get-ItemProperty $stateKey -ErrorAction SilentlyContinue).pv }

$tmp = 'C:\EVWork\wv2tmp'
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
$env:TEMP = $tmp; $env:TMP = $tmp
$exe = 'C:\Program Files (x86)\Microsoft\EdgeUpdate\Download\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}\159.0.4402.78\MicrosoftEdge_X64_159.0.4402.78.exe'
$p = Start-Process -FilePath $exe -ArgumentList '--msedgewebview','--verbose-logging','--do-not-launch-msedge','--system-level' -PassThru -Wait
$r.tempOverrideExitCode = $p.ExitCode
Write-EvLog "temp override run exit=$($p.ExitCode)"
Start-Sleep -Seconds 5
$r.afterTempOverride = @{ clientsPv = (Get-ItemProperty $clientKey -ErrorAction SilentlyContinue).pv }

if ($r.afterTempOverride.clientsPv -eq '158.0.4370.45') {
  $r.registryAlignment = @{
    reason = 'Windows Sandbox image inconsistency: runtime files 159.0.4402.78 present, EdgeUpdate pv still 158.0.4370.45 (folder missing) -> WebView2Loader returns 0x80070002'
    appliedAt = (Get-Date).ToString('o')
    changed = @()
  }
  try {
    Set-ItemProperty -Path $clientKey -Name pv -Value '159.0.4402.78' -ErrorAction Stop
    $r.registryAlignment.changed += "Clients\\{F3017226}.pv=159.0.4402.78"
  } catch { $r.registryAlignment.error = $_.Exception.Message }
  try {
    Set-ItemProperty -Path $stateKey -Name pv -Value '159.0.4402.78' -ErrorAction Stop
    $r.registryAlignment.changed += "ClientState\\{F3017226}.pv=159.0.4402.78"
  } catch { $r.registryAlignment.error2 = $_.Exception.Message }
}
$r.after = @{ clientsPv = (Get-ItemProperty $clientKey -ErrorAction SilentlyContinue).pv; clientStatePv = (Get-ItemProperty $stateKey -ErrorAction SilentlyContinue).pv }
$r.folders = @(Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application' -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
Save-EvJson $r '19-webview2-remediation.json' | Out-Null
Write-EvLog "job19 done pv=$($r.after.clientsPv)"
