// EVIDEO-V2-U5-L3-T1c: exercises the real Desktop license client module with its default global fetch.
// Usage: bun desktopLicenseFetchProbe.ts <baseUrl>
// Uses only a syntactically invalid access token and a synthetic non-existent account; creates nothing.
import { createLicenseApiClient } from "../../../../toonflow/apps/desktop/src/license/licenseClient.ts";

const baseUrl = process.argv[2];
const client = createLicenseApiClient({ baseUrl });

const verify = await client.verify("ev-probe-not-a-real-access-token");
const login = await client.login({
  userName: "ev-probe-nonexistent-user",
  password: "ev-probe-not-a-real-password",
  deviceKey: "ev-probe-device-key",
  deviceName: "ev-probe",
  platform: "windows",
});
const devices = await client.listDevices("ev-probe-not-a-real-access-token");

console.log(JSON.stringify({
  module: "toonflow/apps/desktop/src/license/licenseClient.ts",
  baseUrl,
  bunVersion: Bun.version,
  env: {
    NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null,
    NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS ?? null,
  },
  verifyWithInvalidToken: verify,
  loginWithNonexistentAccount: login,
  listDevicesWithInvalidToken: devices,
}));
