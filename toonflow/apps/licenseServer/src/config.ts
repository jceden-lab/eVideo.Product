import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute, parse as parsePath, relative, resolve } from "node:path";
import { z } from "zod";

// 产品决策：每个账号最多激活两台设备，按账号独立计算，不随部署配置变化。
export const maxDevicesPerAccount = 2;
export const licenseServerEnvironments = ["production", "internal-test"] as const;
export type LicenseServerEnvironment = (typeof licenseServerEnvironments)[number];

// D-RR-23 / U5-L3A：内置 HTTPS 只读取负责人本机仓库外的 PEM 文件，上限 128 KiB。
export const licenseTlsFileMaxBytes = 128 * 1024;

const licenseServerEnvironmentSchema = z.enum(licenseServerEnvironments);

export const accountNameSchema = z.string().trim().normalize("NFKC").min(1).max(64).regex(/^[^\s\u0000-\u001f\u007f]+$/, "账号不能包含空白或控制字符");
export const passwordSchema = z.string().min(8).max(128);
export const deviceKeySchema = z.string().min(1).max(128).regex(/^[\x21-\x7e]+$/, "deviceKey 必须是可见 ASCII 字符");
export const deviceNameSchema = z.string().trim().max(64);
export const platformSchema = z.string().trim().max(32);

const envSchema = z.object({
  EV_LICENSE_ENVIRONMENT: licenseServerEnvironmentSchema.default("production"),
  EV_LICENSE_HOST: z.string().trim().min(1).default("127.0.0.1"),
  EV_LICENSE_PORT: z.coerce.number().int().min(1).max(65535).default(8092),
  EV_LICENSE_ADMIN_TOKEN: z.string().min(32, "EV_LICENSE_ADMIN_TOKEN 至少 32 个字符").max(512),
  EV_LICENSE_ACCESS_TTL_SECONDS: z.coerce.number().int().min(1).max(3600).default(900),
  EV_LICENSE_REFRESH_TTL_SECONDS: z.coerce.number().int().min(1).max(7776000).default(2592000),
  EV_LICENSE_SESSION_MAX_SECONDS: z.coerce.number().int().min(1).max(31536000).default(7776000),
  EV_LICENSE_LOGIN_MAX_FAILURES: z.coerce.number().int().min(1).max(100).default(5),
  EV_LICENSE_LOGIN_LOCK_SECONDS: z.coerce.number().int().min(1).max(86400).default(900),
  EV_LICENSE_LOGIN_RATE_LIMIT: z.coerce.number().int().min(0).max(100000).default(120),
  EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS: z.coerce.number().int().min(1).max(86400).default(600),
});

export interface LicenseServiceConfig {
  environment: LicenseServerEnvironment;
  host: string;
  port: number;
  dataDirectory: string;
  adminToken: string;
  accessTokenTtlMs: number;
  refreshTokenTtlMs: number;
  sessionMaxTtlMs: number;
  loginMaxFailures: number;
  loginLockMs: number;
  loginRateLimit: number;
  loginRateWindowMs: number;
  tls: LicenseTlsConfig | null;
}

export interface LicenseTlsConfig {
  certFile: string;
  keyFile: string;
}

function isSameOrInside(candidate: string, parent: string): boolean {
  const relation = relative(parent.toLowerCase(), candidate.toLowerCase());
  return relation === "" || (!relation.startsWith("..") && !isAbsolute(relation));
}

function normalizePathForCompare(value: string): string {
  const withoutDevicePrefix = value.replace(/^\\\\\?\\/u, "");
  return withoutDevicePrefix.replace(/[\\/]+$/u, "").toLowerCase();
}

// 仓库根目录：toonflow/apps/licenseServer/src -> ../../../..（toonflow 的上一级）。
function repositoryRootDirectory(): string {
  return resolve(import.meta.dirname, "../../../..");
}

function isUnsafeTlsPathSyntax(candidate: string): boolean {
  if (candidate.includes("\0")) return true;
  // Windows 设备命名空间（\\?\、\\.\）与 UNC 网络路径都不接受。
  return /^[\\/]{2}/u.test(candidate);
}

