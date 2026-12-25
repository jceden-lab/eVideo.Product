. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job20: inspect what the sandbox image actually ships under EdgeWebView\Application.
$ErrorActionPreference = 'Continue'
foreach ($v in @('159.0.4402.72','159.0.4402.78')) {
  $dir = "C:\Program Files (x86)\Microsoft\EdgeWebView\Application\$v"
  if (-not (Test-Path -LiteralPath $dir)) { "MISSING $dir"; continue }
  $files = Get-ChildItem -LiteralPath $dir -Recurse -File -ErrorAction SilentlyContinue
  "=== $v files=$($files.Count) totalMB=$([math]::Round(($files | Measure-Object Length -Sum).Sum/1MB,1))"
  $files | Sort-Object Length -Descending | Select-Object -First 12 | ForEach-Object { "   $($_.Name) $([math]::Round($_.Length/1MB,1))MB" }
  $exe = Join-Path $dir 'msedgewebview2.exe'
  if (Test-Path -LiteralPath $exe) { "   exe version: $((Get-Item -LiteralPath $exe).VersionInfo.FileVersion) product=$((Get-Item -LiteralPath $exe).VersionInfo.ProductName)" }
}
"=== SetupMetrics"; Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeWebView\Application\SetupMetrics' -ErrorAction SilentlyContinue | ForEach-Object { $_.Name }
"=== Edge browser install"; Get-ChildItem 'C:\Program Files (x86)\Microsoft\Edge\Application' -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.Name }
"=== registry clients"; foreach ($k in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}','HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}','HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')) { $p = Get-ItemProperty $k -ErrorAction SilentlyContinue; if ($p) { "$k"; ($p.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object { "   $($_.Name)=$($_.Value)" }) } else { "$k (absent)" } }
"=== HKLM native view"; $n = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue; if ($n) { $n | ConvertTo-Json -Compress } else { 'absent' }
