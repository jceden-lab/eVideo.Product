. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job50: click a named button via UI Automation and dump the resulting visible UI.
# Button name is supplied by the companion file C:\EVInput\scripts\jobs\next-button.txt (UTF-8).
$name = ([IO.File]::ReadAllText('C:\EVInput\scripts\jobs\next-button.txt', [Text.Encoding]::UTF8)).Trim()
"clicking button: $name"
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$target = $null
foreach ($b in $btns) { if ($b.Current.Name -eq $name -and $b.Current.IsEnabled) { $target = $b; break } }
if (-not $target) { "button not found/enabled: $name"; "available: " + (($btns | ForEach-Object { $_.Current.Name }) -join ' | '); exit }
$ok = Invoke-EvUia $target
"invoked: $ok"
Start-Sleep -Seconds 3
$nodes = Get-EvUiaDump $w.hwnd 16 220
"nodes=$($nodes.Count)"
$i = 0
foreach ($n in $nodes) {
  $i++
  if ($n.name -or $n.type -in @('Edit','Button','TabItem','MenuItem','CheckBox','ComboBox','RadioButton')) {
    ('{0,3} {1}{2} "{3}" cls={4} en={5} off={6} [{7},{8} {9}x{10}] {11}' -f $i, (' ' * $n.depth), $n.type, $n.name, $n.cls, $n.enabled, $n.offscreen, $n.x, $n.y, $n.w, $n.h, $n.patterns)
  }
}
