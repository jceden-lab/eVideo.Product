. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job42: post-restart evidence — real process environment of the running Desktop chain,
# visible UI text (authorised state, no login dialog), local credential file metadata, log scan.
$bun = Get-Process bun -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match 'eVideo' } | Select-Object -First 1
if ($bun) {
  "bun pid=$($bun.Id) title=$($bun.MainWindowTitle)"
  & 'C:\EVInput\scripts\guest-readProcessEnv.ps1' -ProcessId $bun.Id -OutFile 'C:\EVOutput\42-bun-process-env.json'
}
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if ($w) {
  $root = Get-EvUiaElement $w.hwnd
  $condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
  $texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
  "--- visible UI text nodes ($($texts.Count))"
  $out = @()
  foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
  ($out -join ' | ') | Write-Output
  $condEdit = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
  "visible edit fields: " + $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condEdit).Count
  $condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
  $btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
  "visible buttons: " + (($btns | ForEach-Object { $_.Current.Name }) -join ' | ')
}
"--- local credential file metadata"
Get-ChildItem "$env:LOCALAPPDATA\eVideoV2\data" -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName.Substring("$env:LOCALAPPDATA\eVideoV2\data".Length + 1)) $($_.Length) $($_.LastWriteTime.ToString('HH:mm:ss'))" }
"--- log files"
$logRoots = @("$env:LOCALAPPDATA\eVideoV2", "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app", "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\data")
foreach ($lr in $logRoots) {
  Get-ChildItem -LiteralPath $lr -Recurse -File -Include *.log -ErrorAction SilentlyContinue | ForEach-Object { "$($_.FullName) $($_.Length) $($_.LastWriteTime.ToString('HH:mm:ss'))" }
}
