# delivered 20261225105031247
. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; exit }
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9)
[void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd)
Start-Sleep -Milliseconds 500
Get-EvShot 'final-06-folder-picker' | Out-Null
[System.Windows.Forms.SendKeys]::SendWait('C:\EVProjects\final-demo')
Start-Sleep -Milliseconds 900
Get-EvShot 'final-07-folder-picker-typed' | Out-Null
[EvNative]::Click(581, 442, 1)
Start-Sleep -Seconds 4
"--- windows after confirm"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { [void][EvNative]::ShowWindow([IntPtr]$app.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$app.hwnd) }
Start-Sleep -Seconds 3
$root = Get-EvUiaElement $app.hwnd
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
"--- project folder contents"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
"--- app.log tail"
Get-Content "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log" -Tail 8 -Encoding UTF8
Get-EvShot 'final-08-after-project-attempt' | Out-Null
