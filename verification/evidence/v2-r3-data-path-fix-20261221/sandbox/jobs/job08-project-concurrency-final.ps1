Say 'JOB08 D project concurrency (final run with workspace headers on GET): begin'
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$rt1 = Get-RuntimeInfo $v1
$rt2 = Get-RuntimeInfo $v2
$portV1 = [int]$rt1.port
$portV2 = [int]$rt2.port
Say "JOB08 runtime: v1 port=$portV1 pid=$($rt1.pid); v2 port=$portV2 pid=$($rt2.pid)"
$hdrV1 = @{ Origin = "http://127.0.0.1:$portV1"; 'x-toonflow-workspace' = '1' }
$hdrV2 = @{ Origin = "http://127.0.0.1:$portV2"; 'x-toonflow-workspace' = '1' }
$testRoot = 'C:\EVTest'
$fixture = Join-Path $testRoot 'fixture-project2'
$copy = Join-Path $testRoot 'project-r3-copy2'
foreach ($d in @($fixture, $copy)) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
New-Item -ItemType Directory -Path $fixture -Force | Out-Null
$init = Invoke-Api 'POST' "http://127.0.0.1:$portV1/api/project/initialize" ('{"directory":"' + $fixture.Replace('\', '\\') + '"}') $hdrV1
$initRev = $null
if ($init.json -and $init.json.data -and $init.json.data.project) { $initRev = [int]$init.json.data.project.revision }
Say "JOB08 V1 initialize fixture status=$($init.status) revision=$initRev"
Copy-Item -LiteralPath $fixture -Destination $copy -Recurse
$d = [ordered]@{}
$d.portV1 = $portV1; $d.portV2 = $portV2
$d.initializeFixtureByV1 = $init
$d.fixtureRevision = $initRev
$d.copyPath = $copy
$d.copyProjectFileExists = (Test-Path -LiteralPath (Join-Path $copy 'project.json'))
$getUrlV1 = "http://127.0.0.1:$portV1/api/project/get?directory=" + [uri]::EscapeDataString($copy)
$getUrlV2 = "http://127.0.0.1:$portV2/api/project/get?directory=" + [uri]::EscapeDataString($copy)
$d.v1OpenCopy = Invoke-Api 'GET' $getUrlV1 $null $hdrV1
$d.v2OpenCopy = Invoke-Api 'GET' $getUrlV2 $null $hdrV2
$rev = 1
if ($null -ne $initRev) { $rev = $initRev }
$d.v2SequentialSave1 = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 sequential save by V2') $hdrV2
if ($d.v2SequentialSave1.json -and $d.v2SequentialSave1.status -eq 200 -and $d.v2SequentialSave1.json.data) { $rev = [int]$d.v2SequentialSave1.json.data.project.revision }
Say "JOB08 baseline: v1Open=$($d.v1OpenCopy.status) v2Open=$($d.v2OpenCopy.status) v2Save=$($d.v2SequentialSave1.status) rev=$rev"
$holderTs = Join-Path $testRoot 'project-lock-holder.ts'
$v1Bun = Join-Path $v1 'app\bin\bun.exe'
$ready = Join-Path $testRoot 'holder2.ready'
$doneF = Join-Path $testRoot 'holder2.done'
foreach ($f in @($ready, $doneF, "$ready.busy")) { if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force } }
$holderOut = Join-Path $testRoot 'holder2.stdout.log'
$holderErr = Join-Path $testRoot 'holder2.stderr.log'
$d.holder = [ordered]@{ bun = $v1Bun; bunExists = (Test-Path -LiteralPath $v1Bun); bunSha256 = (Sha256 $v1Bun); script = $holderTs; scriptExists = (Test-Path -LiteralPath $holderTs); scriptSha256 = (Sha256 $holderTs) }
$hp = Start-Process -FilePath $v1Bun -ArgumentList @('run', $holderTs, $copy, $ready, $doneF, '12000') -PassThru -WindowStyle Hidden -RedirectStandardOutput $holderOut -RedirectStandardError $holderErr
$d.holderProcessId = $hp.Id
$gotReady = Wait-File $ready 25000
$d.holderReady = $gotReady
if ($gotReady) { $d.holderReadyText = Get-Content -LiteralPath $ready -Raw }
Say "JOB08 holder pid=$($hp.Id) ready=$gotReady text=$($d.holderReadyText)"
if ($gotReady) {
  $d.v2ReadDuringHold = Invoke-Api 'GET' $getUrlV2 $null $hdrV2
  $d.v2SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 concurrent save attempt by V2') $hdrV2
  $d.v1SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$portV1/api/project/save" (Build-SaveBody $copy $rev 'R3 concurrent save attempt by V1') $hdrV1
  $d.v2ReadAfterBusy = Invoke-Api 'GET' $getUrlV2 $null $hdrV2
  Say "JOB08 during hold: v2Read=$($d.v2ReadDuringHold.status) v2Save(status=$($d.v2SaveDuringHold.status),body=$($d.v2SaveDuringHold.bodyText)) v1Save(status=$($d.v1SaveDuringHold.status),body=$($d.v1SaveDuringHold.bodyText))"
}
$hpExited = $hp.WaitForExit(30000)
$d.holderExited = $hpExited
$d.holderExitCode = $null
if ($hpExited) { try { $d.holderExitCode = $hp.ExitCode } catch {} }
$d.holderDoneFileExists = (Test-Path -LiteralPath $doneF)
if ($d.holderDoneFileExists) { $d.holderDoneText = Get-Content -LiteralPath $doneF -Raw }
if (Test-Path -LiteralPath $holderOut) { $d.holderStdout = Get-Content -LiteralPath $holderOut -Raw }
if (Test-Path -LiteralPath $holderErr) { $d.holderStderr = Get-Content -LiteralPath $holderErr -Raw }
Say "JOB08 holder exited=$hpExited code=$($d.holderExitCode) doneFileExists=$($d.holderDoneFileExists)"
$d.v2SaveAfterRelease = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 save after V1 holder released') $hdrV2
if ($d.v2SaveAfterRelease.json -and $d.v2SaveAfterRelease.status -eq 200 -and $d.v2SaveAfterRelease.json.data) { $rev = [int]$d.v2SaveAfterRelease.json.data.project.revision }
$d.v2ReopenAfterRelease = Invoke-Api 'GET' $getUrlV2 $null $hdrV2
$d.finalRevision = $rev
$finalTitle = $null
if ($d.v2ReopenAfterRelease.json -and $d.v2ReopenAfterRelease.json.data -and $d.v2ReopenAfterRelease.json.data.project) { $finalTitle = $d.v2ReopenAfterRelease.json.data.project.story.title }
$d.finalTitle = $finalTitle
$busyCode = $null
if ($d.v2SaveDuringHold.json -and $d.v2SaveDuringHold.json.data) { $busyCode = $d.v2SaveDuringHold.json.data.code }
$readRevDuringHold = $null
if ($d.v2ReadDuringHold.json -and $d.v2ReadDuringHold.json.data) { $readRevDuringHold = [int]$d.v2ReadDuringHold.json.data.project.revision }
$d.verdict = [ordered]@{
  v1InitializedFixture = ($init.status -eq 200)
  copyIsSeparateInitializedProject = ($d.copyProjectFileExists -and ($copy -ne $fixture))
  v1OpenedProject = ($d.v1OpenCopy.status -eq 200 -and $d.v1OpenCopy.json.data.initialized -eq $true)
  v2ReadSameProject = ($d.v2OpenCopy.status -eq 200 -and $d.v2OpenCopy.json.data.initialized -eq $true)
  v2SequentialSaveOk = ($d.v2SequentialSave1.status -eq 200)
  v2ReadStillWorksDuringHold = ($d.v2ReadDuringHold.status -eq 200)
  v2SaveBlockedWhileV1HolderActive = ($gotReady -and $d.v2SaveDuringHold.status -eq 409 -and $busyCode -eq 'PROJECT_BUSY')
  v1SaveAlsoBlockedWhileHolderActive = ($gotReady -and $d.v1SaveDuringHold.status -eq 409)
  projectUnchangedByRejectedSaves = ($null -ne $readRevDuringHold -and ($d.v2ReadAfterBusy.status -eq 200) -and ([int]$d.v2ReadAfterBusy.json.data.project.revision -eq $readRevDuringHold))
  holderExitedAndReleased = ($hpExited -and $d.holderDoneFileExists)
  v2SaveSucceededAfterRelease = ($d.v2SaveAfterRelease.status -eq 200)
  v2ReopenAfterReleaseOk = ($d.v2ReopenAfterRelease.status -eq 200 -and $finalTitle -eq 'R3 save after V1 holder released')
}
SaveJson '40-D-project-concurrency.json' $d
foreach ($k in $d.verdict.GetEnumerator()) { Say ("D verdict " + $k.Key + " = " + $k.Value) }
Say ("JOB08 final revision=$rev finalTitle=$finalTitle")
Say 'JOB08 DONE'
