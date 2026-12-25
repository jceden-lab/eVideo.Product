import {
  accessTokenPattern,
  refreshTokenPattern,
  type LicenseDeviceList,
  type LicenseDeviceView,
  type LicenseSessionBundle,
  type LicenseStatusPayload,
  type LicenseVerifyPayload,
} from "./licenseProtocol";
import { loadLicenseTrustedCaCertificates } from "./licenseSystemTrust";

/**
 * U2 中央授权服务的客户端适配层。
 * 只负责：发起请求、校验响应结构、把服务端错误码归一化为稳定结果。
 * 不做任何账号/设备/授权有效性判断（服务端是唯一权威）。
 * 任何错误对象都不包含请求头、令牌或密码。
 */

export interface LicenseApiError {
  kind: "network" | "timeout" | "http" | "malformed" | "certificate";
  status?: number;
  errorCode?: string;
  retryAfterSeconds?: number;
  /** 证书校验失败时的运行时错误码（如 UNABLE_TO_VERIFY_LEAF_SIGNATURE），只用于诊断。 */
  tlsCode?: string;
}

export type LicenseApiResult<T> = { ok: true; value: T } | { ok: false; error: LicenseApiError };

export interface LicenseLoginInput {
  userName: string;
  password: string;
  deviceKey: string;
  deviceName?: string;
  platform?: string;
}

export interface LicenseApiClient {
  login(input: LicenseLoginInput): Promise<LicenseApiResult<LicenseSessionBundle>>;
  verify(accessToken: string): Promise<LicenseApiResult<LicenseVerifyPayload>>;
  refresh(refreshToken: string): Promise<LicenseApiResult<LicenseSessionBundle>>;
  logout(refreshToken: string): Promise<LicenseApiResult<{ loggedOut: boolean }>>;
  listDevices(accessToken: string): Promise<LicenseApiResult<LicenseDeviceList>>;
  revokeDevice(accessToken: string, deviceId: string): Promise<LicenseApiResult<{ device: LicenseDeviceView }>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseStatus(value: unknown): LicenseStatusPayload | null {
  if (!isRecord(value) || value.authorized !== true) return null;
  const user = value.user;
  const tenant = value.tenant;
  const entitlement = value.entitlement;
  const device = value.device;
  const session = value.session;
  if (!isRecord(user) || typeof user.id !== "string" || typeof user.userName !== "string" || typeof user.status !== "string") return null;
  if (!isRecord(tenant) || typeof tenant.id !== "string" || typeof tenant.name !== "string") return null;
  if (!isRecord(entitlement) || !isFiniteNumber(entitlement.expiresAt)) return null;
  if (!isRecord(device) || typeof device.id !== "string" || typeof device.deviceKey !== "string" || typeof device.name !== "string"
    || typeof device.platform !== "string" || !isFiniteNumber(device.activatedAt)
    || !(device.slot === null || isFiniteNumber(device.slot))) return null;
  if (!isRecord(session) || !isFiniteNumber(session.expiresAt)) return null;
  return value as unknown as LicenseStatusPayload;
}

function parseSessionBundle(value: unknown): LicenseSessionBundle | null {
  if (!isRecord(value)) return null;
  if (typeof value.accessToken !== "string" || !accessTokenPattern.test(value.accessToken)) return null;
  if (typeof value.refreshToken !== "string" || !refreshTokenPattern.test(value.refreshToken)) return null;
  if (!isFiniteNumber(value.accessTokenExpiresAt) || !isFiniteNumber(value.refreshTokenExpiresAt) || !isFiniteNumber(value.sessionExpiresAt)) return null;
  const status = parseStatus(value.status);
  if (!status) return null;
  return { ...value, status } as unknown as LicenseSessionBundle;
}

function parseDeviceView(value: unknown): LicenseDeviceView | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.deviceKey !== "string" || typeof value.name !== "string"
    || typeof value.platform !== "string" || typeof value.status !== "string") return null;
  if (!isFiniteNumber(value.activatedAt) || !isFiniteNumber(value.lastSeenAt) || !isFiniteNumber(value.revokedAt)) return null;
  if (!(value.slot === null || isFiniteNumber(value.slot))) return null;
  if (typeof value.current !== "boolean") return null;
  return value as unknown as LicenseDeviceView;
}

