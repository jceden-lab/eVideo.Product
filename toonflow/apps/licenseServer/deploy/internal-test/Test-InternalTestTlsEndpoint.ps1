[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$LanIp,

    [int]$Port = 8443
)

$ErrorActionPreference = "Stop"
$result = [ordered]@{
    action = "tls-endpoint-preflight"
    ok = $false
    endpoint = $LanIp + ":" + $Port
    tlsValidation = "system-default"
    errors = @()
}
$errors = [System.Collections.Generic.List[string]]::new()

try {
    $address = $null
    if (-not [System.Net.IPAddress]::TryParse($LanIp, [ref]$address) -or
        $address.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
        throw "LanIp must be an IPv4 address."
    }
    if ($Port -lt 1024 -or $Port -gt 65535 -or $Port -eq 8092) {
        throw "Port must be 1024-65535 and must not be 8092."
    }
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $client.Connect($address, $Port)
        $stream = New-Object System.Net.Security.SslStream($client.GetStream(), $false)
        try {
            # No custom validation callback: use the OS trust store and hostname/IP validation.
            $stream.AuthenticateAsClient($address.ToString())
            $result.ok = $true
            $result.tlsProtocol = [string]$stream.SslProtocol
            $result.authenticated = [bool]$stream.IsAuthenticated
            $remote = $stream.RemoteCertificate
            if ($remote) {
                $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($remote)
                $result.certificateSubject = $certificate.Subject
                $result.certificateIssuer = $certificate.Issuer
                $result.certificateNotAfter = $certificate.NotAfter.ToUniversalTime().ToString("o")
            }
        } finally {
            $stream.Dispose()
        }
    } finally {
        $client.Close()
    }
} catch {
    $errors.Add($_.Exception.Message)
}

$result.errors = @($errors)
if (-not $result.ok) { $result.ok = $false }
$result | ConvertTo-Json -Depth 6
if (-not $result.ok) { exit 1 }
