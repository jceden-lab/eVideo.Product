param([Parameter(Mandatory = $true)][string]$RunRoot)

$ErrorActionPreference = "Stop"
$run = (Resolve-Path -LiteralPath $RunRoot).Path
$hostRun = Join-Path $run "host-run"
$source = Join-Path $run "buildsrc2/toonflow"
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
if (-not (Test-Path -LiteralPath $bun)) { throw "locked Bun 1.4.4 not found" }

$environment = @{
  PATH = "D:\DevHome\.bun\versions\1.4.4;$env:PATH"
  EV_LICENSE_SERVICE_URL = "http://127.0.0.1:18092"
  LOCALAPPDATA = Join-Path $hostRun "localappdata"
  APPDATA = Join-Path $hostRun "appdata"
  TEMP = Join-Path $hostRun "temp"
  TMP = Join-Path $hostRun "temp"
  WEBVIEW2_USER_DATA_FOLDER = Join-Path $hostRun "webview2"
}

$process = Start-Process -FilePath $bun `
  -ArgumentList @("apps/desktop/scripts/build.ts", "dev", "--profile", "v2") `
  -WorkingDirectory $source `
  -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $run "build.dev.stdout.log") `
  -RedirectStandardError (Join-Path $run "build.dev.stderr.log") `
  -Environment $environment `
  -PassThru
Set-Content -LiteralPath (Join-Path $run "build.dev.pid") -Value $process.Id -Encoding ascii
$process.Id
