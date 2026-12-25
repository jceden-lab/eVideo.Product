. 'C:\EVInput\scripts\guest-lib.ps1'
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
$last = Get-Content -LiteralPath $log -Tail 1 -Encoding UTF8
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$flag = 'no-window'
if ($w) {
  $root = Get-EvUiaElement $w.hwnd
  $condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
  $texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
  $joined = ($texts | ForEach-Object { $_.Current.Name }) -join ' '
  $flag = if ($joined -match '受限') { 'RESTRICTED' } else { 'AUTHORIZED(no-restricted-banner)' }
}
"STATE=$flag LASTLOG=$last"
