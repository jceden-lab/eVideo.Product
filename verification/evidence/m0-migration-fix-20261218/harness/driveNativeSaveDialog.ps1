# Verification-only helper for the isolated native dialog opened by saveFileDialog.exe.
# It finds only the helper window under the M0 acceptance root, enters the isolated
# destination path, and invokes Save. It does not call product code or write the file itself.
param(
  [Parameter(Mandatory = $true)][string]$Path,
  [Parameter(Mandatory = $true)][string]$Root
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$prefix = (Resolve-Path -LiteralPath $Root).Path.TrimEnd('\') + '\'
$process = Get-Process -Name 'saveFileDialog' -ErrorAction Stop |
  Where-Object { $_.Path -and $_.Path.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase) } |
  Select-Object -First 1
if (-not $process) { throw 'Isolated saveFileDialog.exe process not found' }

$automationRoot = [System.Windows.Automation.AutomationElement]::RootElement
$processCondition = New-Object System.Windows.Automation.PropertyCondition(
  [System.Windows.Automation.AutomationElement]::ProcessIdProperty,
  $process.Id
)
$window = $null
foreach ($candidate in $automationRoot.FindAll([System.Windows.Automation.TreeScope]::Children, $processCondition)) {
  if ($candidate.Current.ControlType -eq [System.Windows.Automation.ControlType]::Window) {
    $window = $candidate
    break
  }
}
if (-not $window) { throw 'Isolated save dialog window not found' }

$editCondition = New-Object System.Windows.Automation.PropertyCondition(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::Edit
)
$fileEdit = $null
foreach ($candidate in $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, $editCondition)) {
  if ($candidate.Current.AutomationId -eq '1001') {
    $fileEdit = $candidate
    break
  }
}
if (-not $fileEdit) { throw 'Filename field not found in save dialog' }
$valuePattern = $fileEdit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
$valuePattern.SetValue($Path)

$buttonCondition = New-Object System.Windows.Automation.PropertyCondition(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::Button
)
$saveButton = $null
foreach ($candidate in $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, $buttonCondition)) {
  if ($candidate.Current.Name -match '^(保存|Save)') {
    $saveButton = $candidate
    break
  }
}
if (-not $saveButton) { throw 'Save button not found in save dialog' }
$invokePattern = $saveButton.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
$invokePattern.Invoke()
Write-Output 'submitted'
