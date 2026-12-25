#requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateSet('Inspect','Prepare')][string]$Mode = 'Inspect',
    [string]$Materials,
    [string]$InstallRoot, [string]$DataDirectory,
    [string]$LocalAppDataRoot = [Environment]::GetFolderPath('LocalApplicationData'),
    [string]$ReleaseIdentitySnapshot,
    [switch]$Json
)
# Offline companion for eVideo Windows x64. No network, process launch, registry or PATH writes.
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$webInstallerSha = '45769d66809a9652050f8a91ab5329881b65cc4123fe7c733841deefbef91bf6'
$bunZip = 'cd2c0fccc78f3ede1f50ca827a15f063eda13d4d150a3d0674f4f6e323d864a5'
$bunExe = 'cb1d8e6564e655e49d30cead359750a1cbbd12f42651caa4b62244d7bd93c244'
$tools = @(
    @{Name='ffmpeg'; Archive='8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77'; Binary='04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00'; Size=82797568},
    @{Name='ffprobe'; Archive='f309e6223ad89d2fe54bccd420a7709b66fd27540674e92309578ed491a43c8d'; Binary='3a7e2dc003dc2cd1472827e4c7c4f056ae1ae0ae7c5bbc580c99b49827351ba4'; Size=82668032}
)
function PlainPath([string]$p) {
    if ($p -notmatch '^[a-zA-Z]:[\\/]' -or $p.Substring(2) -match '[:*?"<>|\x00-\x1f]' -or $p -match '(^|[\\/])\.\.?(?:[\\/]|$)') { throw "需要本机绝对路径，不支持 UNC、设备路径或父级跳转：$p" }
    $full = [IO.Path]::GetFullPath($p); if ($full.Length -le 3) { throw '不能选择磁盘根目录。' }
    for ($part=$full; $part; $part=[IO.Path]::GetDirectoryName($part)) {
        try { $attr=[IO.File]::GetAttributes($part); if ($attr -band [IO.FileAttributes]::ReparsePoint) { throw "拒绝链接或重解析点：$part" } }
        catch [IO.FileNotFoundException] {} catch [IO.DirectoryNotFoundException] {}
    }
    return $full
}
function Matches([string]$p,[string]$digest) {
    $p=PlainPath $p
    return ([IO.File]::Exists($p) -and (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -eq $digest)
}
function RequireFile([string]$p,[string]$digest) { if (!(Matches $p $digest)) { throw "物料缺失或 SHA-256 不符：$p" } }
function CheckDestination([string]$p,[string]$digest) {
    $p=PlainPath $p
    if ([IO.Directory]::Exists($p) -or ([IO.File]::Exists($p) -and !(Matches $p $digest))) { throw "目标已存在且不匹配；不覆盖或删除：$p" }
}
function TempName([string]$dir) { Join-Path $dir ('.evideoPrep'+[Guid]::NewGuid().ToString('N')) }
function RemoveOwnFile([string]$p) { if ($p -and [IO.File]::Exists($p)) { [IO.File]::Delete((PlainPath $p)) } }
function ExpandTool($tool,[string]$dest) {
    $source=Join-Path $Materials ($tool.Name+'-win32-x64.gz'); $inputFile=[IO.File]::OpenRead($source)
    try {
        $gzip=New-Object IO.Compression.GZipStream($inputFile,[IO.Compression.CompressionMode]::Decompress)
        try { $output=[IO.File]::Open($dest,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
            try { $buf=New-Object byte[] 131072; $size=0; while (($n=$gzip.Read($buf,0,$buf.Length)) -gt 0) { $size+=$n; if ($size -gt $tool.Size) { throw '解压大小超限。' }; $output.Write($buf,0,$n) }; if ($size -ne $tool.Size) { throw '解压大小不符。' } } finally { $output.Dispose() }
        } finally { $gzip.Dispose() }
    } finally { $inputFile.Dispose() }
    RequireFile $dest $tool.Binary
}
function GetWebViewVersion {
    $versions=@(); $sub='SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    foreach ($h in 'CurrentUser','LocalMachine') { foreach ($v in 'Registry32','Registry64') {
        $base=[Microsoft.Win32.RegistryKey]::OpenBaseKey($h,$v)
        try { $key=$base.OpenSubKey($sub); if($key){ try { $ver=$null;if([version]::TryParse([string]$key.GetValue('pv'),[ref]$ver)){ $versions+=$ver } } finally {$key.Dispose()} } } finally {$base.Dispose()}
    }}
    $versions | Sort-Object -Descending | Select-Object -First 1
}
# V1 无参数兼容默认值；与 packages/assets/productProfile.ts 的 V1 字段一致，由独立验收静态护栏校验。
$installIdentifier = 'local.evideo.desktop'
$channel = 'stable'
$installManifestFileName = 'eVideo.ini'
$runtimeCacheNamespace = 'local.evideo.desktop'
$installDataDirectoryName = 'data'
$userDataDirectoryName = 'eVideo'
$profileId = 'v1'
# R3-A 身份传递契约：显式传入冻结构建身份快照时只消费快照字段，不推断 Profile。
if ($ReleaseIdentitySnapshot) {
    $snapshotPath = PlainPath $ReleaseIdentitySnapshot
    if (![IO.File]::Exists($snapshotPath)) { throw "构建身份快照不存在：$snapshotPath" }
    $snapshot = Get-Content -LiteralPath $snapshotPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($null -eq $snapshot -or $snapshot.schemaVersion -ne 1 -or $null -eq $snapshot.identity) { throw '构建身份快照结构无效。' }
    $identity = $snapshot.identity
    if ($identity.installIdentifier -notmatch '^[a-z][a-z0-9]*(\.[a-z0-9]+)+$' -or $identity.channel -notmatch '^[a-z][a-z0-9-]*$' -or
        [string]::IsNullOrWhiteSpace($identity.installManifestFileName) -or [string]::IsNullOrWhiteSpace($identity.runtimeCacheNamespace) -or
        [string]::IsNullOrWhiteSpace($identity.installDataDirectoryName) -or $identity.userDataDirectoryName -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$') { throw '构建身份快照字段无效。' }
    $installIdentifier = [string]$identity.installIdentifier
    $channel = [string]$identity.channel
    $installManifestFileName = [string]$identity.installManifestFileName
    $runtimeCacheNamespace = [string]$identity.runtimeCacheNamespace
    $installDataDirectoryName = [string]$identity.installDataDirectoryName
    $userDataDirectoryName = [string]$identity.userDataDirectoryName
    $profileId = [string]$identity.profileId
}
try {
    $nativeArch=Get-ItemPropertyValue 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' -Name PROCESSOR_ARCHITECTURE -ErrorAction SilentlyContinue
    if ($nativeArch -ne 'AMD64' -or $env:OS -ne 'Windows_NT' -or ![Environment]::Is64BitProcess -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw '请在原生 Windows x64 的 64 位 PowerShell 中运行。' }
    if (!$Materials){$Materials=Join-Path $PSScriptRoot 'materials'}
    $registered=Get-ItemPropertyValue ('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\' + $installIdentifier + '.' + $channel) -Name eVideoInstallDirectory -ErrorAction SilentlyContinue
    if (!$InstallRoot){if($registered){$InstallRoot=$registered}else{$InstallRoot=Join-Path $LocalAppDataRoot ($installIdentifier + '\' + $channel)}}
    $InstallRoot=PlainPath $InstallRoot; $defaultData=Join-Path $InstallRoot $installDataDirectoryName
    if (!$DataDirectory){if($env:TOONFLOW_DATA_DIR){if($Mode -eq 'Prepare'){throw '存在数据目录覆盖；请用 -DataDirectory 明确指定其目标。'};$DataDirectory=$env:TOONFLOW_DATA_DIR}else{$DataDirectory=$defaultData}}
    $DataDirectory=PlainPath $DataDirectory; $bin=PlainPath (Join-Path $DataDirectory 'ffmpeg\win32-x64')
    if ($profileId -eq 'v2') {
        $v2ProtectedRoot = PlainPath (Join-Path $LocalAppDataRoot $userDataDirectoryName)
        if ($DataDirectory -ieq $v2ProtectedRoot -or $DataDirectory.StartsWith($v2ProtectedRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) { throw 'TOONFLOW_DATA_DIR 不得覆盖 V2 受保护根目录。' }
    }
    $cache=PlainPath (Join-Path $LocalAppDataRoot ($runtimeCacheNamespace + '\runtime\bun\1.4.4\windowsx64'))
    $zip=Join-Path $cache 'bun.zip'; $installedBun=Join-Path $InstallRoot 'app\bin\bun.exe'; $settings=PlainPath (Join-Path $DataDirectory 'settings.json'); $ffMode='auto'
    if ([IO.File]::Exists($settings)) { $cfg=Get-Content -LiteralPath $settings -Raw -Encoding UTF8 | ConvertFrom-Json; if($cfg -and $cfg.PSObject.Properties['settings'] -and $cfg.settings -and $cfg.settings.PSObject.Properties['ffmpeg'] -and $cfg.settings.ffmpeg -and $cfg.settings.ffmpeg.PSObject.Properties['mode'] -and $cfg.settings.ffmpeg.mode -in @('system','download')){$ffMode=$cfg.settings.ffmpeg.mode} }
    $wv=GetWebViewVersion; $webReady=$null -ne $wv -and $wv -ge [version]'120.0.0.0'; $webInstaller=PlainPath (Join-Path $Materials 'MicrosoftEdgeWebView2RuntimeInstallerX64.exe'); $hasWebKit=Matches $webInstaller $webInstallerSha
    if ($Mode -eq 'Prepare') {
        if ([IO.Directory]::Exists((Join-Path $InstallRoot 'app'))) {
            $ini=PlainPath (Join-Path $InstallRoot $installManifestFileName); if (![IO.File]::Exists($ini) -or !((Get-Content -LiteralPath $ini) -match ('^\s*identifier\s*=\s*' + [regex]::Escape($installIdentifier) + '\s*$'))) { throw '目标已有 app 但没有 eVideo 安装标识。未写入。' }
        }
        if (([IO.File]::Exists($webInstaller) -and !$hasWebKit) -or (!$webReady -and !$hasWebKit)) { throw 'WebView2 离线安装器缺失或不匹配。请取得已核准的 x64 完整安装器，不要使用在线引导器。' }
        $Materials=PlainPath $Materials; $kitZip=Join-Path $Materials 'bun-windows-x64-1.4.4.zip'
        # Complete preflight before publishing anything. Mismatching user files are never replaced.
        $hasCache=(Matches $zip $bunZip) -or (Matches (Join-Path $cache 'bun.exe') $bunExe)
        if(!$hasCache){RequireFile $kitZip $bunZip; CheckDestination $zip $bunZip}
        foreach($tool in $tools){RequireFile (Join-Path $Materials ($tool.Name+'-win32-x64.gz')) $tool.Archive; CheckDestination (Join-Path $bin ($tool.Name+'.exe')) $tool.Binary}
        $notices=@{'win32-x64.LICENSE'='8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903';'win32-x64.README'='a636a7183c58006351acbaf35303c0ed85c6e1320fd4e80de453ba6157de6311'}
        foreach($n in $notices.Keys){RequireFile (Join-Path $Materials $n) $notices[$n]; CheckDestination (Join-Path $bin $n) $notices[$n]}
        if ($ffMode -eq 'system'){throw '当前明确选择了 system 模式。私有工具不会被使用；请先由用户确认改选 auto/download，本工具不改用户设置。'}
        $missing=@($tools | Where-Object {!(Matches (Join-Path $bin ($_.Name+'.exe')) $_.Binary)})
        $missingNotices=@($notices.Keys | Where-Object {!(Matches (Join-Path $bin $_) $notices[$_])})
        if ($missing.Count -or $missingNotices.Count) {
            $parent=[IO.Path]::GetDirectoryName($bin);[void][IO.Directory]::CreateDirectory($parent);$stage=TempName $parent;[void][IO.Directory]::CreateDirectory($stage)
            $leaves=@($missing | ForEach-Object {$_.Name+'.exe'}) + @($missingNotices)
            try {
                foreach($tool in $missing){ExpandTool $tool (Join-Path $stage ($tool.Name+'.exe'))}
                foreach($n in $missingNotices){$dest=Join-Path $stage $n;[IO.File]::Copy((Join-Path $Materials $n),$dest,$false);RequireFile $dest $notices[$n]}
                if (![IO.Directory]::Exists($bin)){[IO.Directory]::Move($stage,$bin)}else{foreach($leaf in $leaves){[IO.File]::Move((Join-Path $stage $leaf),(Join-Path $bin $leaf))}}
            } finally {if([IO.Directory]::Exists($stage)){foreach($leaf in $leaves){RemoveOwnFile (Join-Path $stage $leaf)};[IO.Directory]::Delete((PlainPath $stage),$false)}}
        }
        if (!$hasCache){[void][IO.Directory]::CreateDirectory($cache);$tmp=TempName $cache;try{[IO.File]::Copy($kitZip,$tmp,$false);RequireFile $tmp $bunZip;[IO.File]::Move($tmp,$zip)}finally{RemoveOwnFile $tmp}}
    }
    $net=Get-ItemPropertyValue 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' -Name Release -ErrorAction SilentlyContinue
    $result=[ordered]@{Operation=$Mode;InstallRoot=$InstallRoot;DataDirectory=$DataDirectory;PrivateMediaPath=$bin;MediaMode=$ffMode;BunInstalledPinned=(Matches $installedBun $bunExe);BunCachePinned=((Matches $zip $bunZip) -or (Matches (Join-Path $cache 'bun.exe') $bunExe));WebView2OfflineInstallerPinned=$hasWebKit;WebView2Registration=[string]$wv;WebView2Registered120OrLater=$webReady;DotNetFrameworkRelease=$net;Framework48Baseline=([int]$net -ge 528040)}
    foreach($tool in $tools){$leaf=$tool.Name+'.exe';$result[($tool.Name+'PrivatePinned')]=Matches (Join-Path $bin $leaf) $tool.Binary;$result[($tool.Name+'OnPath')]=[bool](Get-Command $leaf -CommandType Application -ErrorAction SilentlyContinue)}
    $result['PrivateMediaPrepared']=($result.ffmpegPrivatePinned -and $result.ffprobePrivatePinned -and $ffMode -ne 'system');$result['OsAndCachePrepared']=($result.BunCachePinned -and $result.WebView2Registered120OrLater -and $result.Framework48Baseline);$result['WebView2NeedsSeparateInstall']=!$webReady;$result['ReleaseGate']='HOLD: registration and file integrity are not native renderer, isolation or install acceptance.'
    if($Json){[pscustomobject]$result | ConvertTo-Json}else{[pscustomobject]$result | Format-List};exit 0
} catch { [Console]::Error.WriteLine($_.Exception.Message);exit 1 }
