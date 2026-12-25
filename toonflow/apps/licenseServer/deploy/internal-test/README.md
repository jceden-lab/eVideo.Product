# U5-L1 internal-test License Server deployment assets

These files are templates and scripts only. They have **not** been executed against the owner's real Windows host, real LAN, real certificate or real firewall.

- `Manage-InternalTestLicenseServer.ps1`: loopback-only `internal-test` lifecycle/health script.
- `owner-inputs.template.json`: placeholders the owner must confirm before U5-L3.
- `Add/Get/Remove-InternalTestFirewallRule.ps1`: exact-name, narrow-subnet firewall scripts.
- `Test-InternalTestCertificate.ps1`, `Test-InternalTestTlsEndpoint.ps1`: certificate/TLS preflight without weakening validation.
- `../nginxRateLimit.txt`: strict six-route LAN HTTPS reverse proxy template (not validated against live nginx).

Authoritative operating instructions and the unexecuted acceptance checklist:
`docs/eVideoV2U5L1InternalTestLicenseOperations.md`.
