$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$ev = Join-Path $root "verification\evidence\v2-m5-final-retest-10-7-20261224"

function Read-Json([string]$name) {
  Get-Content -Raw -LiteralPath (Join-Path $ev "data\$name") | ConvertFrom-Json
}

$build = Read-Json "build-baseline.json"
$pre = Read-Json "device-store-interruptPreKill.json"
$postKill = Read-Json "device-store-interruptPostKill.json"
$afterRestart = Read-Json "device-store-afterRestart.json"
$afterSkip = Read-Json "device-store-afterSkip.json"
$final = Read-Json "device-store-final.json"
$kill = Read-Json "abnormal-termination.json"
$startFirst = Get-Content -Raw -LiteralPath (Join-Path $ev "logs\start-first.json") | ConvertFrom-Json
$startResume = Get-Content -Raw -LiteralPath (Join-Path $ev "logs\start-resume.json") | ConvertFrom-Json
$reuse = Read-Json "license-credential-reuse.json"

$preHome = $pre.tourState.campaigns.home
$postKillHome = $postKill.tourState.campaigns.home
$restartHome = $afterRestart.tourState.campaigns.home
$skipHome = $afterSkip.tourState.campaigns.home
$finalHome = $final.tourState.campaigns.home

$shots = @(Get-ChildItem -LiteralPath (Join-Path $ev "screenshots") -Filter "*.png" | Sort-Object Name | ForEach-Object {
  [ordered]@{
    file = "screenshots/$($_.Name)"
    bytes = $_.Length
    sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash
  }
})

$environment = [ordered]@{
  task = "EVIDEO-V2-M5-FINAL-RETEST-10-7"
  date = "2026-12-24 (Asia/Shanghai)"
  machine = "开发机 — Windows 11 专业版 10.0.26300 x64"
  repo = $root
  branch = "V1.0.0.0_dev"
  head = "aeab5405adaf485846fe57a980b515734db00d8e"
  build = [ordered]@{
    source = "第二轮 2026-12-23 23:38:14 的既有 dev 构建，本轮未重建"
    launcher = $build.path
    launcherLastWriteTimeUtc = $build.lastWriteTimeUtc
    launcherSha256 = $build.sha256
  }
  isolation = [ordered]@{
    root = $iso
    serverData = "$iso\acc\serverdata"
    webview2 = "$iso\acc\webview2"
    localAppData = "$iso\acc\localappdata"
    temp = "$iso\acc\temp"
    freshTourState = "启动前 settings.json 不存在（device-store-before.json: settingsExists=false）"
    license = "只读复用既有 U5-L2 合成设备凭据到全新 localappdata；原文件未改（license-credential-reuse.json identical=true）；既有回环 internal-test 服务 127.0.0.1:8092（PID 9544，原本就在运行）"
    syntheticInputsOnly = $true
    realUserProjectOpened = $false
  }
  ports = [ordered]@{
    firstLaunch = 59900
    restart = 51488
  }
  processes = [ordered]@{
    firstLauncherPid = $startFirst.launcherPid
    resumeLauncherPid = $startResume.launcherPid
  }
  priorEvidence = [ordered]@{
    retestManifestVerified = $true
    closureManifestVerified = $true
    modifiedByThisRound = $false
  }
}
$environment | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $ev "data\environment.json") -Encoding UTF8

$case = [ordered]@{
  id = "10.7"
  status = "PASS"
  title = "导览在中途异常中断后，重新启动应用恢复到原来的导览步骤"
  method = "真实 Windows 桌面 UI（CUA 可访问树 + 截图 + 隔离 settings.json 只读核对）"
  campaign = [ordered]@{
    id = $preHome.id
    revision = $preHome.revision
  }
  beforeInterrupt = [ordered]@{
    capturedAt = $pre.capturedAt
    uiStep = "2 / 4"
    title = "先选择项目文件夹"
    stepId = $preHome.progress.stepId
    stepIndex = $preHome.progress.stepIndex
    targetAnchor = '[data-tour="home-project-picker"]'
    targetVisible = $true
    completedRevision = $preHome.completedRevision
    skippedRevision = $preHome.skippedRevision
    autoShownRevision = $preHome.autoShownRevision
    progressUpdatedAtMs = $preHome.progress.updatedAt
  }
  abnormalTermination = [ordered]@{
    method = $kill.method
    startedAt = $kill.startedAt
    finishedAt = $kill.finishedAt
    taskkillExitCode = $kill.taskkillExitCode
    settingsSha256BeforeKill = $pre.settingsSha256
    settingsSha256AfterKill = $postKill.settingsSha256
    stateUnchangedAcrossKill = ($pre.settingsSha256 -eq $postKill.settingsSha256)
    completedRevisionAfterKill = $postKillHome.completedRevision
    skippedRevisionAfterKill = $postKillHome.skippedRevision
    progressAfterKill = $postKillHome.progress
  }
  afterRestart = [ordered]@{
    capturedAt = $afterRestart.capturedAt
    port = 51488
    uiStep = "2 / 4"
    title = "先选择项目文件夹"
    stepId = $restartHome.progress.stepId
    stepIndex = $restartHome.progress.stepIndex
    targetVisible = $true
    resumedToOriginalStep = ($restartHome.progress.stepId -eq $preHome.progress.stepId -and $restartHome.progress.stepIndex -eq $preHome.progress.stepIndex)
    completedRevision = $restartHome.completedRevision
    skippedRevision = $restartHome.skippedRevision
    autoShownRevision = $restartHome.autoShownRevision
    progress = $restartHome.progress
    noWrongCompletionOrSkip = ($restartHome.completedRevision -eq 0 -and $restartHome.skippedRevision -eq 0)
  }
  interactionLock = [ordered]@{
    establishedBeforeInterrupt = $true
    establishedAfterRestart = $true
    evidenceWhileLocked = "可访问树仅暴露导览对话框与气泡按钮；高亮项目选择按钮坐标点击 0.9s 后仍停留 2/4，未出现系统文件夹选择窗口"
    releasedByUserSkip = $true
    evidenceAfterRelease = "跳过本次导览后对话框/遮罩消失，首页完整控件回到可访问树；点击侧栏「项目」进入项目页，再点「首页」返回，均正常"
    afterSkip = [ordered]@{
      completedRevision = $skipHome.completedRevision
      skippedRevision = $skipHome.skippedRevision
      progress = $skipHome.progress
    }
    final = [ordered]@{
      completedRevision = $finalHome.completedRevision
      skippedRevision = $finalHome.skippedRevision
      progress = $finalHome.progress
    }
  }
  fallback = [ordered]@{
    triggered = $false
    note = "重启后目标锚点可见，按原步骤恢复；未触发目标不可见的安全回退规则"
  }
  screenshots = $shots
}
$case | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath (Join-Path $ev "data\case-result.json") -Encoding UTF8

$case | ConvertTo-Json -Depth 12
