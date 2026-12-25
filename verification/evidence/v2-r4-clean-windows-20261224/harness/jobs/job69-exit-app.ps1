. 'C:\EVInput\scripts\guest-lib.ps1'
# Fully exit the app: dismiss any native info dialog, press the window close button via UIA,
# then confirm the in-app exit prompt.
$native = Get-EvWindows | Where-Object { $_.visible -and $_.cls -eq '#32770' -and $_.title -match 'eVideo' } | Select-Object -First 1
if ($native) {
  $nr = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$native.hwnd)
  $okBtn = $nr.FindFirst([System.Windows.Automation.TreeScope]::Descendants, (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::AutomationIdProperty, 'CommandButton_1000')))
  if ($okBtn) { $okBtn.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); "dismissed native info dialog"; Start-Sleep -Seconds 1 }
}
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if (-not $w) { "no app window"; exit }
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$close = $null
foreach ($b in $btns) { if ($b.Current.ClassName -eq 'closeButton') { $close = $b } }
if ($close) { Invoke-EvUia $close | Out-Null; "clicked window close" }
$confirmed = $false
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Milliseconds 700
  $root = Get-EvUiaElement $w.hwnd
  $btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
  foreach ($b in $btns) {
    if ($b.Current.Name -eq '退出' -and $b.Current.IsEnabled -and -not $b.Current.IsOffscreen) {
      Invoke-EvUia $b | Out-Null
      "confirmed exit prompt (attempt $i)"
      $confirmed = $true
      break
    }
  }
  if ($confirmed) { break }
}
if (-not $confirmed) { "exit prompt not found; available: " + (($btns | ForEach-Object { $_.Current.Name }) -join ' | ') }
Start-Sleep -Seconds 8
"--- remaining processes"
Get-Process | Where-Object { $_.Name -match 'eVideo|startupLauncher|^launcher$|^bun$' } | Select-Object Id,Name | Format-Table -AutoSize | Out-String | Write-Output
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 140 | Write-Output