function parseDeviceList(value: unknown): LicenseDeviceList | null {
  if (!isRecord(value) || !Array.isArray(value.devices)) return null;
  if (!isFiniteNumber(value.activeCount) || !isFiniteNumber(value.maxDevices)) return null;
  const devices: LicenseDeviceView[] = [];
  for (const entry of value.devices) {
    const parsed = parseDeviceView(entry);
    if (!parsed) return null;
    devices.push(parsed);
  }
  return { devices, activeCount: value.activeCount, maxDevices: value.maxDevices };
}

interface RequestOptions<T> {
  method: "GET" | "POST";
  path: string;
  token?: string;
  body?: unknown;
  parse: (data: unknown) => T | null;
}

/** Bun 的 fetch 额外支持 `tls`（不在 RequestInit 里）；只用于追加受信任根。 */
type LicenseRequestInit = RequestInit & { tls?: { ca?: string[] } };
type LicenseFetch = (input: string, init: LicenseRequestInit) => Promise<Response>;

/**
 * 证书校验失败的运行时错误码（Bun/Node TLS）。只做归类，不放宽任何校验：
 * 归类后界面提示「无法验证授权服务证书」，而不是误导性的「请检查网络」。
 */
const certificateVerificationErrorCodes = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "CERT_UNTRUSTED",
  "CERT_REJECTED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

function certificateVerificationErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const record = error as { code?: unknown; cause?: { code?: unknown } | null };
  for (const candidate of [record.code, record.cause?.code]) {
    if (typeof candidate === "string" && certificateVerificationErrorCodes.has(candidate)) return candidate;
  }
  return null;
}

export interface LicenseApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /**
   * 显式指定的受信任根证书（PEM）。缺省时使用「运行时内置根 + Windows 系统根证书存储」；
   * 仅用于验证与测试，不从任何文件读取证书。
   */
  trustedCaCertificates?: readonly string[];
}

