Say 'JOB07 C2 closed-state hashes + prepare D holder: begin'
$local = $env:LOCALAPPDATA
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir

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

$v1Protected = Join-Path $local 'eVideo\data'
$v2Protected = Join-Path $local 'eVideoV2\data'
$v1Server = Join-Path $v1 'data'
$v2Server = Join-Path $v2 'data'
$v1OldNamespace = Join-Path $local 'local.evideo.desktop\data'
$v2OldNamespace = Join-Path $local 'local.evideo.desktop.v2\data'
$v1SettingsPath = Join-Path $v1Server 'settings.json'
$v2SettingsPath = Join-Path $v2Server 'settings.json'
$v1SettingsText = if (Test-Path -LiteralPath $v1SettingsPath) { Get-Content -LiteralPath $v1SettingsPath -Raw } else { '' }
$v2SettingsText = if (Test-Path -LiteralPath $v2SettingsPath) { Get-Content -LiteralPath $v2SettingsPath -Raw } else { '' }

$closed = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  v1ProtectedDir = Get-DirListing $v1Protected -Hash
  v2ProtectedDir = Get-DirListing $v2Protected -Hash
  v1ServerDataDir = Get-DirListing $v1Server -Hash -MaxFiles 120
  v2ServerDataDir = Get-DirListing $v2Server -Hash -MaxFiles 120
  v1OldNamespaceDir = Get-DirListing $v1OldNamespace -Hash
  v2OldNamespaceDir = Get-DirListing $v2OldNamespace -Hash
  v1Catalog = FileEvidence2 (Join-Path $v1Protected 'localModelCatalog\modelCatalog.sqlite')
  v1CatalogWal = FileEvidence2 (Join-Path $v1Protected 'localModelCatalog\modelCatalog.sqlite-wal')
  v1CatalogShm = FileEvidence2 (Join-Path $v1Protected 'localModelCatalog\modelCatalog.sqlite-shm')
  v2Catalog = FileEvidence2 (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite')
  v2CatalogWal = FileEvidence2 (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite-wal')
  v2CatalogShm = FileEvidence2 (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite-shm')
  v1Profile = FileEvidence2 (Join-Path $v1Protected 'user-profile.json')
  v2Profile = FileEvidence2 (Join-Path $v2Protected 'user-profile.json')
  v1Settings = FileEvidence2 $v1SettingsPath
  v2Settings = FileEvidence2 $v2SettingsPath
  v1SettingsHasMarker = ($v1SettingsText -match 'data-path-fix-v1')
  v2SettingsHasMarker = ($v2SettingsText -match 'data-path-fix-v2')
}
$closed.checks = [ordered]@{
  v1CatalogHashReadable = ($null -ne $closed.v1Catalog.sha256)
  v2CatalogHashReadable = ($null -ne $closed.v2Catalog.sha256)
  v1CatalogSeparatePathFromV2 = ($closed.v1Catalog.path -ne $closed.v2Catalog.path)
  v1ProfileSeparatePathFromV2 = ($closed.v1Profile.path -ne $closed.v2Profile.path)
  v1ProtectedUnderEVideoOnly = ($closed.v1ProtectedDir.path -like '*\eVideo\data')
  v2ProtectedUnderEVideoV2Only = ($closed.v2ProtectedDir.path -like '*\eVideoV2\data')
  v1ServerUnderInstallOnly = ($closed.v1ServerDataDir.path -like '*\local.evideo.desktop\stable\data')
  v2ServerUnderInstallOnly = ($closed.v2ServerDataDir.path -like '*\local.evideo.desktop.v2\stable\data')
  v1OldNamespaceAbsent = (-not $closed.v1OldNamespaceDir.exists)
  v2OldNamespaceAbsent = (-not $closed.v2OldNamespaceDir.exists)
  v1SettingsMarkerPersisted = $closed.v1SettingsHasMarker
  v2SettingsMarkerPersisted = $closed.v2SettingsHasMarker
}
SaveJson '32-C-data-hashes-apps-closed.json' $closed
foreach ($k in $closed.checks.GetEnumerator()) { Say ("C2 check " + $k.Key + " = " + $k.Value) }
Say ("C2 v1CatalogSha=" + $closed.v1Catalog.sha256 + " v2CatalogSha=" + $closed.v2Catalog.sha256)
Say ("C2 v1ProfileSha=" + $closed.v1Profile.sha256 + " v2ProfileSha=" + $closed.v2Profile.sha256)

Say 'JOB07 relaunching V1'
Start-Process -FilePath (Join-Path $v1 'app\Resources\app\startupLauncher.exe') | Out-Null
$a1 = Wait-AppReady $v1 'v1' 240
Say "JOB07 V1 ready=$($a1.ready) port=$($a1.runtime.port) pid=$($a1.runtime.pid)"
Say 'JOB07 relaunching V2'
Start-Process -FilePath (Join-Path $v2 'app\Resources\app\startupLauncher.exe') | Out-Null
$a2 = Wait-AppReady $v2 'v2' 240
Say "JOB07 V2 ready=$($a2.ready) port=$($a2.runtime.port) pid=$($a2.runtime.pid)"
if (-not ($a1.ready -and $a2.ready)) {
  SaveJson '33-D-runtime.json' ([ordered]@{ v1 = $a1; v2 = $a2 })
  throw 'apps not ready for D'
}
SaveJson '33-D-runtime.json' ([ordered]@{ v1 = $a1; v2 = $a2; portV1 = [int]$a1.runtime.port; portV2 = [int]$a2.runtime.port })

$testRoot = 'C:\EVTest'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
$holderSrc = @'
import { createHash } from "node:crypto";
import { realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dlopen, ptr } from "bun:ffi";
const [directory, readyFile, doneFile, holdMsRaw] = process.argv.slice(2);
const holdMs = Number(holdMsRaw ?? "12000");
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
Say ("JOB07 holder script ready sha256=" + (Sha256 $holderTs))
Say 'JOB07 DONE'
