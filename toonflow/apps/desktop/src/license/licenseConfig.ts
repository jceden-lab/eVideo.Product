import { existsSync, lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  isLicenseServiceConfigEnvironment,
  parseLicenseServiceConfigText,
  type LicenseServiceConfigEnvironment,
  type LicenseServiceConfigFile,
} from "../../../../packages/assets/licenseServiceConfig";

/**
 * 授权服务地址与验证周期的显式配置机制（U3-01）。
 * D-10：开发构建允许环境变量覆盖；发布构建只认包内 `licenseService.json`，忽略所有授权环境变量。
 * 打包配置经过严格字段集合与 HTTPS/目标环境校验；缺失或非法时 fail-closed 进入受限状态。
 * 不硬编码任何测试地址或正式地址；地址不会出现在普通用户界面中。
 */

export interface LicenseServiceConfig {
  baseUrl: string | null;
  source: "environment" | "packaged" | "unconfigured";
  verifyIntervalMs: number;
  refreshAheadMs: number;
  requestTimeoutMs: number;
}

export interface LicenseServiceConfigInput {
  env: Record<string, string | undefined>;
  /** 打包配置候选路径，按顺序取第一个存在的普通文件。 */
  configFilePaths?: readonly string[];
  policy?: LicenseServiceConfigPolicy;
}

export type LicenseServiceConfigPolicy =
  | { mode: "development" }
  | { mode: "release"; environment: LicenseServiceConfigEnvironment | null };

export const developmentLicenseServiceConfigPolicy: LicenseServiceConfigPolicy = Object.freeze({ mode: "development" });

export function releaseLicenseServiceConfigPolicy(environment: LicenseServiceConfigEnvironment | null): LicenseServiceConfigPolicy {
  return { mode: "release", environment };
}

/** 编译期冻结：运行时环境变量不能把发布包切回开发策略或伪造目标环境。 */
export function desktopLicenseServiceConfigPolicy(): LicenseServiceConfigPolicy {
  const buildMode = typeof __EVIDEO_DESKTOP_BUILD_MODE__ === "undefined" ? "package" : __EVIDEO_DESKTOP_BUILD_MODE__;
  if (buildMode === "dev") return developmentLicenseServiceConfigPolicy;
  const environment = typeof __EVIDEO_LICENSE_CONFIG_ENVIRONMENT__ === "undefined"
    ? null
    : __EVIDEO_LICENSE_CONFIG_ENVIRONMENT__;
  return releaseLicenseServiceConfigPolicy(isLicenseServiceConfigEnvironment(environment) ? environment : null);
}

const defaultVerifyIntervalSeconds = 300;
const minimumVerifyIntervalSeconds = 30;
const maximumVerifyIntervalSeconds = 3600;
const defaultRefreshAheadMs = 60_000;
const defaultRequestTimeoutMs = 15_000;
const configFileSizeLimit = 8 * 1024;

/** 只接受 https 或回环地址上的 http；拒绝带凭据、查询串或片段的地址。 */
export function normalizeLicenseServiceUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > 512) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.protocol === "http:" && !["127.0.0.1", "localhost", "[::1]", "::1"].includes(url.hostname)) return null;
  const path = url.pathname.replace(/\/+$/u, "");
  return `${url.origin}${path}`;
}

function readPackagedConfig(
  paths: readonly string[],
  policy: LicenseServiceConfigPolicy,
): LicenseServiceConfigFile | undefined {
  for (const candidate of paths) {
    const path = resolve(candidate);
    let info;
    try {
      info = lstatSync(path, { throwIfNoEntry: false });
    } catch {
      continue;
    }
    if (!info?.isFile() || info.isSymbolicLink() || info.size <= 0 || info.size > configFileSizeLimit) continue;
    try {
      return parseLicenseServiceConfigText(readFileSync(path, "utf8"), {
        expectedEnvironment: policy.mode === "release" ? policy.environment ?? undefined : undefined,
      });
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function boundedIntervalSeconds(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return defaultVerifyIntervalSeconds;
  return Math.min(maximumVerifyIntervalSeconds, Math.max(minimumVerifyIntervalSeconds, Math.floor(value)));
}

export function resolveLicenseServiceConfig(input: LicenseServiceConfigInput): LicenseServiceConfig {
  const policy = input.policy ?? developmentLicenseServiceConfigPolicy;
  const packaged = policy.mode === "release" && policy.environment === null
    ? undefined
    : readPackagedConfig(input.configFilePaths ?? [], policy);
  const environmentUrl = input.env.EV_LICENSE_SERVICE_URL?.trim();
  const environmentInterval = input.env.EV_LICENSE_VERIFY_INTERVAL_SECONDS?.trim();
  let baseUrl: string | null = null;
  let source: LicenseServiceConfig["source"] = "unconfigured";
  if (policy.mode === "development" && environmentUrl) {
    baseUrl = normalizeLicenseServiceUrl(environmentUrl);
    if (baseUrl) source = "environment";
  } else if (policy.mode === "release" && packaged) {
    baseUrl = packaged.serviceUrl;
    source = "packaged";
  } else if (policy.mode === "development" && packaged) {
    baseUrl = normalizeLicenseServiceUrl(packaged.serviceUrl);
    if (baseUrl) source = "packaged";
  }
  const intervalSeconds = policy.mode === "development" && environmentInterval !== undefined && environmentInterval !== ""
    ? boundedIntervalSeconds(Number(environmentInterval))
    : policy.mode === "release" && !packaged
      ? defaultVerifyIntervalSeconds
      : boundedIntervalSeconds(packaged?.verifyIntervalSeconds);
  return {
    baseUrl,
    source,
    verifyIntervalMs: intervalSeconds * 1000,
    refreshAheadMs: defaultRefreshAheadMs,
    requestTimeoutMs: defaultRequestTimeoutMs,
  };
}

export function hasPackagedLicenseConfig(paths: readonly string[]): boolean {
  return paths.some(path => existsSync(resolve(path)));
}