// 证书/私钥路径校验：绝对路径、仓库外、普通文件、非符号链接/联接、非空且有大小上限。
// 错误信息只给出变量名与原因，不回显路径值、不读取文件内容。
function assertSafeTlsFile(rawPath: string, variableName: string): string {
  if (!isAbsolute(rawPath)) {
    throw new Error(`授权服务配置无效：${variableName} 必须是绝对路径`);
  }
  if (isUnsafeTlsPathSyntax(rawPath)) {
    throw new Error(`授权服务配置无效：${variableName} 不能指向设备路径或网络共享路径`);
  }
  const candidate = resolve(rawPath);
  if (candidate === parsePath(candidate).root) {
    throw new Error(`授权服务配置无效：${variableName} 不能指向磁盘根目录`);
  }
  if (isSameOrInside(candidate, repositoryRootDirectory())) {
    throw new Error(`授权服务配置无效：${variableName} 必须指向仓库外的文件`);
  }
  let stats;
  try {
    stats = lstatSync(candidate);
  } catch {
    throw new Error(`授权服务配置无效：${variableName} 指向的文件不存在或无法访问`);
  }
  if (stats.isSymbolicLink()) {
    throw new Error(`授权服务配置无效：${variableName} 不得指向符号链接或目录联接`);
  }
  if (!stats.isFile()) {
    throw new Error(`授权服务配置无效：${variableName} 必须指向普通文件`);
  }
  if (stats.size <= 0) {
    throw new Error(`授权服务配置无效：${variableName} 指向的文件为空`);
  }
  if (stats.size > licenseTlsFileMaxBytes) {
    throw new Error(`授权服务配置无效：${variableName} 指向的文件超过大小上限`);
  }
  let real: string;
  try {
    real = realpathSync(candidate);
  } catch {
    throw new Error(`授权服务配置无效：${variableName} 指向的文件无法解析真实路径`);
  }
  if (normalizePathForCompare(real) !== normalizePathForCompare(candidate)) {
    throw new Error(`授权服务配置无效：${variableName} 的真实路径与配置路径不一致（禁止经链接或联接间接引用）`);
  }
  if (isSameOrInside(real, repositoryRootDirectory())) {
    throw new Error(`授权服务配置无效：${variableName} 必须指向仓库外的文件`);
  }
  return candidate;
}

export function resolveLicenseTlsConfig(env: Record<string, string | undefined>): LicenseTlsConfig | null {
  const certRaw = env.EV_LICENSE_TLS_CERT_FILE?.trim() ?? "";
  const keyRaw = env.EV_LICENSE_TLS_KEY_FILE?.trim() ?? "";
  if (certRaw === "" && keyRaw === "") return null;
  if (certRaw === "" || keyRaw === "") {
    throw new Error("授权服务配置无效：EV_LICENSE_TLS_CERT_FILE 与 EV_LICENSE_TLS_KEY_FILE 必须同时提供或同时不提供");
  }
  const certFile = assertSafeTlsFile(certRaw, "EV_LICENSE_TLS_CERT_FILE");
  const keyFile = assertSafeTlsFile(keyRaw, "EV_LICENSE_TLS_KEY_FILE");
  if (normalizePathForCompare(certFile) === normalizePathForCompare(keyFile)) {
    throw new Error("授权服务配置无效：EV_LICENSE_TLS_CERT_FILE 与 EV_LICENSE_TLS_KEY_FILE 不能指向同一个文件");
  }
  return { certFile, keyFile };
}

function parseIpv4Literal(value: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(value);
  if (!match) return null;
  const parts = match.slice(1);
  if (parts.some(part => part.length > 1 && part.startsWith("0"))) return null;
  const octets = parts.map(part => Number(part));
  if (octets.some(octet => octet < 0 || octet > 255)) return null;
  return octets;
}

// 只接受 RFC1918 私网 IPv4 字面量（10/8、172.16/12、192.168/16）。
export function isRfc1918Ipv4Literal(value: string): boolean {
  const octets = parseIpv4Literal(value.trim());
  if (!octets) return false;
  const [first, second] = octets;
  if (first === 10) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && second === 168) return true;
  return false;
}

function assertInternalTestDataDirectory(dataDirectory: string, env: Record<string, string | undefined>): void {
  if (!isAbsolute(dataDirectory)) {
    throw new Error("内部测试授权数据目录必须是绝对路径");
  }
  const candidate = resolve(dataDirectory);
  // toonflow/ 根目录：apps/licenseServer/src -> ../../..
  const repositoryRoot = resolve(import.meta.dirname, "../../..");
  if (isSameOrInside(candidate, repositoryRoot)) {
    throw new Error("内部测试授权数据目录不得位于仓库内");
  }
  const localAppData = env.LOCALAPPDATA?.trim();
  if (localAppData) {
    for (const productDirectoryName of ["eVideoV2", "eVideo"]) {
      const productDataRoot = resolve(localAppData, productDirectoryName);
      if (isSameOrInside(candidate, productDataRoot)) {
        throw new Error("内部测试授权数据目录不得位于 eVideo 用户数据目录内");
      }
    }
  }
}

