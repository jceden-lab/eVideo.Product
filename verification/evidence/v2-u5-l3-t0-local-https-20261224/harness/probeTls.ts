// EVIDEO-V2-U5-L3-T0：对已启动的本机回环 HTTPS 实例做只读探针。
// 只读取公开证书文件；管理员令牌仅从环境变量读取，绝不输出。
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { connect as tlsConnect } from "node:tls";

const host = "127.0.0.1";
const port = 8443;
const tlsDirectory = process.env.EV_PROBE_TLS_DIRECTORY!;
const adminToken = process.env.EV_PROBE_ADMIN_TOKEN ?? "";
if (!tlsDirectory) throw new Error("EV_PROBE_TLS_DIRECTORY is required");

const caPem = readFileSync(`${tlsDirectory}\\ca.pem`, "utf8");
const untrustedCaPem = readFileSync(`${tlsDirectory}\\untrusted-ca.pem`, "utf8");
const leafPem = readFileSync(`${tlsDirectory}\\leaf.pem`, "utf8");
const leaf = new X509Certificate(leafPem);
const ca = new X509Certificate(caPem);

const base = `https://${host}:${port}`;
const healthUrl = `${base}/api/license/health`;
const adminUrl = `${base}/api/license/admin/users/devices?userId=t0-probe-nonexistent`;

function message(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

const result: Record<string, unknown> = {
  probedAt: new Date().toISOString(),
  endpoint: `${host}:${port}`,
  certificateFacts: {
    subject: leaf.subject,
    issuer: leaf.issuer,
    san: leaf.subjectAltName,
    sanMatchesLoopbackIp: leaf.checkIP("127.0.0.1") !== undefined,
    sanMatchesLocalhostName: (() => { try { return leaf.checkHost("localhost") !== undefined; } catch { return false; } })(),
    issuedByCa: leaf.checkIssued(ca),
    signatureVerifiedByCaPublicKey: leaf.verify(ca.publicKey),
    validFrom: leaf.validFrom,
    validTo: leaf.validTo,
    fingerprintSha1: leaf.fingerprint,
    fingerprintSha256: leaf.fingerprint256,
    isCa: leaf.ca,
  },
};

// 1) 完整校验（正确 CA）访问 HTTPS health
try {
  const response = await fetch(healthUrl, { tls: { ca: caPem } } as any);
  const body = await response.json() as any;
  result.httpsHealthWithCorrectCa = { ok: response.status === 200 && body?.data?.status === "ok", status: response.status, code: body?.code, healthStatus: body?.data?.status };
} catch (error) {
  result.httpsHealthWithCorrectCa = { ok: false, error: message(error) };
}

// 2) 错误 CA：必须失败
try {
  const response = await fetch(healthUrl, { tls: { ca: untrustedCaPem } } as any);
  result.httpsHealthWithWrongCa = { ok: false, unexpectedStatus: response.status };
} catch (error) {
  result.httpsHealthWithWrongCa = { ok: true, rejected: true, error: message(error) };
}

// 3) 系统默认信任（未安装 CA）：必须失败
try {
  const response = await fetch(healthUrl);
  result.httpsHealthSystemTrustStore = { ok: false, unexpectedStatus: response.status };
} catch (error) {
  result.httpsHealthSystemTrustStore = { ok: true, rejected: true, error: message(error) };
}

// 4) 明文 HTTP 打 TLS 端口：必须失败
try {
  const response = await fetch(`http://${host}:${port}/api/license/health`);
  result.plainHttpToTlsPort = { ok: false, unexpectedStatus: response.status };
} catch (error) {
  result.plainHttpToTlsPort = { ok: true, rejected: true, error: message(error) };
}

function tlsAttempt(options: Record<string, unknown>) {
  return new Promise<Record<string, unknown>>(resolvePromise => {
    const socket = tlsConnect({ host, port, ca: caPem, ...options } as any);
    const timer = setTimeout(() => { socket.destroy(); resolvePromise({ connected: false, error: "TIMEOUT" }); }, 5000);
    socket.once("secureConnect", () => {
      clearTimeout(timer);
      const peer = socket.getPeerCertificate(true);
      const record = {
        connected: true,
        authorized: socket.authorized,
        authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
        protocol: socket.getProtocol(),
        cipher: socket.getCipher()?.name ?? null,
        peerSubject: peer?.subject?.CN ?? null,
        peerIssuer: peer?.issuer?.CN ?? null,
        peerSubjectAltName: peer?.subjectaltname ?? null,
      };
      socket.destroy();
      resolvePromise(record);
    });
    socket.once("error", error => { clearTimeout(timer); socket.destroy(); resolvePromise({ connected: false, error: message(error) }); });
  });
}

result.tls11Attempt = await tlsAttempt({ minVersion: "TLSv1", maxVersion: "TLSv1.1" });
result.tls12Attempt = await tlsAttempt({ minVersion: "TLSv1.2", maxVersion: "TLSv1.2" });
result.tls12PlusAttempt = await tlsAttempt({ minVersion: "TLSv1.2" });
result.tls13Attempt = await tlsAttempt({ minVersion: "TLSv1.3" });

// 5) 管理 API 访问控制（只读端点，不创建任何记录）
async function adminProbe(name: string, init: RequestInit) {
  try {
    const response = await fetch(adminUrl, { ...init, tls: { ca: caPem } } as any);
    const text = await response.text();
    let code: string | null = null;
    let deviceCount: number | null = null;
    try {
      const parsed = JSON.parse(text) as any;
      code = parsed?.code ?? null;
      if (Array.isArray(parsed?.data?.devices)) deviceCount = parsed.data.devices.length;
    } catch { /* 非 JSON 响应 */ }
    result[name] = { status: response.status, code, deviceCount };
  } catch (error) {
    result[name] = { error: message(error) };
  }
}

await adminProbe("adminNoBearer", { method: "GET" });
await adminProbe("adminWrongBearer", { method: "GET", headers: { authorization: "Bearer " + "0".repeat(64) } });
await adminProbe("adminSpoofedForwardHeadersNoBearer", {
  method: "GET",
  headers: { "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.9", forwarded: "for=203.0.113.9" },
});
if (adminToken) {
  await adminProbe("adminValidBearer", { method: "GET", headers: { authorization: `Bearer ${adminToken}` } });
  await adminProbe("adminValidBearerSpoofedForwardHeaders", {
    method: "GET",
    headers: { authorization: `Bearer ${adminToken}`, "x-forwarded-for": "203.0.113.9", forwarded: "for=203.0.113.9" },
  });
} else {
  result.adminValidBearer = { skipped: "EV_PROBE_ADMIN_TOKEN not set" };
}

console.log(JSON.stringify(result, null, 2));
