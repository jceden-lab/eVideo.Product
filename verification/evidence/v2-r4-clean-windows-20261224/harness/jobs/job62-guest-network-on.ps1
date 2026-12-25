. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job62: restore the disposable guest's network adapter.
$a = Get-NetAdapter | Select-Object -First 1
Enable-NetAdapter -Name $a.Name -Confirm:$false
Start-Sleep -Seconds 6
$b = Get-NetAdapter -Name $a.Name
"adapter after enable: $($b.Name) status=$($b.Status)"
$t = Test-NetConnection -ComputerName 192.168.2.90 -Port 8443 -WarningAction SilentlyContinue
"tcp to licence service reachable: $($t.TcpTestSucceeded)"
