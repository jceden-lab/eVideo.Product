. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job31: use the WebView2 accessibility tree to clear both login fields and enter the
# (non-secret) account name. The password is never written to any script or file.
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
$root = Get-EvUiaElement $w.hwnd
$condEdit = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
$edits = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condEdit)
"edits=$($edits.Count)"
$userEdit = $null; $pwdEdit = $null
foreach ($e in $edits) {
  if ($e.Current.Name -eq '账号') { $userEdit = $e }
  elseif ($e.Current.Name -eq '密码') { $pwdEdit = $e }
}
if ($pwdEdit) { $ok = Set-EvUiaValue $pwdEdit ''; "password field cleared: $ok" }
if ($userEdit) { $ok = Set-EvUiaValue $userEdit 'evideo-aurora'; "username set: $ok"; "username readback=" + $userEdit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value }
Start-Sleep -Milliseconds 500
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
foreach ($b in $btns) { if ($b.Current.Name -in @('登录','稍后登录（仅浏览）')) { "button '$($b.Current.Name)' enabled=$($b.Current.IsEnabled) rect=$($b.Current.BoundingRectangle)" } }
