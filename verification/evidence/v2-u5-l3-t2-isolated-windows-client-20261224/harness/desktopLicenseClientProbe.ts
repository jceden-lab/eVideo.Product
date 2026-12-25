// EVIDEO-V2-U5-L3-T2 isolated client: exercises the REAL Desktop licence client module
// (toonflow/apps/desktop/src/license/licenseClient.ts, unmodified, copied verbatim into the guest)
// with its default global fetch. Usage: bun desktopLicenseClientProbe.ts <baseUrl> <modulePath> <label>
// Only a syntactically invalid access token and a synthetic non-existent account are used.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const baseUrl = process.argv[2];
const modulePath = process.argv[3];
const label = process.argv[4] ?? "desktop-license-client";

const moduleBytes = readFileSync(modulePath);
const mod = await import(pathToFileURL(modulePath).href);
const client = mod.createLicenseApiClient({ baseUrl });

const verify = await client.verify("ev-t2-probe-not-a-real-access-token");
const login = await client.login({
  userName: "ev-t2-probe-nonexistent-20261224",
  password: "ev-t2-synthetic-probe-only-0000",
  deviceKey: "ev-t2-synthetic-probe-device-key-0001",
  deviceName: "ev-t2-isolated-probe",
  platform: "windows",
});
const devices = await client.listDevices("ev-t2-probe-not-a-real-access-token");

console.log(JSON.stringify({
  label,
  module: "toonflow/apps/desktop/src/license/licenseClient.ts",
  moduleBytes: moduleBytes.length,
  moduleSha256: createHash("sha256").update(moduleBytes).digest("hex"),
  baseUrl,
  bunVersion: Bun.version,
  env: {
    NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null,
    NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS ?? null,
    NODE_TLS_REJECT_UNAUTHORIZED: process.env.NODE_TLS_REJECT_UNAUTHORIZED ?? null,
  },
  verifyWithInvalidToken: verify,
  loginWithNonexistentAccount: login,
  listDevicesWithInvalidToken: devices,
}));
