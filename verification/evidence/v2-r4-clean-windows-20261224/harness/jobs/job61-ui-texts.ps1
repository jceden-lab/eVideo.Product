. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job61: print the visible UI text nodes + enabled state of key buttons of the eVideo window.
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
$root = Get-EvUiaElement $w.hwnd
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$bout = @(); foreach ($b in $btns) { if ($b.Current.Name) { $bout += "$($b.Current.Name)[en=$($b.Current.IsEnabled)]" } }
"BUTTONS: " + ($bout -join ' | ')
