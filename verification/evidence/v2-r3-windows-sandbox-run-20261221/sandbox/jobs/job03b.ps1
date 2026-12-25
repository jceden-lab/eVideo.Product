# job03 rev 2
Say 'JOB03 B: begin (rev2)'
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$preState = [ordered]@{ v1 = Test-Identity $v1 'v1'; v2 = Test-Identity $v2 'v2' }
Say "JOB03 pre-state: v1Ok=$($preState.v1.ok) v2Ok=$($preState.v2.ok)"
if ($preState.v1.ok) { Say 'JOB03 stopping leftover V1'; [void](Stop-App $v1) }
if ($preState.v2.ok) { Say 'JOB03 stopping leftover V2'; [void](Stop-App $v2) }
Start-Sleep -Seconds 2
Say 'JOB03 launching V1 startupLauncher'
Start-Process -FilePath (Join-Path $v1 'app\Resources\app\startupLauncher.exe') | Out-Null
$r1 = Wait-AppReady $v1 'v1' 240
Say "JOB03 V1 ready=$($r1.ready) elapsed=$($r1.elapsedSec) port=$($r1.runtime.port) pid=$($r1.runtime.pid)"
if (-not $r1.ready) { SaveJson '20-B1-both-running.json' ([ordered]@{ preState = $preState; v1Ready = $r1 }); throw 'V1 desktop not ready' }
Start-Sleep -Seconds 2
Say 'JOB03 launching V2 startupLauncher'
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$r2 = Wait-AppReady $v2 'v2' 240
Say "JOB03 V2 ready=$($r2.ready) elapsed=$($r2.elapsedSec) port=$($r2.runtime.port) pid=$($r2.runtime.pid)"
if (-not $r2.ready) { SaveJson '20-B1-both-running.json' ([ordered]@{ preState = $preState; v1Ready = $r1; v2Ready = $r2 }); throw 'V2 desktop not ready' }
Start-Sleep -Seconds 4
$left = Test-Identity $v1 'v1'
$right = Test-Identity $v2 'v2'
$listen = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in @($r1.runtime.port, $r2.runtime.port) } | Select-Object LocalAddress, LocalPort, OwningProcess)
$b1 = [ordered]@{
  preState = $preState; v1Ready = $r1; v2Ready = $r2; left = $left; right = $right
  v1Processes = @(Get-AppProcesses $v1); v2Processes = @(Get-AppProcesses $v2); listening = $listen
  bothIdentityOk = ($left.ok -and $right.ok); differentPorts = ($r1.runtime.port -ne $r2.runtime.port)
}
SaveJson '20-B1-both-running.json' $b1
Say "JOB03 B1 saved: v1IdentityOk=$($left.ok) profile=$($left.identity.json.data.profileId) version=$($left.identity.json.data.version) name=$($left.identity.json.data.productName); v2IdentityOk=$($right.ok) profile=$($right.identity.json.data.profileId) version=$($right.identity.json.data.version) name=$($right.identity.json.data.productName); ports=$($r1.runtime.port),$($r2.runtime.port); v1Procs=$($b1.v1Processes.Count) v2Procs=$($b1.v2Processes.Count)"

$seq = [ordered]@{}
Say 'JOB03 B2 stopping V1'
$seq.v1StoppedRemaining = @(Stop-App $v1)
Start-Sleep -Seconds 2
$seq.afterV1Stop_v1 = Test-Identity $v1 'v1'
$seq.afterV1Stop_v2 = Test-Identity $v2 'v2'
Say "JOB03 after V1 stop: v1Down=$(-not $seq.afterV1Stop_v1.ok) v2StillOk=$($seq.afterV1Stop_v2.ok)"
Say 'JOB03 relaunching V1'
Start-Process -FilePath (Join-Path $v1 'app\Resources\app\startupLauncher.exe') | Out-Null
$seq.v1Relaunch = Wait-AppReady $v1 'v1' 180
Start-Sleep -Seconds 3
$seq.afterV1Relaunch_v1 = Test-Identity $v1 'v1'
$seq.afterV1Relaunch_v2 = Test-Identity $v2 'v2'
Say "JOB03 after V1 relaunch: v1Ok=$($seq.afterV1Relaunch_v1.ok) v2Ok=$($seq.afterV1Relaunch_v2.ok) newV1Port=$($seq.v1Relaunch.runtime.port)"
Say 'JOB03 stopping V2'
$seq.v2StoppedRemaining = @(Stop-App $v2)
Start-Sleep -Seconds 2
$seq.afterV2Stop_v2 = Test-Identity $v2 'v2'
$seq.afterV2Stop_v1 = Test-Identity $v1 'v1'
Say "JOB03 after V2 stop: v2Down=$(-not $seq.afterV2Stop_v2.ok) v1StillOk=$($seq.afterV2Stop_v1.ok)"
Say 'JOB03 relaunching V2'
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$seq.v2Relaunch = Wait-AppReady $v2 'v2' 180
Start-Sleep -Seconds 3
$seq.afterV2Relaunch_v1 = Test-Identity $v1 'v1'
$seq.afterV2Relaunch_v2 = Test-Identity $v2 'v2'
$seq.v1Processes = @(Get-AppProcesses $v1)
$seq.v2Processes = @(Get-AppProcesses $v2)
SaveJson '21-B2-restart-sequence.json' $seq
Say "JOB03 B2 saved: finalV1Ok=$($seq.afterV2Relaunch_v1.ok) finalV2Ok=$($seq.afterV2Relaunch_v2.ok) v1Port=$($seq.afterV2Relaunch_v1.runtime.port) v2Port=$($seq.afterV2Relaunch_v2.runtime.port)"
Say 'JOB03 DONE'
