Say 'JOB07 C2 hashes with apps closed + D project concurrency: begin'
$local = $env:LOCALAPPDATA
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir

# ---------- C2: data hashes with both apps stopped ----------
Say 'JOB07 stopping both apps for closed-state data hash'
[void](Stop-App $v1)
[void](Stop-App $v2)
Start-Sleep -Seconds 2
function FileEvidence2([string]$p) {
  $e = [ordered]@{ path = $p; exists = (Test-Path -LiteralPath $p); bytes = $null; sha256 = $null; createdUtc = $null; mtimeUtc = $null }
  if ($e.exists) {
    $i = Get-Item -LiteralPath $p
    $e.bytes = $i.Length
    $e.createdUtc = $i.CreationTimeUtc.ToString('o')
    $e.mtimeUtc = $i.LastWriteTimeUtc.ToString('o')
    if ($i.Length -le 4194304) { try { $e.sha256 = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() } catch { $e.sha256 = $null } }
  }
  return $e
}
$r1 = Join-Path $local 'local.evideo.desktop\data'
$r2p = Join-Path $local 'eVideoV2\data'
$r2n = Join-Path $local 'local.evideo.desktop.v2\data'
$closed = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  v1Dir = Get-DirListing $r1 -Hash
  v2ProtectedDir = Get-DirListing $r2p -Hash
  v2NamespaceDir = Get-DirListing $r2n -Hash
  v1Catalog = FileEvidence2 (Join-Path $r1 'localModelCatalog\modelCatalog.sqlite')
  v1CatalogWal = FileEvidence2 (Join-Path $r1 'localModelCatalog\modelCatalog.sqlite-wal')
  v1CatalogShm = FileEvidence2 (Join-Path $r1 'localModelCatalog\modelCatalog.sqlite-shm')
  v2Catalog = FileEvidence2 (Join-Path $r2p 'localModelCatalog\modelCatalog.sqlite')
  v2CatalogWal = FileEvidence2 (Join-Path $r2p 'localModelCatalog\modelCatalog.sqlite-wal')
  v2CatalogShm = FileEvidence2 (Join-Path $r2p 'localModelCatalog\modelCatalog.sqlite-shm')
  v1Profile = FileEvidence2 (Join-Path $r1 'user-profile.json')
  v2Profile = FileEvidence2 (Join-Path $r2p 'user-profile.json')
}
$closed.checks = [ordered]@{
  v1CatalogHashReadable = ($null -ne $closed.v1Catalog.sha256)
  v2CatalogHashReadable = ($null -ne $closed.v2Catalog.sha256)
  catalogsByteIdentical = ($closed.v1Catalog.sha256 -eq $closed.v2Catalog.sha256)
  profilesByteIdentical = ($closed.v1Profile.sha256 -eq $closed.v2Profile.sha256)
  v1CatalogSeparatePathFromV2 = ($closed.v1Catalog.path -ne $closed.v2Catalog.path)
  v1DirUnderV1NamespaceOnly = ($closed.v1Dir.path -like '*\local.evideo.desktop\data')
  v2ProtectedUnderEVideoV2Only = ($closed.v2ProtectedDir.path -like '*\eVideoV2\data')
}
SaveJson '32-C-data-hashes-apps-closed.json' $closed
Say ("C2 v1CatalogSha=" + $closed.v1Catalog.sha256 + " v2CatalogSha=" + $closed.v2Catalog.sha256 + " catalogsByteIdentical=" + $closed.checks.catalogsByteIdentical)
Say ("C2 v1ProfileSha=" + $closed.v1Profile.sha256 + " v2ProfileSha=" + $closed.v2Profile.sha256 + " profilesByteIdentical=" + $closed.checks.profilesByteIdentical)
Say ("C2 v1DirFiles=" + $closed.v1Dir.fileCount + " v2ProtectedFiles=" + $closed.v2ProtectedDir.fileCount + " v2NamespaceFiles=" + $closed.v2NamespaceDir.fileCount)

# ---------- relaunch both apps ----------
Say 'JOB07 relaunching V1'
Start-Process -FilePath (Join-Path $v1 'app\Resources\app\startupLauncher.exe') | Out-Null
$a1 = Wait-AppReady $v1 'v1' 240
Say "JOB07 V1 ready=$($a1.ready) port=$($a1.runtime.port) pid=$($a1.runtime.pid)"
Say 'JOB07 relaunching V2'
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$a2 = Wait-AppReady $v2 'v2' 240
Say "JOB07 V2 ready=$($a2.ready) port=$($a2.runtime.port) pid=$($a2.runtime.pid)"
if (-not ($a1.ready -and $a2.ready)) { SaveJson '33-D-runtime.json' ([ordered]@{ v1 = $a1; v2 = $a2 }); throw 'apps not ready for D' }
$portV1 = [int]$a1.runtime.port
$portV2 = [int]$a2.runtime.port
SaveJson '33-D-runtime.json' ([ordered]@{ v1 = $a1; v2 = $a2; portV1 = $portV1; portV2 = $portV2 })

