"""Compare R4 post-run host protection baseline with this round's read-only snapshot."""

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[4]
OLD = ROOT / "verification/evidence/v2-r4-clean-windows-20261224/data/host-baseline-after.json"
NEW = ROOT / "verification/evidence/v2-r4-fix-20261225/data/host-protection-after.json"
OUT = ROOT / "verification/evidence/v2-r4-fix-20261225/data/host-protection-compare.json"


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def main() -> None:
    old = json.loads(OLD.read_text(encoding="utf-8-sig"))
    new = json.loads(NEW.read_text(encoding="utf-8-sig"))
    fields = {
        "protectedProcesses": (old["protectedProcesses"], new["protectedProcesses"]),
        "listeners": (old["listeners"], new["listeners"]),
        "health": (old["health"], new["health"]),
        "firewall": (old["firewall"], new["firewall"]),
        "environment": (old["environment"], new["environment"]),
        "certificateStores": (old["certificateStores"], new["certificateStores"]),
        "defaultRoutes": (old["network"]["defaultRoutes"], new["network"]["defaultRoutes"]),
        "hostsFileSha256": (old["network"]["hostsFileSha256"], new["network"]["hostsFileSha256"]),
        "dnsServers": (old["network"]["dnsServers"], new["network"]["dnsServers"]),
        "ipv4": (old["network"]["ipv4"], new["network"]["ipv4"]),
        "installer": (old["installer"], new["installer"]),
        "gitBranchAndHead": (
            [old["git"]["branch"], old["git"]["head"]],
            [new["git"]["branch"], new["git"]["head"]],
        ),
        "hostAppData": (old["hostAppData"], new["hostAppData"]),
        "hyperV": (old["hyperV"], new["hyperV"]),
        "sandboxProcesses": (old["sandboxProcesses"], new["sandboxProcesses"]),
    }
    result = {
        "comparedTo": "v2-r4-clean-windows-20261224/data/host-baseline-after.json",
        "capturedAt": new["capturedAt"],
        "semanticComparison": {key: canonical(left) == canonical(right) for key, (left, right) in fields.items()},
        "gitPorcelainLines": {"r4After": old["git"]["porcelainLines"], "r4FixAfter": new["git"]["porcelainLines"]},
        "dhcpLeaseAfter": new["network"]["dhcp"],
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
