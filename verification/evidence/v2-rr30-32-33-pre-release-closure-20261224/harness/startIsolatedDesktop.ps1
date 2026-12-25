# Starts the V2 dev desktop host with an isolated data root and without the synthetic test switch.
$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-rr30-32-33-pre-release-closure-20261224"
$ev   = Join-Path $root "verification\evidence\v2-rr30-32-33-pre-release-closure-20261224"
$bin  = Join-Path $root "toonflow\build\desktop\products\v2\app\dev-win-x64\eVideoV2-dev\bin"
$baseline = @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$bin*" } | ForEach-Object { $_.ProcessId })
$baseline | ConvertTo-Json | Set-Content (Join-Path $ev "data\desktop-baseline-pids.json") -Encoding UTF8
$env:LOCALAPPDATA = Join-Path $iso "acc\localappdata"
$env:APPDATA      = Join-Path $iso "acc\appdata"
$env:TEMP         = Join-Path $iso "acc\temp"
$env:TMP          = Join-Path $iso "acc\temp"
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $iso "acc\webview2"
$env:TOONFLOW_DATA_DIR = Join-Path $iso "acc\serverdata"
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"
Remove-Item Env:EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS -ErrorAction SilentlyContinue
$p = Start-Process -FilePath (Join-Path $bin "launcher.exe") -WorkingDirectory $bin -PassThru -WindowStyle Hidden
$p.Id | Set-Content (Join-Path $iso "logs\acceptance-launcher.pid") -Encoding ASCII
"launcherPid=$($p.Id) startedAt=$((Get-Date).ToString('o'))"
