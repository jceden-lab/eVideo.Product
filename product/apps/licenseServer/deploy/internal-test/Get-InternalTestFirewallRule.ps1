[CmdletBinding()]
param(
    [string]$LanIp,
    [string]$AllowedCidr,
    [int]$Port = 0,
    [string]$Profile
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "InternalTestFirewallCommon.ps1")

$expectedLanIp = $null
$expectedCidr = $null
$expectedPort = 0
$expectedProfile = $null
if ($LanIp) { $expectedLanIp = Assert-EvideoPrivateLanIpv4 -LanIp $LanIp }
if ($AllowedCidr) { $expectedCidr = Assert-EvideoAllowedCidr -Cidr $AllowedCidr }
if ($Port -ne 0) { $expectedPort = Assert-EvideoHttpsPort -Port $Port }
if ($Profile) { $expectedProfile = Assert-EvideoProfile -Profile $Profile }

$rules = @(Get-EvideoFirewallRules)
$views = @($rules | ForEach-Object { Get-EvideoFirewallRuleView -Rule $_ })
$compliant = $null
if ($rules.Count -eq 1 -and $expectedLanIp -and $expectedCidr -and $expectedPort -gt 0 -and $expectedProfile) {
    try {
        Assert-EvideoFirewallRuleMatches -Rule $rules[0] -LanIp $expectedLanIp -AllowedCidr $expectedCidr -Port $expectedPort -Profile $expectedProfile
        $compliant = $true
    } catch {
        $compliant = $false
    }
}

[ordered]@{
    action = "inspect"
    displayName = $script:EvideoFirewallRuleName
    group = $script:EvideoFirewallRuleGroup
    exists = ($rules.Count -gt 0)
    count = $rules.Count
    rules = $views
    compliant = $compliant
} | ConvertTo-Json -Depth 8
