param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("before", "interruptPreKill", "interruptPostKill", "afterRestart", "afterSkip", "final")]
  [string]$Phase
)

$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$ev = Join-Path $root "verification\evidence\v2-m5-final-retest-10-7-20261224"
$settingsPath = Join-Path $iso "acc\serverdata\settings.json"

$state = [ordered]@{
  phase = $Phase
  capturedAt = (Get-Date).ToString("o")
  settingsPath = $settingsPath
  settingsExists = Test-Path -LiteralPath $settingsPath
  settingsSha256 = $null
  tourStateRaw = $null
  tourState = $null
  homeDirectoryRaw = $null
  projectListRaw = $null
}

if ($state.settingsExists) {
  $state.settingsSha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $settingsPath).Hash
  $json = Get-Content -Raw -LiteralPath $settingsPath | ConvertFrom-Json
  $stores = $null
  if ($json.settings -and $json.settings.stores) {
    $stores = $json.settings.stores
  } elseif ($json.stores) {
    $stores = $json.stores
  }
  if ($stores) {
    $tourRaw = $stores.PSObject.Properties["evideo.tour.state.v1"]
    if ($tourRaw) {
      $state.tourStateRaw = [string]$tourRaw.Value
      try { $state.tourState = $state.tourStateRaw | ConvertFrom-Json } catch { }
    }
    $homeRaw = $stores.PSObject.Properties["evideo.home.directory.v1"]
    if ($homeRaw) { $state.homeDirectoryRaw = [string]$homeRaw.Value }
    $projectsRaw = $stores.PSObject.Properties["toonflow.projectList"]
    if ($projectsRaw) { $state.projectListRaw = [string]$projectsRaw.Value }
  }
}

$state | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath (Join-Path $ev "data\device-store-$Phase.json") -Encoding UTF8
$state | ConvertTo-Json -Depth 12
