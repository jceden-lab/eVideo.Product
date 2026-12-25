import { isIP } from "node:net";

export const licenseServiceConfigSchemaVersion = 1 as const;
export const licenseServiceConfigEnvironments = ["production", "isolated", "internal-test"] as const;

export type LicenseServiceConfigEnvironment = (typeof licenseServiceConfigEnvironments)[number];

export interface LicenseServiceConfigFile {
  schemaVersion: 1;
  environment: LicenseServiceConfigEnvironment;
  serviceUrl: string;
  verifyIntervalSeconds: number;
}

export type LicenseServiceConfigValidationCode =
  | "LICENSE_CONFIG_INVALID_SIZE"
  | "LICENSE_CONFIG_INVALID_JSON"
  | "LICENSE_CONFIG_NOT_OBJECT"
  | "LICENSE_CONFIG_SECRET_FIELD"
  | "LICENSE_CONFIG_FIELD_SET"
  | "LICENSE_CONFIG_SCHEMA_VERSION"
  | "LICENSE_CONFIG_ENVIRONMENT"
  | "LICENSE_CONFIG_ENVIRONMENT_MISMATCH"
  | "LICENSE_CONFIG_URL"
  | "LICENSE_CONFIG_URL_PROTOCOL"
  | "LICENSE_CONFIG_URL_CREDENTIALS"
  | "LICENSE_CONFIG_URL_QUERY"
  | "LICENSE_CONFIG_URL_TEST_ADDRESS"
  | "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN"
  | "LICENSE_CONFIG_URL_INTERNAL_TEST_PORT"
  | "LICENSE_CONFIG_URL_INTERNAL_TEST_PATH"
  | "LICENSE_CONFIG_INTERVAL";

export class LicenseServiceConfigValidationError extends Error {
  readonly code: LicenseServiceConfigValidationCode;

  constructor(code: LicenseServiceConfigValidationCode, message: string) {
    super(message);
    this.name = "LicenseServiceConfigValidationError";
    this.code = code;
  }
}

const licenseServiceConfigSizeLimit = 8 * 1024;
const licenseServiceConfigFields = ["schemaVersion", "environment", "serviceUrl", "verifyIntervalSeconds"] as const;
const secretFieldPattern = /(?:password|secret|token|credential|apikey|api_key|privatekey|private_key)/iu;
const reservedProductionDomains = ["localhost", "test", "invalid", "example", "local", "internal"] as const;
const exampleDomains = ["example.com", "example.net", "example.org"] as const;

export function isLicenseServiceConfigEnvironment(value: unknown): value is LicenseServiceConfigEnvironment {
  return typeof value === "string" && (licenseServiceConfigEnvironments as readonly string[]).includes(value);
}

