. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.cls -eq '#32770' -and $_.title -match 'eVideo' } | Select-Object -First 1
if (-not $dlg) { "no native dialog"; exit }
"dlg hwnd=$($dlg.hwnd) rect=$($dlg.rect)"
$root = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$dlg.hwnd)
$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
foreach ($e in $all) { try { $c=$e.Current; "$($c.ControlType.ProgrammaticName -replace '^ControlType\.','') name='$($c.Name)' aid='$($c.AutomationId)' cls='$($c.ClassName)' rect=$($c.BoundingRectangle)" } catch {} }
