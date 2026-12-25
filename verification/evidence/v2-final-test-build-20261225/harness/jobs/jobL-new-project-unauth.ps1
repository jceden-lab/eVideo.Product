. 'C:\EVInput\scripts\guest-lib.ps1'
New-Item -ItemType Directory -Path 'C:\EVProjects\final-demo' -Force | Out-Null
"project dir created; items=" + @(Get-ChildItem 'C:\EVProjects\final-demo' -Force).Count
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
$root = Get-EvUiaElement $w.hwnd
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
foreach ($b in $btns) { if ($b.Current.Name -eq '关闭此对话框' -and $b.Current.IsEnabled) { "close settings: " + (Invoke-EvUia $b); break } }
Start-Sleep -Seconds 2
$root = Get-EvUiaElement $w.hwnd
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$np = $null; foreach ($b in $btns) { if ($b.Current.Name -eq '新建项目' -and $b.Current.IsEnabled) { $np = $b; break } }
if ($np) { "invoke new project: " + (Invoke-EvUia $np) } else { "new project button not found" }
Start-Sleep -Seconds 4
"--- windows after new project"
Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 200 | Write-Output
