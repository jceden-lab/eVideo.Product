Say 'JOB05e copy entry files: begin'
$dump = Join-Path $env:LOCALAPPDATA 'evdump'
New-Item -ItemType Directory -Path $dump -Force | Out-Null
foreach ($pair in @(@('v1', (Get-V1InstallDir)), @('v2', (Get-V2InstallDir)))) {
  $name = $pair[0]; $inst = $pair[1]
  foreach ($rel in @('app\Resources\main.js', 'app\Resources\build.json', 'app\Resources\version.json', 'app\Resources\app\startupLauncher.exe')) {
    $src = Join-Path $inst $rel
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path 'C:\EVOutput' ('_inspect-' + $name + '-' + ($rel -replace '[\\]', '_'))) -Force }
  }
}
Say 'JOB05e DONE'
