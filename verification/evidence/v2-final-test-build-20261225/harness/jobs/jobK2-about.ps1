. 'C:\EVInput\scripts\guest-lib.ps1'
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$root = Get-EvUiaElement $w.hwnd
$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$tab = $null
foreach ($e in $all) { try { if ($e.Current.Name -eq '关于') { $tab = $e; break } } catch {} }
if (-not $tab) { "about tab not found"; exit }
$rect = $tab.Current.BoundingRectangle
"about tab rect=$($rect.X),$($rect.Y) $($rect.Width)x$($rect.Height) type=$($tab.Current.ControlType.ProgrammaticName)"
$done = $false
try { $p = $tab.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern); $p.Select(); $done = $true; "selection item pattern ok" } catch { "no selection pattern: $($_.Exception.Message)" }
if (-not $done) {
  $cx = [int]($rect.X + $rect.Width / 2); $cy = [int]($rect.Y + $rect.Height / 2)
  Click-EvAt $cx $cy 1
  "clicked at $cx,$cy"
}
Start-Sleep -Seconds 2
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
Get-EvShot 'final-05-about' | Out-Null
