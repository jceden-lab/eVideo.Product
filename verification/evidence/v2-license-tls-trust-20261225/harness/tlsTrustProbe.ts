// 只读探针（2026-12-25，开发机）：用修复后的 Desktop 授权客户端向当前内测授权服务发一次 verify。
// 探针只发送一个格式合法但服务器不存在的访问令牌：服务端只做令牌哈希查找并返回 401 ACCESS_TOKEN_INVALID，
// 不写审计、不改账号/设备/会话（已用只读 SQLite 查询复核）。不读取任何真实凭据。
import { createLicenseApiClient } from "../../../../product/apps/desktop/src/license/licenseClient.ts";
import { loadLicenseTrustedCaCertificates } from "../../../../product/apps/desktop/src/license/licenseSystemTrust.ts";

const baseUrl = process.argv[2] ?? "https://192.168.2.90:8443";
const probeToken = `evat_${"x".repeat(43)}`;
const trusted = loadLicenseTrustedCaCertificates();
const before = await createLicenseApiClient({ baseUrl, timeoutMs: 8_000, trustedCaCertificates: [] }).verify(probeToken);
const after = await createLicenseApiClient({ baseUrl, timeoutMs: 8_000 }).verify(probeToken);
console.log(JSON.stringify({
  capturedAt: new Date().toISOString(),
  environment: "development machine (owner PC), child process without NODE_USE_SYSTEM_CA",
  target: `${baseUrl}/api/license/auth/verify`,
  processEnvNodeUseSystemCa: process.env.NODE_USE_SYSTEM_CA ?? null,
  trustedCaCertificatesLoaded: trusted?.length ?? 0,
  beforeFixEquivalent: before,
  afterFixDefaultTrust: after,
}, null, 2));
