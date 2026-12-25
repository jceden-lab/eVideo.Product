// EVIDEO-V2-U5-L3-T1c negative control: a leaf signed by an unrelated control CA must still be rejected
// even when NODE_USE_SYSTEM_CA=1 and the T0 CA is installed in CurrentUser\Root.
// Usage: bun wrongCaProbe.ts <leafPem> <leafKeyPem> <t0CaPem> <label>
import { readFileSync } from "node:fs";
import { getCACertificates } from "node:tls";

const [leafPath, keyPath, t0CaPath, label] = process.argv.slice(2);
const normalize = (pem: string) => pem.replace(/\r/g, "").split("\n").map(l => l.trim()).filter(Boolean).join("\n");

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  tls: { cert: readFileSync(leafPath, "utf8"), key: readFileSync(keyPath, "utf8") },
  fetch() { return new Response("ok"); },
});

const t0Ca = normalize(readFileSync(t0CaPath, "utf8"));
const system = getCACertificates("system") as string[];
let fetchResult: Record<string, unknown>;
try {
  const response = await fetch(`https://127.0.0.1:${server.port}/`);
  fetchResult = { ok: response.ok, status: response.status };
} catch (error: any) {
  fetchResult = { ok: false, errorName: error?.name ?? null, errorCode: error?.code ?? null, errorMessage: String(error?.message ?? error).slice(0, 300) };
}
server.stop(true);

console.log(JSON.stringify({
  label,
  bunVersion: Bun.version,
  env: { NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null },
  trustedSystemCount: system.length,
  t0CaPresentInSystemScope: system.some(entry => normalize(entry) === t0Ca),
  serverPort: server.port ?? null,
  fetch: fetchResult,
}));
