Say 'JOB05f path probe: begin'
$local = $env:LOCALAPPDATA
$hits = @(Get-ChildItem -LiteralPath $local -Recurse -Depth 6 -Filter 'desktopRuntime.json' -File -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName + ' => ' + (Get-Content -LiteralPath $_.FullName -Raw) })
Say ("desktopRuntime.json hits: " + ($hits -join ' || '))
New-Item -ItemType Directory -Path 'C:\EVTest' -Force | Out-Null
$probe = @'
const path = require("node:path");
console.log("cwd=" + process.cwd());
const R = path.resolve("../Resources/");
console.log("RESOURCES_FOLDER=" + R);
const D = path.resolve(R, "../..");
console.log("installDirectory(D)=" + D);
console.log("serverDataDirectory=" + path.resolve(D, "data"));
console.log("localAppDataRoot=" + process.env.LOCALAPPDATA);
console.log("TOONFLOW_DATA_DIR=[" + (process.env.TOONFLOW_DATA_DIR || "") + "]");
'@
Set-Content -LiteralPath 'C:\EVTest\path-probe.cjs' -Value $probe -Encoding ASCII
$v1 = Get-V1InstallDir
$bun = Join-Path $v1 'app\bin\bun.exe'
foreach ($cwd in @((Join-Path $v1 'app\bin'), (Join-Path $v1 'app\Resources\app'), (Join-Path $v1 'app\Resources'), $v1)) {
  $outFile = 'C:\EVTest\probe-' + ([guid]::NewGuid().ToString('N').Substring(0,8)) + '.txt'
  Start-Process -FilePath $bun -ArgumentList @('C:\EVTest\path-probe.cjs') -WorkingDirectory $cwd -RedirectStandardOutput $outFile -RedirectStandardError ($outFile + '.err') -WindowStyle Hidden -Wait
  Say ("probe cwd=" + $cwd)
  foreach ($ln in (Get-Content -LiteralPath $outFile -ErrorAction SilentlyContinue)) { Say ("    " + $ln) }
}
Say 'JOB05f DONE'

