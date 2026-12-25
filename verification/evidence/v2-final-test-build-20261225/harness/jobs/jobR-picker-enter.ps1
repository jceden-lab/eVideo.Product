. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if ($dlg) { [void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 600; "picker present" } else { "picker gone" }
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
Start-Sleep -Seconds 5
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
Get-EvShot 'after-enter-confirm' | Out-Null
"--- project dir"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
"--- app.log"
Get-Content "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log" -Tail 8 -Encoding UTF8
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { $root = Get-EvUiaElement $app.hwnd; $condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text); $texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText); $out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }; "TEXTS: " + ($out -join ' || ') }
