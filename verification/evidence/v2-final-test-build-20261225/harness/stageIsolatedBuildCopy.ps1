param([Parameter(Mandatory=$true)][string]$RepoRoot, [Parameter(Mandatory=$true)][string]$RunDir)
$ErrorActionPreference = 'Stop'
$src = Join-Path $RepoRoot 'toonflow'
$dst = Join-Path $RunDir 'workspace\toonflow'
if (Test-Path -LiteralPath $dst) { throw "目标已存在，拒绝覆盖：$dst" }
New-Item -ItemType Directory -Force -Path $dst | Out-Null
$xd = @(
  (Join-Path $src '.playwright-cli'),
  (Join-Path $src 'out'),
  (Join-Path $src 'output'),
  (Join-Path $src 'data'),
  (Join-Path $src '.cottontail-tmp'),
  (Join-Path $src 'build\desktop\acceptance-package'),
  (Join-Path $src 'build\desktop\app'),
  (Join-Path $src 'build\desktop\candidate'),
  (Join-Path $src 'build\desktop\products'),
  (Join-Path $src 'build\desktop\artifacts'),
  (Join-Path $src 'build\desktop\smokeData'),
  (Join-Path $src 'build\desktop\verify-stable-1zclwlo5xs6cg'),
  (Join-Path $src 'build\desktop\releaseIdentity'),
  (Join-Path $src 'build\desktop\licenseService'),
  (Join-Path $src 'build\desktop\nsis\payloadrjvNsV'),
  (Join-Path $src 'build\acceptance'),
  (Join-Path $src 'build\verification')
)
$xf = @(
  (Join-Path $src 'build\desktop\verify-stable.tar')
)
$args = @($src, $dst, '/E', '/SL', '/COPY:DAT', '/DCOPY:T', '/R:1', '/W:1', '/MT:16', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD') + $xd + @('/XF') + $xf
& robocopy.exe @args | Out-Null
$code = $LASTEXITCODE
if ($code -ge 8) { throw "robocopy 失败，退出码 $code" }
Write-Output "robocopy exit code: $code"
