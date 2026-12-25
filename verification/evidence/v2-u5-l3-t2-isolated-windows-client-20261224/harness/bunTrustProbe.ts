// EVIDEO-V2-U5-L3-T2 isolated client: Bun 1.4.4 certificate-trust and HTTPS probe (guest side).
// Usage: bun bunTrustProbe.ts <url> <caPemPath> <label>
// Prints one JSON line. No tokens, no private keys, no certificate bodies.
import { readFileSync } from "node:fs";
import { getCACertificates } from "node:tls";

const url = process.argv[2];
const caPath = process.argv[3];
const label = process.argv[4] ?? "probe";

function normalize(pem: string): string {
  return pem.replace(/\r/g, "").split("\n").map(line => line.trim()).filter(line => line.length > 0).join("\n");
}

const caPem = normalize(readFileSync(caPath, "utf8"));
const counts: Record<string, number> = {};
const caPresent: Record<string, boolean> = {};
for (const scope of ["default", "system", "bundled"] as const) {
  try {
    const list = getCACertificates(scope) as string[];
    counts[scope] = list.length;
    caPresent[scope] = list.some(entry => normalize(entry) === caPem);
  } catch {
    counts[scope] = -1;
    caPresent[scope] = false;
  }
}

let fetchResult: Record<string, unknown>;
try {
  const response = await fetch(url, { method: "GET" });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  fetchResult = {
    ok: response.ok,
    status: response.status,
    code: parsed?.code ?? null,
    dataStatus: parsed?.data?.status ?? null,
  };
} catch (error: any) {
  fetchResult = {
    ok: false,
    errorName: error?.name ?? null,
    errorCode: error?.code ?? null,
    errorMessage: String(error?.message ?? error).slice(0, 300),
  };
}

console.log(JSON.stringify({
  label,
  bunVersion: Bun.version,
  bunRevision: (Bun as any).revision ?? null,
  url,
  env: {
    NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null,
    NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS ?? null,
    NODE_TLS_REJECT_UNAUTHORIZED: process.env.NODE_TLS_REJECT_UNAUTHORIZED ?? null,
    SSL_CERT_FILE: process.env.SSL_CERT_FILE ?? null,
  },
  caCertificateCounts: counts,
  caPemPresentInScope: caPresent,
  fetch: fetchResult,
}));
