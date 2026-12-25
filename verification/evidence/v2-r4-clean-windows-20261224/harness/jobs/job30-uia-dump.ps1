. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job30: dump the Chromium/WebView2 accessibility tree of the running eVideo window.
$wins = Get-EvWindowsBrief | Where-Object { $_.title -match 'eVideo' }
if (-not $wins) { "no eVideo window"; exit }
foreach ($w in $wins) {
  "=== window hwnd=$($w.hwnd) pid=$($w.pid) title=$($w.title) class=$($w.cls) rect=$($w.rect)"
  $nodes = Get-EvUiaDump $w.hwnd 18 260
  "nodes=$($nodes.Count)"
  $i = 0
  foreach ($n in $nodes) {
    $i++
    ('{0,3} {1}{2} "{3}" aid={4} cls={5} en={6} off={7} [{8},{9} {10}x{11}] {12}' -f $i, (' ' * $n.depth), $n.type, $n.name, $n.aid, $n.cls, $n.enabled, $n.offscreen, $n.x, $n.y, $n.w, $n.h, $n.patterns)
  }
}
