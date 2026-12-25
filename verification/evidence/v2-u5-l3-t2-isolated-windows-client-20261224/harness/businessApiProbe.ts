// EVIDEO-V2-U5-L3-T2 isolated client: unauthenticated licence API / admin API probe (guest side).
// Usage: bun businessApiProbe.ts <baseUrl> <label>
// Uses only synthetic, non-existent identifiers; creates no account, tenant, device or session.
import { createHash } from "node:crypto";

const baseUrl = (process.argv[2] ?? "").replace(/\/+$/u, "");
const label = process.argv[3] ?? "business-api";

interface ProbeResult {
  name: string;
  method: string;
  path: string;
  status: number | null;
  code: number | null;
  errorCode: string | null;
  message: string | null;
  bodyBytes: number | null;
  bodySha256: string | null;
  headers: Record<string, string>;
  elapsedMs: number;
  networkError: string | null;
}

async function probe(name: string, method: string, path: string, init?: { body?: string; token?: string }): Promise<ProbeResult> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (init?.body !== undefined) headers["content-type"] = "application/json";
  if (init?.token) headers.authorization = `Bearer ${init.token}`;
  const started = performance.now();
  try {
    const response = await fetch(`${baseUrl}${path}`, { method, headers, body: init?.body, redirect: "manual" });
    const text = await response.text();
    let parsed: any = null;
    try { parsed = JSON.parse(text); } catch { parsed = null; }
    const collected: Record<string, string> = {};
    for (const key of ["content-type", "cache-control", "x-content-type-options", "content-length", "x-powered-by", "server"]) {
      const value = response.headers.get(key);
      if (value !== null) collected[key] = value;
    }
    return {
      name, method, path,
      status: response.status,
      code: typeof parsed?.code === "number" ? parsed.code : null,
      errorCode: typeof parsed?.errorCode === "string" ? parsed.errorCode : null,
      message: typeof parsed?.message === "string" ? parsed.message : null,
      bodyBytes: Buffer.byteLength(text, "utf8"),
      bodySha256: createHash("sha256").update(text, "utf8").digest("hex"),
      headers: collected,
      elapsedMs: Math.round(performance.now() - started),
      networkError: null,
    };
  } catch (error: any) {
    return {
      name, method, path,
      status: null, code: null, errorCode: null, message: null, bodyBytes: null, bodySha256: null, headers: {},
      elapsedMs: Math.round(performance.now() - started),
      networkError: `${error?.name ?? "Error"}:${error?.code ?? ""}:${String(error?.message ?? error).slice(0, 200)}`,
    };
  }
}

// Synthetic, non-existent identities only. Nothing in this payload is a real credential.
const syntheticLogin = JSON.stringify({
  userName: "ev-t2-probe-nonexistent-20261224",
  password: "ev-t2-synthetic-probe-only-0000",
  deviceKey: "ev-t2-synthetic-probe-device-key-0001",
  deviceName: "ev-t2-isolated-probe",
  platform: "windows",
});

const results: ProbeResult[] = [];
results.push(await probe("health", "GET", "/api/license/health"));
results.push(await probe("verifyWithoutCredential", "GET", "/api/license/auth/verify"));
results.push(await probe("loginNonexistentSyntheticAccount", "POST", "/api/license/auth/login", { body: syntheticLogin }));
results.push(await probe("adminListDevicesNoBearer", "GET", "/api/license/admin/users/devices?userId=ev-t2-probe-nonexistent"));
results.push(await probe("adminListDevicesBogusBearer", "GET", "/api/license/admin/users/devices?userId=ev-t2-probe-nonexistent", { token: "ev-t2-probe-not-a-real-admin-token-0000" }));
results.push(await probe("adminCreateTenantNoBearer", "POST", "/api/license/admin/tenants", { body: JSON.stringify({ name: "ev-t2-probe-must-not-exist" }) }));
results.push(await probe("unknownRouteBaseline", "GET", "/api/license/ev-t2-unknown-route"));

console.log(JSON.stringify({
  label,
  baseUrl,
  bunVersion: Bun.version,
  env: {
    NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null,
    NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS ?? null,
    NODE_TLS_REJECT_UNAUTHORIZED: process.env.NODE_TLS_REJECT_UNAUTHORIZED ?? null,
  },
  results,
}));
