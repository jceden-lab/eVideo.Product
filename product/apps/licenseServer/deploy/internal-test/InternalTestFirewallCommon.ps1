$script:EvideoFirewallRuleName = "eVideo V2 Internal Test License HTTPS"
$script:EvideoFirewallRuleGroup = "eVideo V2 Internal Test"
$script:EvideoFirewallRuleMarker = "eVideo U5-L1 internal-test: approved tester subnet to LAN HTTPS proxy only; never opens 8092 or admin API."

function Assert-EvideoAdministrator {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw "This firewall operation requires an elevated PowerShell session."
    }
}

function ConvertTo-EvideoIPv4 {
    param([string]$Value, [string]$Label)
    if ([string]::IsNullOrWhiteSpace($Value)) { throw "$Label is required." }
    $address = $null
    if (-not [System.Net.IPAddress]::TryParse($Value, [ref]$address)) { throw "$Label must be an IPv4 address." }
    if ($address.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork -or $address.ToString() -ne $Value) {
        throw "$Label must be a canonical IPv4 address."
    }
    return $address
}

function Test-EvideoPrivateLanIPv4 {
    param([System.Net.IPAddress]$Address)
    $bytes = $Address.GetAddressBytes()
    if ($bytes[3] -eq 0 -or $bytes[3] -eq 255) { return $false }
    if ($bytes[0] -eq 10) { return $true }
    if ($bytes[0] -eq 172 -and $bytes[1] -ge 16 -and $bytes[1] -le 31) { return $true }
    if ($bytes[0] -eq 192 -and $bytes[1] -eq 168) { return $true }
    return $false
}

function Assert-EvideoPrivateLanIpv4 {
    param([string]$LanIp)
    $address = ConvertTo-EvideoIPv4 -Value $LanIp -Label "LanIp"
    if (-not (Test-EvideoPrivateLanIPv4 -Address $address)) {
        throw "LanIp must be an RFC1918 private IPv4 host address."
    }
    return $address.ToString()
}

function Assert-EvideoAllowedCidr {
    param([string]$Cidr)
    if ([string]::IsNullOrWhiteSpace($Cidr) -or $Cidr -notmatch "^(?<ip>[^/]+)/(?<prefix>\d{1,2})$") {
        throw "AllowedCidr must be an IPv4 CIDR inside a narrow RFC1918 subnet."
    }
    $address = ConvertTo-EvideoIPv4 -Value $Matches.ip -Label "AllowedCidr address"
    $prefix = [int]$Matches.prefix
    if (-not (Test-EvideoPrivateLanIPv4 -Address $address) -or $prefix -lt 24 -or $prefix -gt 32) {
        throw "AllowedCidr must be a narrow RFC1918 subnet (/24 to /32); broad or public ranges are rejected."
    }
    return ($address.ToString() + "/" + $prefix)
}

function Assert-EvideoHttpsPort {
    param([int]$Port)
    if ($Port -lt 1024 -or $Port -gt 65535 -or $Port -eq 8092) {
        throw "Port must be 1024-65535 and must not be the loopback License Server port 8092."
    }
    return $Port
}

function Assert-EvideoProfile {
    param([string]$Profile)
    if ([string]::IsNullOrWhiteSpace($Profile)) { throw "Profile is required." }
    $parts = @($Profile.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    if ($parts.Count -eq 0) { throw "Profile is required." }
    foreach ($part in $parts) {
        if ($part -notin @("Domain", "Private")) {
            throw "Profile may contain only Domain and/or Private; Public and Any are rejected."
        }
    }
    return ((@($parts | Sort-Object -Unique)) -join ",")
}

function Get-EvideoFirewallRules {
    return @(Get-NetFirewallRule -DisplayName $script:EvideoFirewallRuleName -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -eq $script:EvideoFirewallRuleName })
}

function ConvertTo-EvideoNormalizedSet {
    param($Value)
    return @($Value | ForEach-Object { [string]$_ } | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Sort-Object -Unique)
}

function Assert-EvideoFirewallRuleMatches {
    param(
        [object]$Rule,
        [string]$LanIp,
        [string]$AllowedCidr,
        [int]$Port,
        [string]$Profile
    )
    $addressFilter = Get-NetFirewallAddressFilter -AssociatedNetFirewallRule $Rule
    $portFilter = Get-NetFirewallPortFilter -AssociatedNetFirewallRule $Rule
    $errors = [System.Collections.Generic.List[string]]::new()
    if ($Rule.DisplayName -ne $script:EvideoFirewallRuleName) { $errors.Add("DisplayName mismatch") }
    if ($Rule.Group -ne $script:EvideoFirewallRuleGroup) { $errors.Add("Group mismatch") }
    if ([string]$Rule.Direction -ne "Inbound") { $errors.Add("Direction is not Inbound") }
    if ([string]$Rule.Action -ne "Allow") { $errors.Add("Action is not Allow") }
    if ([string]$Rule.Enabled -ne "True") { $errors.Add("Rule is not enabled") }
    if ([string]$Rule.EdgeTraversalPolicy -ne "Block") { $errors.Add("Edge traversal is not blocked") }
    if ([string]$Rule.Description -notlike "*U5-L1*") { $errors.Add("Description marker missing") }
    if ([string]$portFilter.Protocol -ne "TCP") { $errors.Add("Protocol is not TCP") }
    if ((@(ConvertTo-EvideoNormalizedSet $portFilter.LocalPort) -join ",") -ne ([string]$Port)) { $errors.Add("LocalPort mismatch") }
    if ((@(ConvertTo-EvideoNormalizedSet $addressFilter.LocalAddress) -join ",") -ne $LanIp) { $errors.Add("LocalAddress mismatch") }
    if ((@(ConvertTo-EvideoNormalizedSet $addressFilter.RemoteAddress) -join ",") -ne $AllowedCidr) { $errors.Add("RemoteAddress mismatch") }
    $actualProfile = (@(ConvertTo-EvideoNormalizedSet ([string]$Rule.Profile -replace "\s", "" -split ",")) -join ",")
    if ($actualProfile -ne $Profile) { $errors.Add("Profile mismatch") }
    if ($errors.Count -gt 0) {
        throw ("Existing firewall rule does not match the expected U5-L1 rule: " + ($errors -join "; "))
    }
}

function Get-EvideoFirewallRuleView {
    param([object]$Rule)
    $addressFilter = Get-NetFirewallAddressFilter -AssociatedNetFirewallRule $Rule
    $portFilter = Get-NetFirewallPortFilter -AssociatedNetFirewallRule $Rule
    return [ordered]@{
        name = [string]$Rule.Name
        displayName = [string]$Rule.DisplayName
        group = [string]$Rule.Group
        description = [string]$Rule.Description
        direction = [string]$Rule.Direction
        action = [string]$Rule.Action
        enabled = [string]$Rule.Enabled
        profile = [string]$Rule.Profile
        edgeTraversalPolicy = [string]$Rule.EdgeTraversalPolicy
        protocol = [string]$portFilter.Protocol
        localPort = @($portFilter.LocalPort)
        localAddress = @($addressFilter.LocalAddress)
        remoteAddress = @($addressFilter.RemoteAddress)
    }
}
