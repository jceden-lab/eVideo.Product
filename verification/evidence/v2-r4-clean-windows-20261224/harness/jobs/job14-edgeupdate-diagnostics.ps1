. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job14: collect EdgeUpdate diagnostics (guest only) to explain the WebView2 installer exit code.
$ErrorActionPreference = 'Continue'
$logDir = Join-Path $global:EvOut 'logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$found = @()
$candidates = @(
  "$env:LOCALAPPDATA\Microsoft\EdgeUpdate\Log",
  "$env:LOCALAPPDATA\Microsoft\EdgeUpdate",
  "$env:ProgramData\Microsoft\EdgeUpdate\Log",
  "C:\Windows\Temp",
  "$env:TEMP"
)
foreach ($dir in $candidates) {
  if (-not (Test-Path -LiteralPath $dir)) { continue }
  Get-ChildItem -LiteralPath $dir -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'edge|webview|update|install' } | ForEach-Object {
    $found += "$($_.FullName) $($_.Length) $($_.LastWriteTime)"
    if ($_.Length -lt 2MB) { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $logDir ("edgeupdate-" + $_.Name)) -Force -ErrorAction SilentlyContinue }
  }
}
$found | Write-Output
"--- internet from guest"
try { $r = Invoke-WebRequest -Uri 'https://www.microsoft.com/' -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 3; "microsoft.com status=$($r.StatusCode)" } catch { "internet error: $($_.Exception.Message)" }
"--- edgeupdate processes"; Get-Process | Where-Object { $_.Name -match 'EdgeUpdate|WebView2' } | ForEach-Object { "$($_.Name):$($_.Id)" }
"--- services"; Get-Service | Where-Object { $_.Name -match 'edgeupdate|edgeupdatem' } | ForEach-Object { "$($_.Name) $($_.Status) $($_.StartType)" }
"--- time"; (Get-Date).ToString('o')
