. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job40: fully exit the desktop app through its own window close button (UI automation).
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
"closing window hwnd=$($w.hwnd) title=$($w.title)"
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$closeBtn = $null
foreach ($b in $btns) { if ($b.Current.ClassName -eq 'closeButton') { $closeBtn = $b } }
if ($closeBtn) { $ok = Invoke-EvUia $closeBtn; "invoked close button: $ok" } else { "close button not found" }
Start-Sleep -Seconds 6
"--- remaining processes"
Get-Process | Where-Object { $_.Name -match 'eVideo|startupLauncher|launcher|bun|msedgewebview2' } | Select-Object Id,Name,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
