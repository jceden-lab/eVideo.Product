Say 'JOB05c installed bundle inspection: begin'
$v1 = Get-V1InstallDir
$v2 = Get-V2InstallDir
$b1 = Join-Path $v1 'app\Resources\app\bun\index.js'
$b2 = Join-Path $v2 'app\Resources\app\bun\index.js'
$patterns = @('eVideoV2', 'local.evideo.desktop.v2', 'resolveWindowsProductPaths', 'protectedUserDataRoot', 'eVideo/data', 'localModelCatalog', 'legacyCatalog', 'userDataDirectoryName', 'local.evideo.desktop', 'Utils.paths.appData', 'appData')
$res = [ordered]@{}
foreach ($pair in @(@('v1', $b1), @('v2', $b2))) {
  $name = $pair[0]; $f = $pair[1]
  $e = [ordered]@{ path = $f; exists = (Test-Path -LiteralPath $f); bytes = $null; sha256 = (Sha256 $f); counts = [ordered]@{} }
  if ($e.exists) {
    $e.bytes = (Get-Item -LiteralPath $f).Length
    $text = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8)
    foreach ($p in $patterns) { $e.counts[$p] = ([regex]::Matches($text, [regex]::Escape($p))).Count }
    $dst = Join-Path $env:LOCALAPPDATA '..\..\..' # unused
    Copy-Item -LiteralPath $f -Destination ('C:\EVOutput\_bundle-' + $name + '-index.js') -Force
  }
  $res[$name] = $e
  Say ("bundle " + $name + " exists=" + $e.exists + " bytes=" + $e.bytes + " sha256=" + $e.sha256)
  Say ("  counts: " + (($patterns | ForEach-Object { $_ + '=' + $e.counts[$_] }) -join '; '))
}
SaveJson '05c-bundle-inspection.json' $res
Say 'JOB05c DONE'
