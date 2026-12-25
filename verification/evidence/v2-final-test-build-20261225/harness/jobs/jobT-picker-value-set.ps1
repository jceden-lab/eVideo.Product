. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker gone"; exit }
[void][EvNative]::ShowWindow([IntPtr]$dlg.hwnd, 9); [void][EvNative]::SetForegroundWindow([IntPtr]$dlg.hwnd); Start-Sleep -Milliseconds 600
$root = Get-EvUiaElement $dlg.hwnd
$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$edits = @()
foreach ($e in $all) { try { if ($e.Current.ControlType.ProgrammaticName -match 'Edit') { $edits += $e; "EDIT name='$($e.Current.Name)' aid='$($e.Current.AutomationId)' cls='$($e.Current.ClassName)' rect=$($e.Current.BoundingRectangle)" } } catch {} }
$target = $edits | Where-Object { $_.Current.AutomationId -ne 'SearchEditBox' } | Select-Object -Last 1
if (-not $target) { "folder edit not found"; exit }
$vp = $target.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
$vp.SetValue('C:\EVProjects\final-demo'); Start-Sleep -Milliseconds 800
"readback='" + $vp.Current.Value + "'"
Get-EvShot 'picker-value-set' | Out-Null
[EvNative]::Click(581, 442, 1)
Start-Sleep -Seconds 6
"--- windows"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- project dir"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
"--- app.log"
Get-Content "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log" -Tail 8 -Encoding UTF8
Get-EvShot 'after-value-set-confirm' | Out-Null
$app = Get-EvWindows | Where-Object { $_.title -match '^eVideo' -and $_.cls -eq 'BasicWindowClass' } | Select-Object -First 1
if ($app) { $r2 = Get-EvUiaElement $app.hwnd; $ct = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text); $tx = $r2.FindAll([System.Windows.Automation.TreeScope]::Descendants, $ct); $o = @(); foreach ($t in $tx) { if ($t.Current.Name) { $o += $t.Current.Name } }; "TEXTS: " + ($o -join ' || ') }
