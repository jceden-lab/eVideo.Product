# Starts the loopback synthetic chat fixture (verification/syntheticAgentServer.ts)
# on 127.0.0.1:18449 for the isolated acceptance app. No external network.
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$ev   = Join-Path $root "verification\evidence\v2-m5-real-desktop-acceptance-20261223"
$iso  = "C:\Users\love_\eVideoAcceptance\v2-m5-real-desktop-20261223"
$env:EV_SYNTHETIC_PORT = "18449"
$env:EV_SYNTHETIC_LOG  = Join-Path $ev "logs\synthetic-chat-requests.jsonl"
$p = Start-Process -FilePath "D:\DevHome\.bun\versions\1.4.4\bun.exe" -ArgumentList @("$root\verification\syntheticAgentServer.ts") `
  -WorkingDirectory $root -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput "$iso\logs\synthetic-chat.stdout.txt" -RedirectStandardError "$iso\logs\synthetic-chat.stderr.txt"
$p.Id | Set-Content "$iso\logs\synthetic-chat.pid" -Encoding ASCII
Start-Sleep -Seconds 2
Get-Content "$iso\logs\synthetic-chat.stdout.txt" -ErrorAction SilentlyContinue
try { (Invoke-WebRequest -Uri "http://127.0.0.1:18449/v1/models" -UseBasicParsing -TimeoutSec 5).Content } catch { "ERR: $_" }
