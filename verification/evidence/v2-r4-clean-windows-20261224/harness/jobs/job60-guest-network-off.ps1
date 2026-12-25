. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job60: disconnect ONLY the disposable guest's network adapter (host untouched).
$ErrorActionPreference = 'Continue'
$a = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 1
"adapter before: $($a.Name) status=$($a.Status)"
Disable-NetAdapter -Name $a.Name -Confirm:$false
Start-Sleep -Seconds 3
$b = Get-NetAdapter -Name $a.Name
"adapter after: $($b.Name) status=$($b.Status)"
$t = Test-NetConnection -ComputerName 192.168.2.90 -Port 8443 -WarningAction SilentlyContinue
"tcp to licence service reachable: $($t.TcpTestSucceeded)"
