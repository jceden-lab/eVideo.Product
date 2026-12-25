param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("first", "resume")]
  [string]$Phase
)

$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$ev = Join-Path $root "verification\evidence\v2-m5-final-retest-10-7-20261224"
$bin = Join-Path $root "toonflow\build\desktop\products\v2\app\dev-win-x64\eVideoV2-dev\bin"
$launcher = Join-Path $bin "launcher.exe"
$appLog = Join-Path $bin "app.log"

$env:LOCALAPPDATA = Join-Path $iso "acc\localappdata"
$env:APPDATA = Join-Path $iso "acc\appdata"
$env:TEMP = Join-Path $iso "acc\temp"
$env:TMP = Join-Path $iso "acc\temp"
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $iso "acc\webview2"
$env:TOONFLOW_DATA_DIR = Join-Path $iso "acc\serverdata"
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"

$existing = @(Get-CimInstance Win32_Process | Where-Object {
  ($_.ExecutablePath -and $_.ExecutablePath -like "*dev-win-x64*") -or
  ($_.CommandLine -and $_.CommandLine -like "*dev-win-x64*")
})
if ($existing.Count -gt 0) {
  throw "A dev build process is already running; refusing to start another instance."
}

$logOffset = 0
if (Test-Path -LiteralPath $appLog) {
  $logOffset = (Get-Item -LiteralPath $appLog).Length
}

$startedAt = Get-Date
$p = Start-Process -FilePath $launcher -WorkingDirectory $bin -PassThru -WindowStyle Normal
$p.Id | Set-Content -LiteralPath (Join-Path $iso "logs\launcher-$Phase.pid") -Encoding ASCII
$logOffset | Set-Content -LiteralPath (Join-Path $iso "logs\app-log-offset-$Phase.txt") -Encoding ASCII

$record = [ordered]@{
  phase = $Phase
  startedAt = $startedAt.ToString("o")
  launcherPid = $p.Id
  launcherPath = $launcher
  launcherSha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $launcher).Hash
  appLogOffset = $logOffset
  environment = [ordered]@{
    LOCALAPPDATA = $env:LOCALAPPDATA
    APPDATA = $env:APPDATA
    TEMP = $env:TEMP
    TMP = $env:TMP
    WEBVIEW2_USER_DATA_FOLDER = $env:WEBVIEW2_USER_DATA_FOLDER
    TOONFLOW_DATA_DIR = $env:TOONFLOW_DATA_DIR
    EV_LICENSE_SERVICE_URL = $env:EV_LICENSE_SERVICE_URL
  }
}
$record | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $ev "logs\start-$Phase.json") -Encoding UTF8
$record | ConvertTo-Json -Depth 6
