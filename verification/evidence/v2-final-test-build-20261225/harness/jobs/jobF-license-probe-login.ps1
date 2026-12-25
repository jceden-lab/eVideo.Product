. 'C:\EVInput\scripts\guest-lib.ps1'
# FINAL: prove the packaged client can reach and trust the licence service WITHOUT using any
# formal account. Uses a synthetic non-existent user name; the server answers INVALID_CREDENTIALS
# (401) without creating or modifying any account, device slot or session.
$w = Get-EvWindowsBrief | Where-Object { $_.title -match '^eVideo' } | Select-Object -First 1
if (-not $w) { "no eVideo window"; exit }
$root = Get-EvUiaElement $w.hwnd
$condEdit = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
$edits = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condEdit)
$userEdit = $null; $pwdEdit = $null
foreach ($e in $edits) { if ($e.Current.Name -eq '账号') { $userEdit = $e } elseif ($e.Current.Name -eq '密码') { $pwdEdit = $e } }
"edits=$($edits.Count) userField=$([bool]$userEdit) pwdField=$([bool]$pwdEdit)"
if ($userEdit) { "set user: " + (Set-EvUiaValue $userEdit 'evideo-synthetic-probe') }
if ($pwdEdit) { "set pwd: " + (Set-EvUiaValue $pwdEdit 'probe-not-a-real-credential-2026') }
Start-Sleep -Milliseconds 400
$condBtn = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$btns = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condBtn)
$login = $null
foreach ($b in $btns) { if ($b.Current.Name -eq '登录' -and $b.Current.IsEnabled) { $login = $b } }
if ($login) { "invoke login: " + (Invoke-EvUia $login) } else { "login button not found/enabled: " + (($btns | ForEach-Object { $_.Current.Name }) -join ' | ') }
Start-Sleep -Seconds 6
$log = "$env:LOCALAPPDATA\local.evideo.desktop.v2\stable\app\bin\app.log"
"=== app.log tail ==="
Get-Content $log -Tail 12 -Encoding UTF8
"=== visible texts ==="
$condText = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
$texts = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $condText)
$out = @(); foreach ($t in $texts) { if ($t.Current.Name) { $out += $t.Current.Name } }
"TEXTS: " + ($out -join ' || ')
