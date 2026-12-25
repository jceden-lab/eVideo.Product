[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param(
    [Parameter(Mandatory = $true)]
    [string]$LanIp,

    [Parameter(Mandatory = $true)]
    [string]$AllowedCidr,

    [Parameter(Mandatory = $true)]
    [int]$Port,

    [Parameter(Mandatory = $true)]
    [string]$Profile
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "InternalTestFirewallCommon.ps1")

$lanAddress = Assert-EvideoPrivateLanIpv4 -LanIp $LanIp
$cidr = Assert-EvideoAllowedCidr -Cidr $AllowedCidr
$httpsPort = Assert-EvideoHttpsPort -Port $Port
$normalizedProfile = Assert-EvideoProfile -Profile $Profile

$rules = @(Get-EvideoFirewallRules)
if ($rules.Count -eq 0) {
    [ordered]@{ action = "remove"; removed = $false; reason = "exact rule not found" } | ConvertTo-Json -Depth 4
    return
}
if ($rules.Count -ne 1) {
    throw "More than one rule uses the exact U5-L1 display name. Refusing to remove anything."
}

Assert-EvideoFirewallRuleMatches -Rule $rules[0] -LanIp $lanAddress -AllowedCidr $cidr -Port $httpsPort -Profile $normalizedProfile
if (-not $PSCmdlet.ShouldProcess($rules[0].Name, "Remove only the verified U5-L1 firewall rule")) {
    [ordered]@{ action = "whatif"; removed = $false; name = [string]$rules[0].Name } | ConvertTo-Json -Depth 4
    return
}

Assert-EvideoAdministrator
Remove-NetFirewallRule -Name $rules[0].Name
$remaining = @(Get-EvideoFirewallRules)
if ($remaining.Count -ne 0) { throw "The U5-L1 firewall rule still exists after removal." }
[ordered]@{ action = "removed"; removed = $true; name = [string]$rules[0].Name } | ConvertTo-Json -Depth 4
