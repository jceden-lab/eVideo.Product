# Developer-machine acceptance. No reboot, firewall changes, package restore or Internet targets.
$ErrorActionPreference='Stop'
$root=(Get-Item -LiteralPath (Split-Path -Parent $PSScriptRoot)).FullName
$run=[guid]::NewGuid().ToString('D'); $out=Join-Path $root "out\runs\$run"; $dist=Join-Path $root 'dist'
New-Item -ItemType Directory -Path $out | Out-Null
$events=[Collections.Generic.List[string]]::new();$shellProc=$null;$pass=$false
function Note([string]$s){$events.Add($s);Write-Host $s}
function Must($ok,[string]$reason){if(!$ok){throw $reason}}
function Until([scriptblock]$check,[string]$reason,[int]$ms=9000){$sw=[Diagnostics.Stopwatch]::StartNew();do{if(& $check){return};Start-Sleep -Milliseconds 100}while($sw.ElapsedMilliseconds -lt $ms);throw $reason}
function LaunchShell {
 $i=[Diagnostics.ProcessStartInfo]::new();$i.FileName=Join-Path $dist 'EVideo.Desktop.exe';$i.UseShellExecute=$false;$i.WorkingDirectory=$dist;$i.Arguments="--acceptance-profile $run"
 # Test-only inherited environment: a healthy Runtime proves these Node options did not leak into it.
 $i.EnvironmentVariables['NODE_OPTIONS']='--invalid-evideo-test';$i.EnvironmentVariables['HTTP_PROXY']='http://127.0.0.1:1';$i.EnvironmentVariables['HTTPS_PROXY']='http://127.0.0.1:1'
 [Diagnostics.Process]::Start($i)
}
function Win($proc,[string]$state){Until {if($proc.HasExited){throw "desktop exited $($proc.ExitCode)"};$h=[WindowProbe]::Find($proc.Id);$h -ne [IntPtr]::Zero -and [WindowProbe]::Title($h) -eq "eVideo Local Alpha | $state"} "desktop state timeout: $state";[WindowProbe]::Find($proc.Id)}
function Child($proc){$rows=@(Get-CimInstance Win32_Process -Filter "ParentProcessId = $($proc.Id)" | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine.Contains((Join-Path $dist 'runtime.mts'))});Must ($rows.Count -eq 1) 'expected one owned Node runtime'; $owned=[Diagnostics.Process]::GetProcessById($rows[0].ProcessId);$null=$owned.Handle;return $owned}
function Sample($proc,$child){
 $rows=@(Get-NetTCPConnection -OwningProcess @($proc.Id,$child.Id) -ErrorAction SilentlyContinue)
 $ls=@($rows|Where-Object State -eq Listen);Must ($ls.Count -eq 1 -and $ls[0].OwningProcess -eq $child.Id -and $ls[0].LocalAddress -eq '127.0.0.1') 'socket bind policy'
 $outside=@($rows|Where-Object {$_.State -notin 'Listen','Bound' -and $_.RemoteAddress -notin '127.0.0.1','0.0.0.0','::','::1'});Must ($outside.Count -eq 0) 'non-loopback peer observed'
 Note "A05/A10 OS sample: shell=$($proc.Id) runtime=$($child.Id) listen=127.0.0.1:$($ls[0].LocalPort) nonLoopbackPeers=$($outside.Count)";[int]$ls[0].LocalPort
}
function Released([int]$port){$c=[Net.Sockets.TcpClient]::new();try{$c.Connect('127.0.0.1',$port);return $false}catch [Net.Sockets.SocketException]{return $true}finally{$c.Dispose()}}
try{
 & (Join-Path $PSScriptRoot 'build.ps1')
 $top=git -C $root rev-parse --show-toplevel;Must (([IO.Path]::GetFullPath($top)) -eq $root) 'not independent product root'
 $null=git -C (Split-Path -Parent $root) rev-parse --is-inside-work-tree 2>$null;Must ($LASTEXITCODE -eq 128) 'parent belongs to other Git worktree'
 foreach($name in @('.env','token.key','.local/a.sqlite','media/shot.png','runtime.log','dist/EVideo.Desktop.exe')){git -C $root check-ignore -q -- $name;Must ($LASTEXITCODE -eq 0) "ignore failure: $name"}
 Note "A01 root=$top commits=$(git -C $root rev-list --all --count) remotes=$(@(git -C $root remote).Count); ignore rules verified"
 $node=Join-Path $env:ProgramFiles 'nodejs\node.exe';$nr=& $node --test --test-reporter=spec (Join-Path $root 'tests\runtime.test.mjs') (Join-Path $root 'tests\offline.test.mjs') 2>&1;$rc=$LASTEXITCODE;$nr|ForEach-Object {Note $_.ToString()};Must ($rc -eq 0) 'runtime tests failed'
 $fixture=Join-Path $out 'storage-fixture';$sent=Join-Path $fixture 'outside';New-Item -ItemType Directory -Path $sent | Out-Null
 [IO.File]::WriteAllText((Join-Path $sent 'sentinel.txt'),'intact');New-Item -ItemType Junction -Path (Join-Path $fixture 'linkdir') -Target $sent|Out-Null;New-Item -ItemType HardLink -Path (Join-Path $fixture 'linked.txt') -Target (Join-Path $sent 'sentinel.txt')|Out-Null
 $csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe';$checks=Join-Path $out 'ContractChecks.exe'
 & $csc /nologo /target:exe /platform:x64 /codepage:65001 /warnaserror+ /r:System.Runtime.Serialization.dll /r:System.Net.Http.dll "/out:$checks" (Join-Path $root 'apps\desktop\Bridge.cs') (Join-Path $root 'apps\desktop\Profile.cs') (Join-Path $root 'tests\ContractChecks.cs');Must ($LASTEXITCODE -eq 0) 'test build'
 $cr=& $checks $fixture 2>&1;$rc=$LASTEXITCODE;$cr|ForEach-Object {Note $_.ToString()};Must ($rc -eq 0) 'contract/storage checks failed'
 if(!('WindowProbe' -as [type])){Add-Type -Path (Join-Path $root 'tests\WindowProbe.cs')}
 $shellProc=LaunchShell;$w=Win $shellProc Connected;Must ([WindowProbe]::IsWindowVisible($w)) 'real window not visible';$child=Child $shellProc;$port=Sample $shellProc $child
 Note "A02/A03 real WinForms visible HWND=$w, title=$([WindowProbe]::Title($w)), child live=True"
 Must ([WindowProbe]::Click($w,'诊断')) 'diagnostics control not found';$log=Join-Path $dist "acceptance-data\$run\diagnostics\lifecycle.log"
 Until {(Get-Content -LiteralPath $log -Raw).Contains('DiagnosticsOk')} 'diagnostics button did not complete';Note 'A04 real diagnostics button -> authenticated response -> DiagnosticsOk'
 $child.Kill();Must ($child.WaitForExit(4000)) 'crash injection did not exit';$w=Win $shellProc Disconnected;Must (Released $port) 'dead child listener still reachable';Note 'A03 runtime killed deliberately -> Disconnected, old listener released'
 Must ([WindowProbe]::Click($w,'重新连接')) 'restart control not found';$w=Win $shellProc Connected;$child=Child $shellProc;$port=Sample $shellProc $child
 Must ([WindowProbe]::Close($w)) 'window close dispatch failed';Must ($shellProc.WaitForExit(9000) -and $shellProc.ExitCode -eq 0) 'normal shell shutdown';$gone=$child.WaitForExit(4000);$refused=Released $port;Note "A11 observations: childExited=$gone code=$($child.ExitCode) oldPortRefused=$refused";Must ($gone -and $child.ExitCode -eq 0 -and $refused) 'runtime was not gracefully released';Note 'A11 real WM_CLOSE -> shell=0, runtime=0, old port refused'
 $shellProc.Dispose();$shellProc=LaunchShell;$w=Win $shellProc Connected;$child=Child $shellProc;$port=Sample $shellProc $child
 Note 'A12 same binary and same isolated profile reopened, fresh runtime connected';$shellProc.Kill();Must ($shellProc.WaitForExit(4000) -and $child.WaitForExit(5000) -and (Released $port)) 'parent-death cleanup';Note 'A11 abrupt shell death -> parent pipe EOF -> runtime exited and listener released'
 $lines=Get-Content -LiteralPath $log; $allowed='^[0-9T:.Z-]+ (ShellOpened|Starting|Connected|HealthFailed|RuntimeExited|StartFailed|Stopping|Stopped|ForceStopped|ShellClosed|DiagnosticsOk)$'
 Must (@($lines|Where-Object {$_ -notmatch $allowed}).Count -eq 0) 'logs contain data beyond timestamp and allowed event';Must (@($lines|Where-Object {$_ -match 'ForceStopped'}).Count -eq 0) 'normal shutdown unexpectedly forced'
 Note "A09 lifecycle log $($lines.Count) allowlisted lines; no free text, URL, header, token or content"; $pass=$true
} catch {Note ("FAIL: "+$_.Exception.Message);throw} finally {
 if($shellProc){if(!$shellProc.HasExited){$shellProc.Kill();$null=$shellProc.WaitForExit(4000)};$shellProc.Dispose()}
 $events|Set-Content -LiteralPath (Join-Path $out 'observations.txt') -Encoding utf8
 [ordered]@{run=$run;pass=$pass;timeUtc=[datetime]::UtcNow.ToString('o');machineClass='Windows development workstation';os=[Environment]::OSVersion.VersionString;exeSha256=if(Test-Path (Join-Path $dist 'EVideo.Desktop.exe')){(Get-FileHash (Join-Path $dist 'EVideo.Desktop.exe')).Hash};runtimeSha256=(Get-FileHash (Join-Path $root 'services\local-runtime\runtime.mts')).Hash;offlineSha256=(Get-FileHash (Join-Path $root 'services\local-runtime\offline.mts')).Hash} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $out 'run.json') -Encoding utf8
 Write-Host "Evidence: $out"
}
