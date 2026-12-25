"""Scan sealed-candidate text evidence for credentials and verify screenshot masking."""

from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "redaction-scan.json"
TEXT_SUFFIXES = {".md", ".json", ".txt", ".ps1", ".py"}
PATTERNS = {
    "synthetic_password": re.compile("R4Fix" + "-Synthetic-" + r"2026!"),
    "deterministic_admin_seed": re.compile("r4fix" + "-synthetic-" + "local-admin"),
    "access_token": re.compile(r"\bevat_[A-Za-z0-9]{10,}"),
    "refresh_token": re.compile(r"\bevrt_[A-Za-z0-9]{10,}"),
    "bearer_value": re.compile(r"Bearer\s+[A-Za-z0-9._~+/-]{16,}", re.IGNORECASE),
    "private_key_block": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "admin_token_literal": re.compile(r"EV_LICENSE_ADMIN_TOKEN\s*=\s*['\"][0-9a-fA-F]{32,}['\"]"),
}


def main() -> None:
    hits: list[dict[str, object]] = []
    scanned = 0
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        scanned += 1
        for name, pattern in PATTERNS.items():
            for match in pattern.finditer(text):
                hits.append({
                    "file": str(path.relative_to(ROOT)).replace("\\", "/"),
                    "pattern": name,
                    "offset": match.start(),
                })

    screenshots = []
    for path in sorted((ROOT / "screenshots").glob("*.png")):
        with Image.open(path) as image:
            rgb = image.convert("RGB")
            width, height = rgb.size
            pixels = rgb.load()
            masked = all(pixels[x, y] == (232, 234, 238) for x in range(0, min(290, width), 10)
                         for y in range(max(0, height - 75), height, 10))
            screenshots.append({
                "file": path.name,
                "width": width,
                "height": height,
                "profile_footer_masked": masked,
            })

    result = {
        "schemaVersion": 1,
        "scannedTextFiles": scanned,
        "patterns": sorted(PATTERNS),
        "hits": hits,
        "hitCount": len(hits),
        "screenshots": screenshots,
        "allScreenshotFootersMasked": all(item["profile_footer_masked"] for item in screenshots),
        "ok": len(hits) == 0 and all(item["profile_footer_masked"] for item in screenshots),
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
