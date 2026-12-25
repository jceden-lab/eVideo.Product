. 'C:\EVInput\scripts\guest-lib.ps1'
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
$line = (Get-Content $log -Encoding UTF8 | Where-Object { $_ -match '桌面服务：(http://127\.0\.0\.1:\d+)' } | Select-Object -Last 1)
$url = $null
if ($line -match '(http://127\.0\.0\.1:\d+)') { $url = $Matches[1] }
"local server: $url"
$body = '{"directory":"C:\\EVProjects\\final-demo","path":"probe.txt","content":"x"}'
function Probe($method, $path, $b) {
  try {
    $r = Invoke-WebRequest -Uri ($url + $path) -Method $method -ContentType 'application/json' -Body $b -UseBasicParsing -TimeoutSec 20
    "$method $path -> $([int]$r.StatusCode) $($r.Content)"
  } catch {
    $resp = $_.Exception.Response
    if ($resp) {
      $sr = New-Object IO.StreamReader($resp.GetResponseStream())
      $txt = $sr.ReadToEnd()
      "$method $path -> $([int]$resp.StatusCode) $txt"
    } else { "$method $path -> ERROR $($_.Exception.Message)" }
  }
}
Probe 'GET' '/api/product/identity' $null
Probe 'POST' '/api/workspaces/files/mkdir' '{"directory":"C:\\EVProjects\\final-demo","path":"probe-dir"}'
Probe 'PUT' '/api/workspaces/files/write' $body
"--- project dir after probes"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) }
"--- app.log tail"
Get-Content $log -Tail 6 -Encoding UTF8
