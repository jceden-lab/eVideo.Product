. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; exit }
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 600
[System.Windows.Forms.SendKeys]::SendWait('C:\EVProjects\final-demo')
Start-Sleep -Milliseconds 1200
Get-EvShot 'picker-typed' | Out-Null
[EvNative]::Click(581, 442, 1)
Start-Sleep -Seconds 5
"--- windows after click"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
Get-EvShot 'after-picker-confirm' | Out-Null
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) {
  [void][EvNative]::ShowWindow([IntPtr]$app.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$app.hwnd); Start-Sleep -Milliseconds 800
  $root = Get-EvUiaElement $app.hwnd
  $condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
  $texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
  $out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
  "TEXTS: " + ($out -join ' || ')
  Get-EvShot 'after-new-project-attempt' | Out-Null
}
"--- project dir contents"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
"--- app.log tail"
Get-Content "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log" -Tail 10 -Encoding UTF8
