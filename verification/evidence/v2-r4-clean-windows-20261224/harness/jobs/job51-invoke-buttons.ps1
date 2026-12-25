. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job51: invoke a sequence of named buttons (one name per line in next-buttons.txt).
$names = [IO.File]::ReadAllLines('C:\EVInput\scripts\jobs\next-buttons.txt', [Text.Encoding]::UTF8) | Where-Object { $_.Trim() }
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
foreach ($name in $names) {
  $root = Get-EvUiaElement $w.hwnd
  $condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
  $btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
  $target = $null
  foreach ($b in $btns) { if ($b.Current.Name -eq $name.Trim() -and $b.Current.IsEnabled -and -not $b.Current.IsOffscreen) { $target = $b; break } }
  if (-not $target) { "button not found: $name"; continue }
  $ok = Invoke-EvUia $target
  "invoked '$name': $ok"
  Start-Sleep -Milliseconds 1500
}
Start-Sleep -Seconds 1
$nodes = Get-EvUiaDump $w.hwnd 16 200
"nodes=$($nodes.Count)"
foreach ($n in $nodes) { if ($n.name -and $n.type -in @('Button','TabItem','Edit','Window','Text')) { ('  {0} "{1}" [{2},{3} {4}x{5}] off={6} en={7}' -f $n.type, $n.name, $n.x, $n.y, $n.w, $n.h, $n.offscreen, $n.enabled) } }
