Say 'JOB06 C persistence after restart: begin'
$local = $env:LOCALAPPDATA
$v1Inst = Get-V1InstallDir
$v2Inst = Get-V2InstallDir
$testRoot = 'C:\EVTest'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null

function RuntimePort([string]$instDir) {
  $rt = Get-RuntimeInfo $instDir
  return [int]$rt.port
}

function AppHeaders([int]$port) {
  return @{ Origin = "http://127.0.0.1:$port"; 'x-toonflow-workspace' = '1' }
}

$portV1 = RuntimePort $v1Inst
$portV2 = RuntimePort $v2Inst
$h1 = AppHeaders $portV1
$h2 = AppHeaders $portV2
$projectV1 = Join-Path $testRoot 'persist-v1'
$projectV2 = Join-Path $testRoot 'persist-v2'
foreach ($d in @($projectV1, $projectV2)) {
  if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force }
  New-Item -ItemType Directory -Path $d -Force | Out-Null
}

$init1 = Invoke-Api 'POST' "http://127.0.0.1:$portV1/api/project/initialize" ('{"directory":"' + $projectV1.Replace('\', '\\') + '"}') $h1
$init2 = Invoke-Api 'POST' "http://127.0.0.1:$portV2/api/project/initialize" ('{"directory":"' + $projectV2.Replace('\', '\\') + '"}') $h2
$save1 = Invoke-Api 'PUT' "http://127.0.0.1:$portV1/api/project/save" (Build-SaveBody $projectV1 1 'R3 data path fix V1 persistence') $h1
$save2 = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/project/save" (Build-SaveBody $projectV2 1 'R3 data path fix V2 persistence') $h2
$settingsSave1 = Invoke-Api 'PUT' "http://127.0.0.1:$portV1/api/settings/save" '{"settings":{"helloCompleted":true,"acceptanceMarker":"data-path-fix-v1"}}' $h1
$settingsSave2 = Invoke-Api 'PUT' "http://127.0.0.1:$portV2/api/settings/save" '{"settings":{"helloCompleted":true,"acceptanceMarker":"data-path-fix-v2"}}' $h2
$settingsGet1 = Invoke-Api 'GET' "http://127.0.0.1:$portV1/api/settings/get" $null $h1
$settingsGet2 = Invoke-Api 'GET' "http://127.0.0.1:$portV2/api/settings/get" $null $h2
$projectGet1 = Invoke-Api 'GET' ("http://127.0.0.1:$portV1/api/project/get?directory=" + [uri]::EscapeDataString($projectV1)) $null $h1
$projectGet2 = Invoke-Api 'GET' ("http://127.0.0.1:$portV2/api/project/get?directory=" + [uri]::EscapeDataString($projectV2)) $null $h2

Say 'JOB06 stopping both apps for restart persistence check'
$stopV1 = @(Stop-App $v1Inst)
$stopV2 = @(Stop-App $v2Inst)
Start-Sleep -Seconds 2
Start-Process -FilePath (Join-Path $v1Inst 'app\Resources\app\startupLauncher.exe') | Out-Null
$ready1 = Wait-AppReady $v1Inst 'v1' 240
Start-Process -FilePath (Join-Path $v2Inst 'app\Resources\app\startupLauncher.exe') | Out-Null
$ready2 = Wait-AppReady $v2Inst 'v2' 240
if (-not ($ready1.ready -and $ready2.ready)) {
  SaveJson '34-C-persistence-after-restart.json' ([ordered]@{ ready1 = $ready1; ready2 = $ready2; stopV1 = $stopV1; stopV2 = $stopV2 })
  throw 'apps not ready after persistence restart'
}
$portV1After = [int]$ready1.runtime.port
$portV2After = [int]$ready2.runtime.port
$h1After = AppHeaders $portV1After
$h2After = AppHeaders $portV2After
$settingsAfter1 = Invoke-Api 'GET' "http://127.0.0.1:$portV1After/api/settings/get" $null $h1After
$settingsAfter2 = Invoke-Api 'GET' "http://127.0.0.1:$portV2After/api/settings/get" $null $h2After
$projectAfter1 = Invoke-Api 'GET' ("http://127.0.0.1:$portV1After/api/project/get?directory=" + [uri]::EscapeDataString($projectV1)) $null $h1After
$projectAfter2 = Invoke-Api 'GET' ("http://127.0.0.1:$portV2After/api/project/get?directory=" + [uri]::EscapeDataString($projectV2)) $null $h2After

function Marker([object]$response) {
  if ($response.json -and $response.json.data) { return [string]$response.json.data.acceptanceMarker }
  return $null
}
function ProjectTitle([object]$response) {
  if ($response.json -and $response.json.data -and $response.json.data.project -and $response.json.data.project.story) {
    return [string]$response.json.data.project.story.title
  }
  return $null
}

$v1Protected = Join-Path $local 'eVideo\data'
$v2Protected = Join-Path $local 'eVideoV2\data'
$v1SettingsFile = Join-Path $v1Inst 'data\settings.json'
$v2SettingsFile = Join-Path $v2Inst 'data\settings.json'
$checks = [ordered]@{
  v1SettingsSaveOk = ($settingsSave1.status -eq 200)
  v2SettingsSaveOk = ($settingsSave2.status -eq 200)
  v1SettingsMarkerBeforeRestart = ((Marker $settingsGet1) -eq 'data-path-fix-v1')
  v2SettingsMarkerBeforeRestart = ((Marker $settingsGet2) -eq 'data-path-fix-v2')
  v1SettingsMarkerAfterRestart = ((Marker $settingsAfter1) -eq 'data-path-fix-v1')
  v2SettingsMarkerAfterRestart = ((Marker $settingsAfter2) -eq 'data-path-fix-v2')
  v1ProjectTitleBeforeRestart = ((ProjectTitle $projectGet1) -eq 'R3 data path fix V1 persistence')
  v2ProjectTitleBeforeRestart = ((ProjectTitle $projectGet2) -eq 'R3 data path fix V2 persistence')
  v1ProjectTitleAfterRestart = ((ProjectTitle $projectAfter1) -eq 'R3 data path fix V1 persistence')
  v2ProjectTitleAfterRestart = ((ProjectTitle $projectAfter2) -eq 'R3 data path fix V2 persistence')
  v1SettingsFileInInstallData = (Test-Path -LiteralPath $v1SettingsFile)
  v2SettingsFileInInstallData = (Test-Path -LiteralPath $v2SettingsFile)
  v1ProfileStillInProtectedRoot = (Test-Path -LiteralPath (Join-Path $v1Protected 'user-profile.json'))
  v2ProfileStillInProtectedRoot = (Test-Path -LiteralPath (Join-Path $v2Protected 'user-profile.json'))
  v1CatalogStillInProtectedRoot = (Test-Path -LiteralPath (Join-Path $v1Protected 'localModelCatalog\modelCatalog.sqlite'))
  v2CatalogStillInProtectedRoot = (Test-Path -LiteralPath (Join-Path $v2Protected 'localModelCatalog\modelCatalog.sqlite'))
}
$result = [ordered]@{
  capturedAt = (Get-Date).ToString('o')
  beforeRestart = [ordered]@{ init1 = $init1; init2 = $init2; save1 = $save1; save2 = $save2; settingsSave1 = $settingsSave1; settingsSave2 = $settingsSave2; settingsGet1 = $settingsGet1; settingsGet2 = $settingsGet2; projectGet1 = $projectGet1; projectGet2 = $projectGet2 }
  stopV1Remaining = $stopV1
  stopV2Remaining = $stopV2
  afterRestart = [ordered]@{ ready1 = $ready1; ready2 = $ready2; settings1 = $settingsAfter1; settings2 = $settingsAfter2; project1 = $projectAfter1; project2 = $projectAfter2 }
  paths = [ordered]@{ v1Protected = $v1Protected; v2Protected = $v2Protected; v1Settings = $v1SettingsFile; v2Settings = $v2SettingsFile }
  checks = $checks
}
SaveJson '34-C-persistence-after-restart.json' $result
foreach ($k in $checks.GetEnumerator()) { Say ("persistence " + $k.Key + " = " + $k.Value) }
Say 'JOB06 DONE'
