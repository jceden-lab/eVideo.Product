# Starts the freshly built V2 dev app directly from its build output with a fully
# isolated environment (no repository dev runtime data, no real user data).
$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-m5-defect-closure-20261223"
$bin  = Join-Path $root "toonflow\build\desktop\products\v2\app\dev-win-x64\eVideoV2-dev\bin"
$env:LOCALAPPDATA = Join-Path $iso "acc\localappdata"
$env:APPDATA      = Join-Path $iso "acc\appdata"
$env:TEMP         = Join-Path $iso "acc\temp"
$env:TMP          = Join-Path $iso "acc\temp"
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $iso "acc\webview2"
$env:TOONFLOW_DATA_DIR = Join-Path $iso "acc\serverdata"
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"
$p = Start-Process -FilePath (Join-Path $bin "launcher.exe") -WorkingDirectory $bin -PassThru -WindowStyle Normal
$p.Id | Set-Content (Join-Path $iso "logs\acceptance-launcher.pid") -Encoding ASCII
"launcherPid=$($p.Id) startedAt=$((Get-Date).ToString('o'))"
