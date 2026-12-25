$ErrorActionPreference = "Stop"
$root = "E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product"
$iso = "C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224"
$ev = Join-Path $root "verification\evidence\v2-m5-final-retest-10-7-20261224"
$rawDir = Join-Path $iso "raw-screenshots"
New-Item -ItemType Directory -Force -Path $rawDir | Out-Null

Add-Type -AssemblyName System.Drawing
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $ev "screenshots") -Filter "*.png") {
  $rawPath = Join-Path $rawDir $file.Name
  if (-not (Test-Path -LiteralPath $rawPath)) {
    Copy-Item -LiteralPath $file.FullName -Destination $rawPath
  }
  $bitmap = [System.Drawing.Bitmap]::FromFile($rawPath)
  try {
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
      $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 235, 237, 241))
      $graphics.FillRectangle($brush, 0, 875, 310, $bitmap.Height - 875)
      $brush.Dispose()
    } finally {
      $graphics.Dispose()
    }
    $bitmap.Save($file.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $bitmap.Dispose()
  }
}

foreach ($log in @("ax-after-skip-lock-released.txt", "ax-after-skip-business-click.txt")) {
  $path = Join-Path $ev "logs\$log"
  $text = Get-Content -Raw -LiteralPath $path
  $text = [regex]::Replace($text, "button \(按钮\) [^，\r\n]+，用户 Description: [^\r\n]+", "button (按钮) [redacted-user]，用户 Description: [redacted-user]")
  $text = [regex]::Replace($text, "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[redacted-email]")
  Set-Content -LiteralPath $path -Value $text -Encoding UTF8 -NoNewline
}

"redacted screenshots and AX logs"
