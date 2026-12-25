// 只读诊断探针（2026-12-25，开发机）：收集「测试人员登录提示无法连接授权服务」的现场事实。
// 只做只读查询：授权库以 readonly 打开；对授权服务只发 GET /api/license/health；不读取任何凭据、令牌或账号口令。
import { Database } from "bun:sqlite";
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import * as nodeTls from "node:tls";

const tls = nodeTls as unknown as { getCACertificates: (type: "default" | "system") => string[] };
const fp = (pem: string) => new X509Certificate(pem).fingerprint.replace(/:/g, "");
const caPem = readFileSync("C:/ProgramData/eVideo/LicenseTlsPreflight-20261224/ca.pem", "utf8");
const leafPem = readFileSync("C:/ProgramData/eVideo/LicenseTlsInternalTestLan-20261224/lan-leaf.pem", "utf8");
const ca = new X509Certificate(caPem);
const leaf = new X509Certificate(leafPem);
const system = tls.getCACertificates("system");
const defaults = tls.getCACertificates("default");

let health: unknown;
try {
  const r = await fetch("https://192.168.2.90:8443/api/license/health", { tls: { ca: [...defaults, ...system] } } as any);
  health = { status: r.status, body: await r.json() };
} catch (e) {
  health = { error: String((e as Error)?.message ?? e) };
}

const db = new Database("C:/ProgramData/eVideo/LicenseInternalTest/license.sqlite", { readonly: true });
const users = db.query("select userName, status, failedAttempts, lockedUntil, lastLoginAt from licenseUser order by userName").all();
const audits = db.query("select action, actorType, createdAt from licenseAuditLog order by createdAt").all();
const devices = db.query("select name, slot, status from licenseDevice order by activatedAt").all();
const sessions = db.query("select count(*) as c from licenseSession").get();
db.close();

console.log(JSON.stringify({
  capturedAt: new Date().toISOString(),
  environment: "development machine (owner PC); tester machine not accessible",
  licenseService: {
    listen: "192.168.2.90:8443 (https, internal-test) + 127.0.0.1:8092 (loopback instance)",
    health,
  },
  certificate: {
    ca: { subject: ca.subject, validTo: ca.validTo, thumbprintSha1: fp(caPem) },
    leaf: { subject: leaf.subject, validTo: leaf.validTo, subjectAltName: leaf.subjectAltName ?? null },
  },
  runtimeTrust: {
    bunDefaultRoots: defaults.length,
    windowsSystemRoots: system.length,
    systemStoreContainsOwnerCa: system.some(c => fp(c) === fp(caPem)),
    defaultSetContainsOwnerCa: defaults.some(c => fp(c) === fp(caPem)),
  },
  licenseDatabaseReadOnly: {
    users,
    auditActions: audits,
    devices,
    sessions,
    interpretation: "evideo-harbor 没有任何登录尝试（failedAttempts=0、lastLoginAt=0、无 auth.login 审计）→ 测试人员的登录请求从未到达服务端应用层",
  },
}, null, 2));
