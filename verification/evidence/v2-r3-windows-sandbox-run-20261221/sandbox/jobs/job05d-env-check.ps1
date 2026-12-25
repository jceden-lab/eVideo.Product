Say 'JOB05d env check: begin'
Say ("sandbox process TOONFLOW_DATA_DIR=[" + $env:TOONFLOW_DATA_DIR + "] isSet=" + (-not [string]::IsNullOrEmpty($env:TOONFLOW_DATA_DIR)))
$envKeys = @(Get-ChildItem Env: | Where-Object { $_.Name -match 'TOONFLOW|EVEDEO|EVIDEO|ELECTROBUN' } | ForEach-Object { $_.Name + '=' + $_.Value })
Say ("matching env vars: " + ($envKeys -join ' | '))
$reg = Get-ItemProperty -LiteralPath 'HKCU:\Environment' -ErrorAction SilentlyContinue
if ($reg) {
  $names = @($reg.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object { $_.Name + '=' + $_.Value })
  Say ("HKCU:\Environment: " + ($names -join ' | '))
} else { Say 'HKCU:\Environment not readable/absent' }
$hklm = Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' -ErrorAction SilentlyContinue
if ($hklm) {
  $hits = @($hklm.PSObject.Properties | Where-Object { $_.Name -match 'TOONFLOW|EVIDEO|ELECTROBUN' } | ForEach-Object { $_.Name + '=' + $_.Value })
  Say ("HKLM env matching: " + ($hits -join ' | '))
}
$info = [ordered]@{ toonflowDataDir = $env:TOONFLOW_DATA_DIR; isSet = (-not [string]::IsNullOrEmpty($env:TOONFLOW_DATA_DIR)); matchingEnv = $envKeys; hkcuEnvironment = $(if ($reg) { @($reg.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object { [ordered]@{ name = $_.Name; value = [string]$_.Value } }) } else { @() }) }
SaveJson '05d-env-check.json' $info
Say 'JOB05d DONE'
