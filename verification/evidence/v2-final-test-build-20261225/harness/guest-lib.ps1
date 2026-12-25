# EVIDEO-V2-R4 guest-side helpers (Windows Sandbox, disposable). Dot-sourced by job scripts.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$global:EvOut = 'C:\EVOutput'

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

if (-not ('EvNative' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class EvNative {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int max);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int max);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr res);

  public static List<string> ListWindows() {
    var list = new List<string>();
    EnumWindows((h, l) => {
      var t = new StringBuilder(1024); GetWindowText(h, t, 1024);
      var c = new StringBuilder(256); GetClassName(h, c, 256);
      RECT r; GetWindowRect(h, out r);
      uint pid; GetWindowThreadProcessId(h, out pid);
      list.Add(h.ToInt64() + "|" + pid + "|" + (IsWindowVisible(h) ? "1" : "0") + "|" + c + "|" + t + "|" + r.Left + "," + r.Top + "," + r.Right + "," + r.Bottom);
      return true;
    }, IntPtr.Zero);
    return list;
  }

  public static void Click(int x, int y, int count) {
    SetCursorPos(x, y);
    System.Threading.Thread.Sleep(80);
    for (int i = 0; i < count; i++) {
      mouse_event(0x0002, 0, 0, 0, UIntPtr.Zero);
      System.Threading.Thread.Sleep(40);
      mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero);
      System.Threading.Thread.Sleep(90);
    }
  }

  public static void Wheel(int x, int y, int delta) {
    SetCursorPos(x, y);
    System.Threading.Thread.Sleep(60);
    mouse_event(0x0800, 0, 0, unchecked((uint)delta), UIntPtr.Zero);
  }
}
'@
}
[void][EvNative]::SetProcessDPIAware()

function Write-EvLog([string]$Message) {
  $line = "$(Get-Date -Format 'HH:mm:ss.fff') $Message"
  Add-Content -LiteralPath (Join-Path $global:EvOut 'progress.log') -Value $line -Encoding UTF8
  Write-Output $line
}

function Save-EvJson($Object, [string]$Name) {
  $path = Join-Path $global:EvOut $Name
  ($Object | ConvertTo-Json -Depth 12) | Set-Content -LiteralPath $path -Encoding UTF8
  return $path
}

function Get-EvShot([string]$Name) {
  $dir = Join-Path $global:EvOut 'screenshots'
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $g.Dispose()
  $path = Join-Path $dir ($Name + '.png')
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "SHOT $Name $($bounds.Width)x$($bounds.Height) -> $path"
  return $path
}

function Get-EvWindows {
  $rows = @()
  foreach ($line in [EvNative]::ListWindows()) {
    $p = $line.Split('|')
    if ($p.Count -lt 6) { continue }
    $rows += [pscustomobject]@{ hwnd = [int64]$p[0]; pid = [int]$p[1]; visible = ($p[2] -eq '1'); cls = $p[3]; title = $p[4]; rect = $p[5] }
  }
  return $rows
}

function Get-EvWindowsBrief {
  return (Get-EvWindows | Where-Object { $_.visible -and ($_.title -ne '' -or $_.cls -match 'Chrome|WebView|Chrome_WidgetWin') } | Sort-Object pid)
}

function Focus-EvWindow([int64]$Hwnd) {
  [void][EvNative]::ShowWindow([IntPtr]$Hwnd, 9)
  [void][EvNative]::SetForegroundWindow([IntPtr]$Hwnd)
  Start-Sleep -Milliseconds 250
}

function Send-EvText([string]$Text) {
  # SendKeys treats { } + ^ % ~ ( ) [ ] specially; escape them literally.
  $escaped = ($Text -replace '([{}+^%~()\[\]])', '{$1}')
  [System.Windows.Forms.SendKeys]::SendWait($escaped)
  Start-Sleep -Milliseconds 150
}

function Send-EvKeys([string]$Keys) {
  [System.Windows.Forms.SendKeys]::SendWait($Keys)
  Start-Sleep -Milliseconds 200
}

function Click-EvAt([int]$X, [int]$Y, [int]$Count = 1) {
  [EvNative]::Click($X, $Y, $Count)
  Start-Sleep -Milliseconds 250
}

function Get-EvUiaElement([int64]$Hwnd) {
  return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$Hwnd)
}

function Get-EvUiaDump([int64]$Hwnd, [int]$MaxDepth = 14, [int]$MaxNodes = 500) {
  $root = Get-EvUiaElement $Hwnd
  if ($null -eq $root) { return @() }
  $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $script:nodes = New-Object System.Collections.ArrayList
  $script:maxDepth = $MaxDepth
  $script:maxNodes = $MaxNodes
  function Walk($el, [int]$depth) {
    if ($null -eq $el -or $script:nodes.Count -ge $script:maxNodes) { return }
    try {
      $cur = $el.Current
      $rect = $cur.BoundingRectangle
      [void]$script:nodes.Add([pscustomobject]@{
        depth = $depth
        type = ($cur.ControlType.ProgrammaticName -replace '^ControlType\.', '')
        name = $cur.Name
        aid = $cur.AutomationId
        cls = $cur.ClassName
        enabled = $cur.IsEnabled
        offscreen = $cur.IsOffscreen
        x = [int]$rect.X
        y = [int]$rect.Y
        w = [int]$rect.Width
        h = [int]$rect.Height
        patterns = (($el.GetSupportedPatterns() | ForEach-Object { $_.ProgrammaticName -replace '^.*\.', '' }) -join ',')
      })
    } catch { return }
    if ($depth -ge $script:maxDepth) { return }
    try { $child = $walker.GetFirstChild($el) } catch { $child = $null }
    while ($null -ne $child) {
      Walk $child ($depth + 1)
      if ($script:nodes.Count -ge $script:maxNodes) { break }
      try { $child = $walker.GetNextSibling($child) } catch { break }
    }
  }
  Walk $root 0
  return $script:nodes
}

function Show-EvUiaDump([int64]$Hwnd, [int]$MaxDepth = 14, [int]$MaxNodes = 500, [string]$Filter = '') {
  $nodes = Get-EvUiaDump $Hwnd $MaxDepth $MaxNodes
  foreach ($n in $nodes) {
    $line = ('{0}{1} "{2}" aid={3} cls={4} en={5} off={6} [{7},{8} {9}x{10}] {11}' -f (' ' * $n.depth), $n.type, $n.name, $n.aid, $n.cls, $n.enabled, $n.offscreen, $n.x, $n.y, $n.w, $n.h, $n.patterns)
    if ($Filter -eq '' -or $line -match $Filter) { Write-Output $line }
  }
}

function Invoke-EvUia($Element) {
  try {
    $p = $Element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $p.Invoke(); Start-Sleep -Milliseconds 300; return $true
  } catch { Write-Output "InvokePattern failed: $($_.Exception.Message)"; return $false }
}

function Set-EvUiaValue($Element, [string]$Text) {
  try {
    $p = $Element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
    $p.SetValue($Text); Start-Sleep -Milliseconds 200; return $true
  } catch { Write-Output "ValuePattern failed: $($_.Exception.Message)"; return $false }
}

function Get-EvProcs([string]$NamePattern = '.') {
  return Get-Process | Where-Object { $_.Name -match $NamePattern } | Select-Object Id, Name, MainWindowTitle, StartTime, Path
}
