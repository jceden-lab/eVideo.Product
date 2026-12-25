. 'C:\EVInput\scripts\guest-lib.ps1'
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$target = $null; foreach ($b in $btns) { if ($b.Current.Name -eq '关于' -and $b.Current.IsEnabled -and -not $b.Current.IsOffscreen) { $target = $b; break } }
if ($target) { "invoke about: " + (Invoke-EvUia $target) }
Start-Sleep -Seconds 2
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
Get-EvShot 'final-05-about' | Out-Null
