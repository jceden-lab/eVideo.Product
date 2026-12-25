param([Parameter(Mandatory = $true)][string]$RunRoot)

$ErrorActionPreference = "Stop"
$run = (Resolve-Path -LiteralPath $RunRoot).Path
$appRun = Join-Path $run "app-run"
foreach ($name in @("data", "localappdata", "appdata", "temp", "webview2")) {
  New-Item -ItemType Directory -Path (Join-Path $appRun $name) -Force | Out-Null
}
$bin = Join-Path $run "buildsrc2/toonflow/build/desktop/products/v2/app/dev-win-x64/eVideoV2-dev/bin"
$launcher = Join-Path $bin "launcher.exe"
if (-not (Test-Path -LiteralPath $launcher)) { throw "isolated dev launcher not found" }

$environment = @{
  PATH = "D:\DevHome\.bun\versions\1.4.4;$env:PATH"
  EV_LICENSE_SERVICE_URL = "http://127.0.0.1:18092"
  TOONFLOW_DATA_DIR = Join-Path $appRun "data"
  LOCALAPPDATA = Join-Path $appRun "localappdata"
  APPDATA = Join-Path $appRun "appdata"
  TEMP = Join-Path $appRun "temp"
  TMP = Join-Path $appRun "temp"
  WEBVIEW2_USER_DATA_FOLDER = Join-Path $appRun "webview2"
}

$process = Start-Process -FilePath $launcher `
  -WorkingDirectory $bin `
  -WindowStyle Normal `
  -Environment $environment `
  -PassThru
Set-Content -LiteralPath (Join-Path $run "app-launcher.pid") -Value $process.Id -Encoding ascii
$process.Id
