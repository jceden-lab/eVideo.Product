$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$dest=Join-Path $root 'dist'
if(!(Test-Path -LiteralPath $dest)){New-Item -ItemType Directory -Path $dest | Out-Null}
if((Get-Item -LiteralPath $dest -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'dist must be a regular directory'}
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$node=Join-Path $env:ProgramFiles 'nodejs\node.exe'
if(!(Test-Path -LiteralPath $csc) -or !(Test-Path -LiteralPath $node)){throw 'Missing x64 .NET Framework compiler or Program Files Node.js'}
$version= & $node --version
if($LASTEXITCODE -ne 0 -or $version -notmatch '^v24\.') {throw 'A baseline requires Node.js 24.x'}
$files=@(Get-ChildItem -LiteralPath (Join-Path $root 'apps\desktop') -Filter '*.cs' -File | Sort-Object Name | ForEach-Object FullName)
& $csc /nologo /target:winexe /platform:x64 /optimize+ /utf8output /codepage:65001 /warn:4 /warnaserror+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Net.Http.dll /r:System.Runtime.Serialization.dll "/out:$dest\EVideo.Desktop.exe" $files
if($LASTEXITCODE -ne 0){throw 'Desktop compile failed'}
Copy-Item -LiteralPath (Join-Path $root 'services\local-runtime\runtime.mts') -Destination (Join-Path $dest 'runtime.mts') -Force
Copy-Item -LiteralPath (Join-Path $root 'services\local-runtime\offline.mts') -Destination (Join-Path $dest 'offline.mts') -Force
Write-Output "Built $dest\EVideo.Desktop.exe ($version, x64, offline)"
