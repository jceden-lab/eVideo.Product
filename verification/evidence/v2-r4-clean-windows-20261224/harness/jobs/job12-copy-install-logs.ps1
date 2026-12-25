. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job12: copy the installer diagnostic logs out of the guest temp folder using shared read
# (never blocks on the installer's open handles) and append them to the evidence output.
$ErrorActionPreference = 'Continue'
$logDir = Join-Path $global:EvOut 'logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$result = @()
foreach ($name in @('eVideoWebView2Check.log','eVideoInstall.log')) {
  $src = Join-Path $env:TEMP $name
  if (-not (Test-Path -LiteralPath $src)) { $result += "$name missing"; continue }
  try {
    $fs = [IO.File]::Open($src, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    $sr = New-Object IO.StreamReader($fs, [Text.Encoding]::Unicode)
    $text = $sr.ReadToEnd(); $sr.Close(); $fs.Close()
    $dst = Join-Path $logDir ("$name.txt")
    [IO.File]::WriteAllText($dst, $text, [Text.UTF8Encoding]::new($false))
    $result += "$name copied ($($text.Length) chars)"
  } catch { $result += "$name error: $($_.Exception.Message)" }
}
$result | Write-Output
