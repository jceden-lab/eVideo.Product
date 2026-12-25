. 'C:\EVInput\scripts\guest-lib.ps1'
# Raw-view UI Automation dump of the native folder picker (including its bottom panel).
$dlg = Get-EvWindows | Where-Object { $_.visible -and $_.title -match '选择文件夹|Select Folder' } | Select-Object -First 1
if (-not $dlg) { "picker not found"; exit }
"picker hwnd=$($dlg.hwnd)"
$root = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$dlg.hwnd)
$walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
$script:n = 0
function WalkRaw($el, [int]$depth) {
  if ($null -eq $el -or $script:n -ge 260) { return }
  $script:n++
  try {
    $c = $el.Current
    $r = $c.BoundingRectangle
    $line = ('{0}{1} "{2}" aid={3} cls={4} en={5} off={6} [{7},{8} {9}x{10}]' -f (' ' * $depth), ($c.ControlType.ProgrammaticName -replace '^ControlType\.',''), $c.Name, $c.AutomationId, $c.ClassName, $c.IsEnabled, $c.IsOffscreen, [int]$r.X, [int]$r.Y, [int]$r.Width, [int]$r.Height)
    Write-Output $line
  } catch { }
  if ($depth -ge 12) { return }
  try { $ch = $walker.GetFirstChild($el) } catch { $ch = $null }
  while ($null -ne $ch) {
    WalkRaw $ch ($depth + 1)
    if ($script:n -ge 260) { break }
    try { $ch = $walker.GetNextSibling($ch) } catch { break }
  }
}
WalkRaw $root 0
