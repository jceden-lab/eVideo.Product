. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job53: drive the native "选择文件夹" picker with UI Automation.
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹|Select Folder' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160; exit }
"picker hwnd=$($dlg.hwnd) title=$($dlg.title) rect=$($dlg.rect)"
$root = Get-EvUiaElement $dlg.hwnd
$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
"elements=$($all.Count)"
$edits = @(); $buttons = @()
foreach ($e in $all) {
  try {
    $t = $e.Current.ControlType.ProgrammaticName
    if ($t -match 'Edit') { $edits += $e; "EDIT name='$($e.Current.Name)' aid='$($e.Current.AutomationId)' cls='$($e.Current.ClassName)' rect=$($e.Current.BoundingRectangle)" }
    elseif ($t -match 'Button') { $buttons += $e; if ($e.Current.Name) { "BUTTON name='$($e.Current.Name)' aid='$($e.Current.AutomationId)' rect=$($e.Current.BoundingRectangle)" } }
  } catch { }
}
$pathFile = 'C:\EVInput\scripts\jobs\next-path.txt'; $target = if (Test-Path -LiteralPath $pathFile) { ([IO.File]::ReadAllText($pathFile, [Text.Encoding]::UTF8)).Trim() } else { $null }
if ($target) {
  $edit = $edits | Where-Object { $_.Current.ClassName -eq 'Edit' } | Select-Object -Last 1
  if ($edit) {
    $vp = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
    $vp.SetValue($target); Start-Sleep -Milliseconds 600
    "set folder path -> readback='$($vp.Current.Value)'"
  }
  $btn = $buttons | Where-Object { $_.Current.Name -match '选择文件夹|Select Folder' } | Select-Object -First 1
  if ($btn) { $ok = Invoke-EvUia $btn; "invoked picker confirm: $ok" } else { "confirm button not found" }
  Start-Sleep -Seconds 4
  "--- after confirm, windows:"; Get-EvWindowsBrief | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
}
