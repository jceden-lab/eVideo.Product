. 'C:\EVInput\scripts\guest-lib.ps1'
$c = & curl.exe -sS --ssl-no-revoke -o NUL -w '%{http_code} ssl_verify_result=%{ssl_verify_result}' 'https://192.168.2.90:8443/api/license/health' 2>&1
"curl exit=$LASTEXITCODE $c"
try { $h = Invoke-WebRequest -Uri 'https://192.168.2.90:8443/api/license/health' -UseBasicParsing -TimeoutSec 15; "dotnet status=$($h.StatusCode) body=$($h.Content)" } catch { "dotnet error: $($_.Exception.Message)" }
$t = Test-NetConnection -ComputerName 192.168.2.90 -Port 8443 -WarningAction SilentlyContinue
"tcp=$($t.TcpTestSucceeded)"
"adapter: " + ((Get-NetAdapter | ForEach-Object { "$($_.Name)=$($_.Status)" }) -join ', ')
