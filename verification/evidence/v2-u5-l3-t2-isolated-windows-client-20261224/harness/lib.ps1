# EVIDEO-V2-U5-L3-T2 in-guest helper library (Windows PowerShell 5.1 compatible).
$global:EVOut = 'C:\EVOutput'
$global:EVProgressLog = 'C:\EVOutput\progress.log'

function Trace([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $global:EVProgressLog -Value $line -Encoding UTF8
}
function Say([string]$m) {
  $line = '[{0:HH:mm:ss.fff}] {1}' -f (Get-Date), $m
  Add-Content -LiteralPath $global:EVProgressLog -Value $line -Encoding UTF8
  Write-Output $line
}
function Esc-Json([string]$s) {
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  foreach ($ch in $s.ToCharArray()) {
    $code = [int]$ch
    if ($code -eq 34) { [void]$sb.Append('\"') }
    elseif ($code -eq 92) { [void]$sb.Append('\\') }
    elseif ($code -eq 8) { [void]$sb.Append('\b') }
    elseif ($code -eq 12) { [void]$sb.Append('\f') }
    elseif ($code -eq 10) { [void]$sb.Append('\n') }
    elseif ($code -eq 13) { [void]$sb.Append('\r') }
    elseif ($code -eq 9) { [void]$sb.Append('\t') }
    elseif ($code -lt 32 -or $code -gt 126) { [void]$sb.Append(('\u{0:x4}' -f $code)) }
    else { [void]$sb.Append($ch) }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}
function To-EvJson($v) {
  if ($null -eq $v) { return 'null' }
  if ($v -is [string]) { return (Esc-Json $v) }
  if ($v -is [char]) { return (Esc-Json ([string]$v)) }
  if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
  if ($v -is [int] -or $v -is [long] -or $v -is [int16] -or $v -is [byte] -or $v -is [sbyte] -or $v -is [uint16] -or $v -is [uint32] -or $v -is [uint64]) { return ([Convert]::ToString($v, [Globalization.CultureInfo]::InvariantCulture)) }
  if ($v -is [double] -or $v -is [single] -or $v -is [decimal]) { return ([Convert]::ToString($v, [Globalization.CultureInfo]::InvariantCulture)) }
  if ($v -is [System.Collections.IDictionary]) {
    $parts = @()
    foreach ($k in $v.Keys) { $parts += ((Esc-Json ([string]$k)) + ':' + (To-EvJson $v[$k])) }
    return ('{' + ($parts -join ',') + '}')
  }
  if ($v -is [System.Collections.IEnumerable]) {
    $parts = @()
    foreach ($item in $v) { $parts += (To-EvJson $item) }
    return ('[' + ($parts -join ',') + ']')
  }
  if ($v -is [System.Management.Automation.PSCustomObject]) {
    $parts = @()
    foreach ($p in $v.PSObject.Properties) { $parts += ((Esc-Json ([string]$p.Name)) + ':' + (To-EvJson $p.Value)) }
    return ('{' + ($parts -join ',') + '}')
  }
  return (Esc-Json ([string]$v))
}
function SaveJson([string]$name, $obj) {
  $json = To-EvJson $obj
  [IO.File]::WriteAllText((Join-Path $global:EVOut $name), $json, (New-Object System.Text.UTF8Encoding($false)))
}
function Sha256([string]$p) {
  if (Test-Path -LiteralPath $p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  return $null
}
function Get-RegistryEnv([string]$scope) {
  $h = @{}
  try {
    $key = 'HKCU:\Environment'
    if ($scope -eq 'Machine') { $key = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' }
    $item = Get-Item -LiteralPath $key -ErrorAction Stop
    foreach ($p in $item.Property) { $h[$p] = [string](Get-ItemProperty -LiteralPath $key -Name $p).$p }
  } catch { }
  return $h
}
# Builds a fresh logon-style environment block so that each probe is a brand-new process that
# observes the persisted NODE_USE_SYSTEM_CA user variable exactly like a new client logon would.
# Base = the guest's own process environment (SystemRoot, LOCALAPPDATA, ... are defined by Windows at
# logon time and are not stored in the registry), then the Machine + User registry values are overlaid
# so registry-persisted variables (the actual test subject) are authoritative.
function New-FreshEnv([hashtable]$Set, [string[]]$Remove) {
  $env = @{}
  foreach ($k in ([Environment]::GetEnvironmentVariables('Process')).Keys) { $env[[string]$k] = [string]([Environment]::GetEnvironmentVariables('Process')[$k]) }
  foreach ($k in ([Environment]::GetEnvironmentVariables('Machine')).Keys) { $env[[string]$k] = [string]([Environment]::GetEnvironmentVariables('Machine')[$k]) }
  foreach ($k in ([Environment]::GetEnvironmentVariables('User')).Keys) { $env[[string]$k] = [string]([Environment]::GetEnvironmentVariables('User')[$k]) }
  if ($Set) { foreach ($k in $Set.Keys) { $env[[string]$k] = [string]$Set[$k] } }
  if ($Remove) { foreach ($k in $Remove) { $env.Remove($k) } }
  return $env
}
# Runs a child process with an explicit environment block, capturing stdout/stderr/exit code.
function Invoke-WithEnv([string]$FilePath, [string]$Arguments, [hashtable]$Env, [int]$TimeoutSec = 90) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $FilePath
  $psi.Arguments = $Arguments
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.EnvironmentVariables.Clear()
  foreach ($k in $Env.Keys) { try { $psi.EnvironmentVariables[$k] = [string]$Env[$k] } catch { } }
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = New-Object System.Diagnostics.Process
  $p.StartInfo = $psi
  [void]$p.Start()
  $outTask = $p.StandardOutput.ReadToEndAsync()
  $errTask = $p.StandardError.ReadToEndAsync()
  $exited = $p.WaitForExit($TimeoutSec * 1000)
  if (-not $exited) { try { $p.Kill() } catch { } }
  $sw.Stop()
  $stdout = ''
  $stderr = ''
  try { if ($outTask.Wait(3000)) { $stdout = $outTask.Result } } catch { }
  try { if ($errTask.Wait(3000)) { $stderr = $errTask.Result } } catch { }
  $code = $null
  if ($exited) { try { $code = $p.ExitCode } catch { } }
  return [ordered]@{
    exitCode = $code
    timedOut = (-not $exited)
    elapsedMs = [math]::Round($sw.Elapsed.TotalMilliseconds)
    stdout = $stdout
    stderr = $stderr
  }
}
# TLS-related environment variables that could otherwise influence trust decisions.
function Get-TlsEnv([hashtable]$Env) {
  $r = [ordered]@{}
  foreach ($n in @('NODE_USE_SYSTEM_CA', 'NODE_EXTRA_CA_CERTS', 'NODE_TLS_REJECT_UNAUTHORIZED', 'SSL_CERT_FILE', 'EV_LICENSE_SERVICE_URL')) {
    if ($Env.ContainsKey($n)) { $r[$n] = [string]$Env[$n] } else { $r[$n] = $null }
  }
  return $r
}
