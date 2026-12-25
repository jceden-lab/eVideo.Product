. 'C:\EVInput\scripts\guest-lib.ps1'
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$names = @(); foreach ($b in $btns) { if ($b.Current.Name) { $names += "$($b.Current.Name)[en=$($b.Current.IsEnabled)]" } }
"BUTTONS: " + ($names -join ' | ')
$target = $null
foreach ($b in $btns) { if ($b.Current.Name -eq '稍后登录（仅浏览）' -and $b.Current.IsEnabled) { $target = $b; break } }
if ($target) { "invoke browse-only: " + (Invoke-EvUia $target) } else { "browse-only button not found" }
Start-Sleep -Seconds 3
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$names = @(); foreach ($b in $btns) { if ($b.Current.Name) { $names += "$($b.Current.Name)[en=$($b.Current.IsEnabled)]" } }
"BUTTONS-AFTER: " + ($names -join ' | ')
Get-EvShot 'final-01-home-browse-only' | Out-Null
