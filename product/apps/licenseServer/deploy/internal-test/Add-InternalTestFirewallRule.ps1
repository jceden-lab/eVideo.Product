[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param(
    [Parameter(Mandatory = $true)]
    [string]$LanIp,

    [Parameter(Mandatory = $true)]
    [string]$AllowedCidr,

    [int]$Port = 8443,

    [string]$Profile = "Private"
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "InternalTestFirewallCommon.ps1")

$lanAddress = Assert-EvideoPrivateLanIpv4 -LanIp $LanIp
$cidr = Assert-EvideoAllowedCidr -Cidr $AllowedCidr
$httpsPort = Assert-EvideoHttpsPort -Port $Port
$normalizedProfile = Assert-EvideoProfile -Profile $Profile

$existing = @(Get-EvideoFirewallRules)
if ($existing.Count -gt 0) {
    throw "A firewall rule with the exact U5-L1 name already exists. Inspect or remove it explicitly; this script never overwrites rules."
}

$target = $lanAddress + ":" + $httpsPort
if (-not $PSCmdlet.ShouldProcess($target, "Create inbound TCP firewall rule for the approved tester subnet only")) {
    [ordered]@{
        action = "whatif"
        displayName = $script:EvideoFirewallRuleName
        group = $script:EvideoFirewallRuleGroup
        localAddress = $lanAddress
        localPort = $httpsPort
        remoteAddress = $cidr
        profile = $normalizedProfile
    } | ConvertTo-Json -Depth 4
    return
}

Assert-EvideoAdministrator
$created = New-NetFirewallRule `
    -DisplayName $script:EvideoFirewallRuleName `
    -Group $script:EvideoFirewallRuleGroup `
    -Description $script:EvideoFirewallRuleMarker `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalAddress $lanAddress `
    -LocalPort $httpsPort `
    -RemoteAddress $cidr `
    -Profile $normalizedProfile `
    -EdgeTraversalPolicy Block `
    -Enabled True

Assert-EvideoFirewallRuleMatches -Rule $created -LanIp $lanAddress -AllowedCidr $cidr -Port $httpsPort -Profile $normalizedProfile
[ordered]@{
    action = "created"
    rule = Get-EvideoFirewallRuleView -Rule $created
} | ConvertTo-Json -Depth 6