function fail(code: LicenseServiceConfigValidationCode, message: string): never {
  throw new LicenseServiceConfigValidationError(code, message);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizedHostname(url: URL): string {
  return url.hostname.toLowerCase().replace(/^\[|\]$/gu, "").replace(/\.$/u, "");
}

function isTestOrLoopbackAddress(hostname: string): boolean {
  if (isIP(hostname) !== 0) return true;
  if (reservedProductionDomains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`))) return true;
  return exampleDomains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
}

/**
 * internal-test 安装包只允许指向负责人确认的 RFC1918 局域网 IPv4 字面量。
 * 不接受回环、公网、测试保留域名或主机名，避免把临时地址误作最终测试地址。
 */
function isPrivateLanIpv4(hostname: string): boolean {
  if (isIP(hostname) !== 4) return false;
  const octets = hostname.split(".").map(part => Number(part));
  if (octets.length !== 4 || octets.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  if (octets[3] === 0 || octets[3] === 255) return false;
  const [first, second] = octets as [number, number, number, number];
  return first === 10
    || first === 172 && second >= 16 && second <= 31
    || first === 192 && second === 168;
}

function validateServiceUrl(
  value: unknown,
  environment: LicenseServiceConfigEnvironment,
  allowTestAddress: boolean,
): string {
  if (typeof value !== "string" || !value || value.length > 512 || value !== value.trim()) {
    fail("LICENSE_CONFIG_URL", "授权服务地址无效：必须是无首尾空白的非空字符串");
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("LICENSE_CONFIG_URL", "授权服务地址无效：不是有效 URL");
  }
  if (url.protocol !== "https:") {
    fail("LICENSE_CONFIG_URL_PROTOCOL", "授权服务地址无效：打包配置只接受 HTTPS");
  }
  if (url.username || url.password) {
    fail("LICENSE_CONFIG_URL_CREDENTIALS", "授权服务地址无效：禁止包含凭据");
  }
  if (url.search || url.hash) {
    fail("LICENSE_CONFIG_URL_QUERY", "授权服务地址无效：禁止包含查询串或片段");
  }
  const hostname = normalizedHostname(url);
  if (!hostname) fail("LICENSE_CONFIG_URL", "授权服务地址无效：缺少主机名");
  if (environment === "production" && !allowTestAddress && isTestOrLoopbackAddress(hostname)) {
    fail("LICENSE_CONFIG_URL_TEST_ADDRESS", "正式授权服务地址无效：禁止回环、IP 字面量或测试保留域名");
  }
  const path = url.pathname.replace(/\/+$/u, "");
  return `${url.origin}${path}`;
}

function validateInternalTestServiceUrl(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 512 || value !== value.trim()) {
    fail("LICENSE_CONFIG_URL", "内部测试授权服务地址无效：必须是无首尾空白的非空字符串");
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail("LICENSE_CONFIG_URL", "内部测试授权服务地址无效：不是有效 URL");
  }
  if (url.protocol !== "https:") {
    fail("LICENSE_CONFIG_URL_PROTOCOL", "内部测试授权服务地址无效：只接受 HTTPS");
  }
  if (url.username || url.password) {
    fail("LICENSE_CONFIG_URL_CREDENTIALS", "内部测试授权服务地址无效：禁止包含凭据");
  }
  if (url.search || url.hash) {
    fail("LICENSE_CONFIG_URL_QUERY", "内部测试授权服务地址无效：禁止包含查询串或片段");
  }
  const hostname = normalizedHostname(url);
  if (!isPrivateLanIpv4(hostname)) {
    fail("LICENSE_CONFIG_URL_INTERNAL_TEST_LAN", "内部测试授权服务地址无效：主机必须是 RFC1918 局域网 IPv4 字面量，禁止回环、公网或域名");
  }
  if (!url.port || Number(url.port) < 1024 || Number(url.port) > 65535 || Number(url.port) === 8092) {
    fail("LICENSE_CONFIG_URL_INTERNAL_TEST_PORT", "内部测试授权服务地址无效：必须显式使用 1024-65535 的 HTTPS 测试端口，且不得使用 8092");
  }
  if (url.pathname !== "/") {
    fail("LICENSE_CONFIG_URL_INTERNAL_TEST_PATH", "内部测试授权服务地址无效：必须是不带路径的代理根地址");
  }
  return url.origin;
}

export function validateLicenseServiceConfig(
  value: unknown,
  options: {
    expectedEnvironment?: LicenseServiceConfigEnvironment;
    allowTestServiceUrl?: boolean;
  } = {},
): LicenseServiceConfigFile {
  if (!isPlainRecord(value)) fail("LICENSE_CONFIG_NOT_OBJECT", "授权服务配置无效：必须是 JSON 对象");
  const keys = Object.keys(value);
  const secretFields = keys.filter(key => !(licenseServiceConfigFields as readonly string[]).includes(key) && secretFieldPattern.test(key));
  if (secretFields.length) {
    fail("LICENSE_CONFIG_SECRET_FIELD", `授权服务配置无效：禁止秘密字段 ${secretFields.join(", ")}`);
  }
  if (keys.length !== licenseServiceConfigFields.length || licenseServiceConfigFields.some(key => !(key in value))) {
    fail("LICENSE_CONFIG_FIELD_SET", "授权服务配置无效：字段集合必须严格为 schemaVersion、environment、serviceUrl、verifyIntervalSeconds");
  }
  if (value.schemaVersion !== licenseServiceConfigSchemaVersion) {
    fail("LICENSE_CONFIG_SCHEMA_VERSION", `授权服务配置无效：schemaVersion 必须为 ${licenseServiceConfigSchemaVersion}`);
  }
  if (!isLicenseServiceConfigEnvironment(value.environment)) {
    fail("LICENSE_CONFIG_ENVIRONMENT", "授权服务配置无效：environment 只允许 production、isolated 或 internal-test");
  }
  if (options.expectedEnvironment && value.environment !== options.expectedEnvironment) {
    fail("LICENSE_CONFIG_ENVIRONMENT_MISMATCH", "授权服务配置无效：environment 与本次构建目标环境不一致");
  }
  // internal-test 的 LAN 约束不能被 allowTestServiceUrl 放宽；生产/隔离环境保持既有行为。
  const serviceUrl = value.environment === "internal-test"
    ? validateInternalTestServiceUrl(value.serviceUrl)
    : validateServiceUrl(
      value.serviceUrl,
      value.environment,
      options.allowTestServiceUrl ?? value.environment !== "production",
    );
  if (!Number.isInteger(value.verifyIntervalSeconds)
    || (value.verifyIntervalSeconds as number) < 30
    || (value.verifyIntervalSeconds as number) > 3600) {
    fail("LICENSE_CONFIG_INTERVAL", "授权服务配置无效：verifyIntervalSeconds 必须是 30 到 3600 的整数");
  }
  return Object.freeze({
    schemaVersion: licenseServiceConfigSchemaVersion,
    environment: value.environment,
    serviceUrl,
    verifyIntervalSeconds: value.verifyIntervalSeconds as number,
  });
}

export function parseLicenseServiceConfigText(
  text: string,
  options: {
    expectedEnvironment?: LicenseServiceConfigEnvironment;
    allowTestServiceUrl?: boolean;
  } = {},
): LicenseServiceConfigFile {
  if (typeof text !== "string" || text.length === 0 || Buffer.byteLength(text, "utf8") > licenseServiceConfigSizeLimit) {
    fail("LICENSE_CONFIG_INVALID_SIZE", "授权服务配置无效：文件为空或超过 8 KiB");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    fail("LICENSE_CONFIG_INVALID_JSON", "授权服务配置无效：不是有效 JSON");
  }
  return validateLicenseServiceConfig(parsed, options);
}
