. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job16: guest-only environment remediation.
# The Windows Sandbox image has no machine-profile TEMP folders, so Microsoft's machine-scope
# WebView2/Edge installer cannot create its temp directory (EdgeUpdate 0x80040902, code 11).
# Create the two missing folders inside the DISPOSABLE GUEST only (host untouched).
$ErrorActionPreference = 'Continue'
Write-EvLog 'job16 create machine-profile temp dirs start'
$r = [ordered]@{ capturedAt = (Get-Date).ToString('o') }
$targets = @(
  'C:\Windows\System32\config\systemprofile\AppData\Local\Temp',
  'C:\Windows\SysWOW64\config\systemprofile\AppData\Local\Temp'
)
$r.before = @{}
foreach ($t in $targets) { $r.before[$t] = Test-Path -LiteralPath $t }
foreach ($t in $targets) {
  if (-not (Test-Path -LiteralPath $t)) { New-Item -ItemType Directory -Path $t -Force | Out-Null }
}
$r.after = @{}
foreach ($t in $targets) {
  $exists = Test-Path -LiteralPath $t
  $acl = if ($exists) { ((Get-Acl -LiteralPath $t).AccessToString -split "`r?`n" | ForEach-Object { $_.Trim() }) -join ' | ' } else { $null }
  $r.after[$t] = @{ exists = $exists; acl = $acl }
}
Save-EvJson $r '16-system-temp-dirs.json' | Out-Null
$r.after.GetEnumerator() | ForEach-Object { Write-Output ("{0} exists={1}" -f $_.Key, $_.Value.exists) }
Write-EvLog 'job16 done'
