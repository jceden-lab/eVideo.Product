. 'C:\EVInput\scripts\guest-lib.ps1'
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹' } | Select-Object -First 1
if (-not $dlg) { "picker gone"; exit }
$root = Get-EvUiaElement $dlg.hwnd
$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$names = @()
foreach ($e in $all) { try { $t = $e.Current.ControlType.ProgrammaticName; $n = $e.Current.Name; if ($n -and ($t -match 'Button|SplitButton')) { $names += "$t|$n|$($e.Current.AutomationId)" } } catch {} }
"BUTTONS:`n" + ($names -join "`n")
$target = $null
foreach ($e in $all) { try { if ($e.Current.Name -match '^选择文件夹' -and $e.Current.ControlType.ProgrammaticName -match 'Button') { $target = $e; break } } catch {} }
if ($target) {
  "found target: $($target.Current.Name)"
  try { $p = $target.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern); $p.Invoke(); "invoked" } catch { "invoke failed: $($_.Exception.Message)" }
} else { "target not found" }
Start-Sleep -Seconds 5
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
"--- project dir"
Get-ChildItem 'C:\EVProjects\final-demo' -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring('C:\EVProjects\final-demo'.Length + 1) + "  " + $_.Length }
Get-EvShot 'after-uia-confirm' | Out-Null