# ---------- D ----------
$testRoot = 'C:\EVTest'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
$fixture = Join-Path $testRoot 'fixture-project'
$copy = Join-Path $testRoot 'project-r3-copy'
foreach ($d in @($fixture, $copy)) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
New-Item -ItemType Directory -Path $fixture -Force | Out-Null
$hdrV1 = @{ Origin = "http://127.0.0.1:$portV1"; 'x-toonflow-workspace' = '1' }
$hdrV2 = @{ Origin = "http://127.0.0.1:$portV2"; 'x-toonflow-workspace' = '1' }
$init = Invoke-Api 'POST' "http://127.0.0.1:$portV1/api/project/initialize" ('{"directory":"' + $fixture.Replace('\', '\\') + '"}') $hdrV1
$initRev = $null
if ($init.json -and $init.json.data -and $init.json.data.project) { $initRev = [int]$init.json.data.project.revision }
Say "JOB07 D: V1 initialize fixture status=$($init.status) code=$($init.json.code) revision=$initRev fileExists=$(Test-Path (Join-Path $fixture 'project.json'))"
if (Test-Path -LiteralPath (Join-Path $fixture 'project.json')) { Copy-Item -LiteralPath $fixture -Destination $copy -Recurse }
$d = [ordered]@{}
$d.portV1 = $portV1; $d.portV2 = $portV2
$d.initializeFixtureByV1 = $init
$d.fixtureRevision = $initRev
$d.copyPath = $copy
$d.copyProjectFileExists = (Test-Path -LiteralPath (Join-Path $copy 'project.json'))
$getUrlV1 = "http://127.0.0.1:$portV1/api/project/get?directory=" + [uri]::EscapeDataString($copy)
$getUrlV2 = "http://127.0.0.1:$portV2/api/project/get?directory=" + [uri]::EscapeDataString($copy)
$d.v1OpenCopy = Invoke-Api 'GET' $getUrlV1 $null $null
$d.v2OpenCopy = Invoke-Api 'GET' $getUrlV2 $null $null
$rev = 1
if ($null -ne $initRev) { $rev = $initRev }
$d.v2SequentialSave1 = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 sequential save by V2') $hdrV2
if ($d.v2SequentialSave1.json -and $d.v2SequentialSave1.status -eq 200 -and $d.v2SequentialSave1.json.data) { $rev = [int]$d.v2SequentialSave1.json.data.project.revision }
Say "JOB07 D baseline: v1Open=$($d.v1OpenCopy.status) v2Open=$($d.v2OpenCopy.status) v2Save=$($d.v2SequentialSave1.status) rev=$rev"

$holderSrc = @'
import { createHash } from "node:crypto";
import { realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dlopen, ptr } from "bun:ffi";
const [directory, readyFile, doneFile, holdMsRaw] = process.argv.slice(2);
const holdMs = Number(holdMsRaw ?? "15000");
let canonical = resolve(directory);
try { canonical = realpathSync(directory); } catch {}
const key = canonical.toLowerCase();
const digest = createHash("sha256").update(key, "utf8").digest("hex").slice(0, 32);
const name = `Local\\eVideoProject-${digest}`;
const kernel = dlopen(`${process.env.SystemRoot ?? "C:/Windows"}/System32/kernel32.dll`, {
  CreateMutexW: { args: ["ptr", "i32", "ptr"], returns: "ptr" },
  WaitForSingleObject: { args: ["ptr", "u32"], returns: "u32" },
  ReleaseMutex: { args: ["ptr"], returns: "i32" },
  CloseHandle: { args: ["ptr"], returns: "i32" },
});
const nameBytes = Buffer.from(`${name}\0`, "utf16le");
const handle = kernel.symbols.CreateMutexW(null, 0, ptr(nameBytes));
const wait = kernel.symbols.WaitForSingleObject(handle, 1500);
if (wait !== 0 && wait !== 0x80) {
  writeFileSync(readyFile + ".busy", `wait=${wait}`);
  kernel.symbols.CloseHandle(handle); kernel.close(); process.exit(3);
}
writeFileSync(readyFile, JSON.stringify({ name, pid: process.pid, canonical, wait }));
await Bun.sleep(holdMs);
kernel.symbols.ReleaseMutex(handle); kernel.symbols.CloseHandle(handle); kernel.close();
writeFileSync(doneFile, JSON.stringify({ name, pid: process.pid, releasedAt: new Date().toISOString() }));
console.log("HOLDER_DONE " + name);
'@
$holderTs = Join-Path $testRoot 'project-lock-holder.ts'
Set-Content -LiteralPath $holderTs -Value $holderSrc -Encoding UTF8
$v1Bun = Join-Path $v1 'app\bin\bun.exe'
$ready = Join-Path $testRoot 'holder.ready'
$doneF = Join-Path $testRoot 'holder.done'
foreach ($f in @($ready, $doneF, "$ready.busy")) { if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force } }
$holderOut = Join-Path $testRoot 'holder.stdout.log'
$holderErr = Join-Path $testRoot 'holder.stderr.log'
$d.holder = [ordered]@{ bun = $v1Bun; bunExists = (Test-Path -LiteralPath $v1Bun); bunSha256 = (Sha256 $v1Bun); script = $holderTs; scriptSha256 = (Sha256 $holderTs) }
$hp = Start-Process -FilePath $v1Bun -ArgumentList @('run', $holderTs, $copy, $ready, $doneF, '15000') -PassThru -WindowStyle Hidden -RedirectStandardOutput $holderOut -RedirectStandardError $holderErr
$d.holderProcessId = $hp.Id
$gotReady = Wait-File $ready 25000
$d.holderReady = $gotReady
if ($gotReady) { $d.holderReadyText = Get-Content -LiteralPath $ready -Raw }
Say "JOB07 D holder pid=$($hp.Id) ready=$gotReady text=$($d.holderReadyText)"
if ($gotReady) {
  $d.v2ReadDuringHold = Invoke-Api 'GET' $getUrlV2 $null $null
  $d.v2SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 concurrent save attempt by V2') $hdrV2
  $d.v1SaveDuringHold = Invoke-Api 'PUT' "http://127.0.0.1:$portV1/api/project/save" (Build-SaveBody $copy $rev 'R3 concurrent save attempt by V1') $hdrV1
  $d.v2ReadAfterBusy = Invoke-Api 'GET' $getUrlV2 $null $null
  Say "JOB07 D during hold: v2Read=$($d.v2ReadDuringHold.status) v2Save(status=$($d.v2SaveDuringHold.status),body=$($d.v2SaveDuringHold.bodyText)) v1Save(status=$($d.v1SaveDuringHold.status))"
}
$hpExited = $hp.WaitForExit(30000)
$d.holderExited = $hpExited
$d.holderExitCode = $null
if ($hpExited) { try { $d.holderExitCode = $hp.ExitCode } catch {} }
$d.holderDoneFileExists = (Test-Path -LiteralPath $doneF)
if ($d.holderDoneFileExists) { $d.holderDoneText = Get-Content -LiteralPath $doneF -Raw }
if (Test-Path -LiteralPath $holderOut) { $d.holderStdout = Get-Content -LiteralPath $holderOut -Raw }
if (Test-Path -LiteralPath $holderErr) { $d.holderStderr = Get-Content -LiteralPath $holderErr -Raw }
Say "JOB07 D holder exited=$hpExited code=$($d.holderExitCode) doneFileExists=$($d.holderDoneFileExists)"
$d.v2SaveAfterRelease = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $copy $rev 'R3 save after V1 holder released') $hdrV2
if ($d.v2SaveAfterRelease.json -and $d.v2SaveAfterRelease.status -eq 200 -and $d.v2SaveAfterRelease.json.data) { $rev = [int]$d.v2SaveAfterRelease.json.data.project.revision }
$d.v2ReopenAfterRelease = Invoke-Api 'GET' $getUrlV2 $null $null
$d.finalRevision = $rev
$busyCode = $null
if ($d.v2SaveDuringHold.json -and $d.v2SaveDuringHold.json.data) { $busyCode = $d.v2SaveDuringHold.json.data.code }
$d.verdict = [ordered]@{
  v1OpenedProject = ($d.v1OpenCopy.status -eq 200)
  v2ReadSameProject = ($d.v2OpenCopy.status -eq 200)
  v2SequentialSaveOk = ($d.v2SequentialSave1.status -eq 200)
  v2SaveBlockedWhileV1HolderActive = ($gotReady -and $d.v2SaveDuringHold.status -eq 409 -and $busyCode -eq 'PROJECT_BUSY')
  v1SaveAlsoBlockedWhileHolderActive = ($gotReady -and $d.v1SaveDuringHold.status -eq 409)
  holderExitedAndReleased = ($hpExited -and $d.holderDoneFileExists)
  v2SaveSucceededAfterRelease = ($d.v2SaveAfterRelease.status -eq 200)
  v2ReopenAfterReleaseOk = ($d.v2ReopenAfterRelease.status -eq 200)
}
SaveJson '40-D-project-concurrency.json' $d
foreach ($k in $d.verdict.GetEnumerator()) { Say ("D verdict " + $k.Key + " = " + $k.Value) }
Say 'JOB07 DONE'