function assertInternalTestRuntimeValues(
  environment: LicenseServerEnvironment,
  host: string,
  port: number,
  dataDirectory: string,
  env: Record<string, string | undefined>,
  tls: LicenseTlsConfig | null,
): void {
  if (environment !== "internal-test") return;
  if (!tls) {
    // 未配置 TLS：保持 U5-L1 的既有约束，不扩大权限，也不允许明文 LAN 监听。
    if (host !== "127.0.0.1") {
      throw new Error("内部测试授权服务只允许监听 127.0.0.1，禁止绑定 LAN 地址或 0.0.0.0；如需监听局域网地址，必须同时配置 EV_LICENSE_TLS_CERT_FILE 与 EV_LICENSE_TLS_KEY_FILE 启用内置 HTTPS");
    }
    if (port !== 8092) {
      throw new Error("内部测试授权服务只允许监听 8092 端口；启用内置 HTTPS 后可使用 1024-65535 且非 8092 的端口");
    }
  } else {
    if (host !== "127.0.0.1" && !isRfc1918Ipv4Literal(host)) {
      throw new Error("内部测试授权服务启用内置 HTTPS 时只允许监听 127.0.0.1 或 RFC1918 私网 IPv4 地址，禁止通配符、公网地址、链路本地地址与域名");
    }
    if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 8092) {
      throw new Error("内部测试授权服务启用内置 HTTPS 时端口必须在 1024-65535 之间且不得使用 8092 端口");
    }
  }
  assertInternalTestDataDirectory(dataDirectory, env);
}

export function resolveLicenseDataDirectory(
  env: Record<string, string | undefined>,
  appDirectory: string,
): string {
  const environment = licenseServerEnvironmentSchema.safeParse(env.EV_LICENSE_ENVIRONMENT ?? "production");
  if (!environment.success) {
    throw new Error("授权服务配置无效：EV_LICENSE_ENVIRONMENT 只允许 production 或 internal-test");
  }
  const configured = env.EV_LICENSE_DATA_DIR?.trim();
  if (environment.data === "internal-test") {
    if (!configured) {
      throw new Error("内部测试授权服务必须显式设置 EV_LICENSE_DATA_DIR");
    }
    const candidate = resolve(configured);
    assertInternalTestDataDirectory(candidate, env);
    return candidate;
  }
  return configured ? resolve(configured) : resolve(appDirectory, "data");
}

export function assertInternalTestRuntime(
  env: Record<string, string | undefined>,
  dataDirectory: string,
): void {
  const environment = licenseServerEnvironmentSchema.safeParse(env.EV_LICENSE_ENVIRONMENT ?? "production");
  if (!environment.success) {
    throw new Error("授权服务配置无效：EV_LICENSE_ENVIRONMENT 只允许 production 或 internal-test");
  }
  const host = env.EV_LICENSE_HOST?.trim() || "127.0.0.1";
  const rawPort = env.EV_LICENSE_PORT?.trim() || "8092";
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("授权服务配置无效：EV_LICENSE_PORT 必须是 1-65535 的整数");
  }
  assertInternalTestRuntimeValues(environment.data, host, port, dataDirectory, env, resolveLicenseTlsConfig(env));
}

export function loadConfig(env: Record<string, string | undefined>, dataDirectory: string): LicenseServiceConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(issue => `${issue.path.join(".")} ${issue.message}`).join("；");
    throw new Error(`授权服务配置无效：${issues}`);
  }
  const value = parsed.data;
  if (value.EV_LICENSE_REFRESH_TTL_SECONDS > value.EV_LICENSE_SESSION_MAX_SECONDS) {
    throw new Error("授权服务配置无效：EV_LICENSE_REFRESH_TTL_SECONDS 不能大于 EV_LICENSE_SESSION_MAX_SECONDS");
  }
  if (value.EV_LICENSE_ACCESS_TTL_SECONDS > value.EV_LICENSE_SESSION_MAX_SECONDS) {
    throw new Error("授权服务配置无效：EV_LICENSE_ACCESS_TTL_SECONDS 不能大于 EV_LICENSE_SESSION_MAX_SECONDS");
  }
  const tls = resolveLicenseTlsConfig(env);
  assertInternalTestRuntimeValues(value.EV_LICENSE_ENVIRONMENT, value.EV_LICENSE_HOST, value.EV_LICENSE_PORT, dataDirectory, env, tls);
  return {
    environment: value.EV_LICENSE_ENVIRONMENT,
    host: value.EV_LICENSE_HOST,
    port: value.EV_LICENSE_PORT,
    dataDirectory,
    adminToken: value.EV_LICENSE_ADMIN_TOKEN,
    accessTokenTtlMs: value.EV_LICENSE_ACCESS_TTL_SECONDS * 1000,
    refreshTokenTtlMs: value.EV_LICENSE_REFRESH_TTL_SECONDS * 1000,
    sessionMaxTtlMs: value.EV_LICENSE_SESSION_MAX_SECONDS * 1000,
    loginMaxFailures: value.EV_LICENSE_LOGIN_MAX_FAILURES,
    loginLockMs: value.EV_LICENSE_LOGIN_LOCK_SECONDS * 1000,
    loginRateLimit: value.EV_LICENSE_LOGIN_RATE_LIMIT,
    loginRateWindowMs: value.EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS * 1000,
    tls,
  };
}