export function createLicenseApiClient(options: LicenseApiClientOptions): LicenseApiClient {
  const baseUrl = options.baseUrl.replace(/\/+$/u, "");
  const fetchImpl = (options.fetchImpl ?? fetch) as unknown as LicenseFetch;
  const timeoutMs = options.timeoutMs ?? 15_000;
  // 内测授权服务使用私有内测 CA：把 Windows 根证书存储里的受信任根并入本次请求的信任集，
  // 不再依赖进程启动时的 NODE_USE_SYSTEM_CA=1（用户级环境变量改动需注销重登才生效）。
  // 只追加受信任根，证书链、有效期与主机名（IP SAN）校验仍由运行时强制。
  const trustedCaCertificates = options.trustedCaCertificates !== undefined
    ? [...options.trustedCaCertificates]
    : loadLicenseTrustedCaCertificates();

  async function request<T>(requestOptions: RequestOptions<T>): Promise<LicenseApiResult<T>> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // AbortSignal 只是协作式取消。网卡切换后底层 fetch/读响应可能不结算，
    // 因此授权请求必须另有一个无论 fetch 是否响应 abort 都会结算的硬截止，
    // 否则控制器唯一的串行队列会被永久占住，后续定时/手动验证都无法发出。
    const deadline = new Promise<LicenseApiResult<T>>(resolve => {
      timer = setTimeout(() => {
        controller.abort();
        resolve({ ok: false, error: { kind: "timeout" } });
      }, timeoutMs);
    });
    const operation = (async (): Promise<LicenseApiResult<T>> => {
      try {
        const headers: Record<string, string> = { accept: "application/json", connection: "close" };
        if (requestOptions.body !== undefined) headers["content-type"] = "application/json";
        if (requestOptions.token) headers.authorization = `Bearer ${requestOptions.token}`;
        let response: Response;
        try {
          const init: LicenseRequestInit = {
            method: requestOptions.method,
            headers,
            body: requestOptions.body === undefined ? undefined : JSON.stringify(requestOptions.body),
            signal: controller.signal,
          };
          if (trustedCaCertificates && trustedCaCertificates.length > 0) init.tls = { ca: trustedCaCertificates };
          response = await fetchImpl(`${baseUrl}${requestOptions.path}`, init);
        } catch (error) {
          const aborted = controller.signal.aborted || (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"));
          if (aborted) return { ok: false, error: { kind: "timeout" } };
          const tlsCode = certificateVerificationErrorCode(error);
          if (tlsCode) return { ok: false, error: { kind: "certificate", tlsCode } };
          return { ok: false, error: { kind: "network" } };
        }
        let text: string;
        try {
          text = await response.text();
        } catch {
          return { ok: false, error: { kind: controller.signal.aborted ? "timeout" : "network" } };
        }
        let payload: unknown;
        try {
          payload = JSON.parse(text);
        } catch {
          return { ok: false, error: { kind: "malformed", status: response.status } };
        }
        if (!isRecord(payload)) return { ok: false, error: { kind: "malformed", status: response.status } };
        if (!response.ok || payload.code !== 200) {
          const errorCode = typeof payload.errorCode === "string" ? payload.errorCode : undefined;
          const data = isRecord(payload.data) ? payload.data : undefined;
          const retryAfterSeconds = data && isFiniteNumber(data.retryAfterSeconds) ? data.retryAfterSeconds : undefined;
          return { ok: false, error: { kind: "http", status: response.status, errorCode, retryAfterSeconds } };
        }
        const parsed = requestOptions.parse(payload.data);
        if (parsed === null) return { ok: false, error: { kind: "malformed", status: response.status } };
        return { ok: true, value: parsed };
      } catch {
        return { ok: false, error: { kind: "network" } };
      }
    })();
    try {
      return await Promise.race([operation, deadline]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  return {
    login(input) {
      return request({
        method: "POST",
        path: "/api/license/auth/login",
        body: {
          userName: input.userName,
          password: input.password,
          deviceKey: input.deviceKey,
          ...(input.deviceName ? { deviceName: input.deviceName } : {}),
          ...(input.platform ? { platform: input.platform } : {}),
        },
        parse: parseSessionBundle,
      });
    },
    verify(accessToken) {
      return request({
        method: "GET",
        path: "/api/license/auth/verify",
        token: accessToken,
        parse: (data) => {
          if (!isRecord(data) || !isFiniteNumber(data.accessTokenExpiresAt)) return null;
          const status = parseStatus(data.status);
          if (!status) return null;
          return { status, accessTokenExpiresAt: data.accessTokenExpiresAt } satisfies LicenseVerifyPayload;
        },
      });
    },
    refresh(refreshToken) {
      return request({ method: "POST", path: "/api/license/auth/refresh", body: { refreshToken }, parse: parseSessionBundle });
    },
    logout(refreshToken) {
      return request({
        method: "POST",
        path: "/api/license/auth/logout",
        body: { refreshToken },
        parse: (data) => (isRecord(data) && typeof data.loggedOut === "boolean" ? { loggedOut: data.loggedOut } : null),
      });
    },
    listDevices(accessToken) {
      return request({ method: "GET", path: "/api/license/devices", token: accessToken, parse: parseDeviceList });
    },
    revokeDevice(accessToken, deviceId) {
      return request({
        method: "POST",
        path: "/api/license/devices/revoke",
        token: accessToken,
        body: { deviceId },
        parse: (data) => {
          if (!isRecord(data)) return null;
          const device = parseDeviceView(data.device);
          return device ? { device } : null;
        },
      });
    },
  };
}
