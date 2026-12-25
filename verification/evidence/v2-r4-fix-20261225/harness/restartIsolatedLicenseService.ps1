param([Parameter(Mandatory = $true)][string]$RunRoot)

$ErrorActionPreference = "Stop"
$run = (Resolve-Path -LiteralPath $RunRoot).Path
$pidFile = Join-Path $run "license.pid"
if (Test-Path -LiteralPath $pidFile) {
  $oldPid = [int](Get-Content -LiteralPath $pidFile)
  $old = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
  if ($old) {
    if ($old.Path -ne "D:\DevHome\.bun\versions\1.4.4\bun.exe") { throw "unexpected existing process path" }
    Stop-Process -Id $oldPid -Force
  }
}
$adminToken = [Convert]::ToHexString(
  [Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
).ToLower()
$environment = @{
  EV_LICENSE_ENVIRONMENT = "production"
  EV_LICENSE_HOST = "127.0.0.1"
  EV_LICENSE_PORT = "18092"
  EV_LICENSE_ADMIN_TOKEN = $adminToken
  EV_LICENSE_DATA_DIR = Join-Path $run "licenseServerData"
}
$process = Start-Process -FilePath "D:\DevHome\.bun\versions\1.4.4\bun.exe" `
  -ArgumentList "toonflow/apps/licenseServer/src/index.ts" `
  -WorkingDirectory (Get-Location).Path `
  -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $run "license.restart.stdout.log") `
  -RedirectStandardError (Join-Path $run "license.restart.stderr.log") `
  -Environment $environment `
  -PassThru
Set-Content -LiteralPath $pidFile -Value $process.Id -Encoding ascii
for ($attempt = 0; $attempt -lt 40; $attempt++) {
  Start-Sleep -Milliseconds 250
  try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:18092/api/license/health" -TimeoutSec 2
    if ($health.code -eq 200) { $process.Id; exit 0 }
  } catch {}
}
throw "isolated synthetic license service did not become healthy"
