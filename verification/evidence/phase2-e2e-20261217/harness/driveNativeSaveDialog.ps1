# Verification-only helper for the isolated native save dialog launched by saveFileDialog.exe.
# The helper window is a WinForms common dialog owned by a separate process and is not exposed
# by the computer-use window inventory. This script focuses that real dialog, enters the
# isolated absolute export path, and confirms it. It does not touch product code or data.
param(
  [Parameter(Mandatory = $true)][string]$Path
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms

$process = Get-Process -Name 'saveFileDialog' -ErrorAction Stop |
  Where-Object { $_.Path -and $_.Path.StartsWith('C:\Users\love_\eVideoAcceptance\phase2-e2e-20261217-main\', [System.StringComparison]::OrdinalIgnoreCase) } |
  Select-Object -First 1
if (-not $process) { throw '未找到本次隔离验收的 saveFileDialog.exe 进程' }

$shell = New-Object -ComObject WScript.Shell
if (-not $shell.AppActivate($process.Id)) { throw '无法激活本次隔离验收的另存为窗口' }
Start-Sleep -Milliseconds 300

[System.Windows.Forms.Clipboard]::SetText($Path)
[System.Windows.Forms.SendKeys]::SendWait('^a')
Start-Sleep -Milliseconds 100
[System.Windows.Forms.SendKeys]::SendWait('^v')
Start-Sleep -Milliseconds 150
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
Write-Output 'submitted'
