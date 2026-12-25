. 'C:\EVInput\scripts\guest-lib.ps1'
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$target = $null; foreach ($b in $btns) { if ($b.Current.Name -eq '前往模型设置' -and $b.Current.IsEnabled) { $target = $b; break } }
if ($target) { "invoke model settings: " + (Invoke-EvUia $target) }
Start-Sleep -Seconds 5
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$names = @(); foreach ($b in $btns) { if ($b.Current.Name) { $names += "$($b.Current.Name)[en=$($b.Current.IsEnabled)]" } }
"BUTTONS: " + ($names -join ' | ')
Get-EvShot 'final-04-model-settings' | Out-Null
