// U3 Desktop 授权客户端契约类型。
// 以 product/apps/licenseServer 的实际实现为准：
//   src/routes/auth.ts、src/routes/devices.ts、src/services/authorization.ts、src/lib/response.ts。
// 服务端是授权状态的唯一权威来源，Desktop 只消费其返回结果，不复制服务端判断逻辑。

export type LicenseState = "UNAUTHENTICATED" | "AUTHENTICATING" | "AUTHORIZED" | "RESTRICTED" | "LOGGING_OUT";

export type LicenseReason =
  | "NONE"
  | "NOT_AUTHENTICATED"
  | "SIGNED_OUT"
  | "AUTHENTICATING"
  | "RESTORING"
  | "LOGGING_OUT"
  | "SESSION_INVALID"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "TOO_MANY_REQUESTS"
  | "USER_DISABLED"
  | "TENANT_DISABLED"
  | "DEVICE_REVOKED"
  | "DEVICE_LIMIT_REACHED"
  | "ENTITLEMENT_EXPIRED"
  | "NETWORK_UNAVAILABLE"
  | "CERTIFICATE_UNTRUSTED"
  | "SERVICE_UNAVAILABLE"
  | "UNEXPECTED_RESPONSE"
  | "SERVICE_NOT_CONFIGURED"
  | "CREDENTIAL_PROTECTION_UNAVAILABLE"
  | "CREDENTIAL_STORE_CORRUPT"
  | "VERIFICATION_REQUIRED"
  | "UNKNOWN";

/** `GET /api/license/auth/verify` 与 login/refresh 返回的 `data.status`。 */
export interface LicenseStatusPayload {
  authorized: true;
  user: { id: string; userName: string; status: string };
  tenant: { id: string; name: string };
  entitlement: { expiresAt: number };
  device: { id: string; deviceKey: string; name: string; platform: string; slot: number | null; activatedAt: number };
  session: { expiresAt: number };
}

/** login / refresh 返回的 `data`：令牌束 + 授权状态。 */
export interface LicenseSessionBundle {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken: string;
  refreshTokenExpiresAt: number;
  sessionExpiresAt: number;
  status: LicenseStatusPayload;
}

/** `GET /api/license/auth/verify` 返回的 `data`。 */
export interface LicenseVerifyPayload {
  status: LicenseStatusPayload;
  accessTokenExpiresAt: number;
}

export interface LicenseDeviceView {
  id: string;
  deviceKey: string;
  name: string;
  platform: string;
  slot: number | null;
  status: string;
  activatedAt: number;
  lastSeenAt: number;
  revokedAt: number;
  current: boolean;
}

export interface LicenseDeviceList {
  devices: LicenseDeviceView[];
  activeCount: number;
  maxDevices: number;
}

/** 交给 Desktop UI 的脱敏授权快照：不包含任何 Token、密码或服务端内部标识。 */
export interface LicenseSnapshot {
  state: LicenseState;
  reason: LicenseReason;
  message: string;
  userName: string | null;
  entitlementExpiresAt: number | null;
  sessionExpiresAt: number | null;
  deviceSlot: number | null;
  verifiedAt: number | null;
  retryAfterSeconds: number | null;
  serviceConfigured: boolean;
  credentialProtection: "dpapi" | "unavailable";
  updatedAt: number;
}

export type LicenseGateDecision =
  | { allowed: true }
  | { allowed: false; state: LicenseState; reason: LicenseReason; message: string };

const reasonMessages: Record<LicenseReason, string> = {
  NONE: "",
  NOT_AUTHENTICATED: "尚未登录 eVideo 账号，当前只能浏览本地作品。",
  SIGNED_OUT: "已退出登录，本机项目和素材保持不变。",
  AUTHENTICATING: "正在登录…",
  RESTORING: "正在恢复登录状态…",
  LOGGING_OUT: "正在退出登录…",
  SESSION_INVALID: "登录已失效，请重新登录。",
  INVALID_CREDENTIALS: "账号或密码不正确。",
  ACCOUNT_LOCKED: "登录尝试次数过多，请稍后重试。",
  TOO_MANY_REQUESTS: "登录请求过于频繁，请稍后重试。",
  USER_DISABLED: "账号已被禁用，请联系管理员。",
  TENANT_DISABLED: "所属组织已被禁用，请联系管理员。",
  DEVICE_REVOKED: "本机设备已被撤销授权，请重新登录。",
  DEVICE_LIMIT_REACHED: "该账号已激活两台设备，请先在已激活设备上退出登录或联系管理员。",
  ENTITLEMENT_EXPIRED: "授权已到期，请联系管理员续期。",
  NETWORK_UNAVAILABLE: "无法连接授权服务，请检查网络后重试。",
  CERTIFICATE_UNTRUSTED: "无法验证授权服务证书，请确认已在本机安装授权服务根证书后重试。",
  SERVICE_UNAVAILABLE: "授权服务暂时不可用，请稍后重试。",
  UNEXPECTED_RESPONSE: "授权服务返回了无法识别的结果，请稍后重试。",
  SERVICE_NOT_CONFIGURED: "尚未配置授权服务，请联系管理员。",
  CREDENTIAL_PROTECTION_UNAVAILABLE: "本机无法安全保存登录凭据，已拒绝登录。",
  CREDENTIAL_STORE_CORRUPT: "本机登录凭据无法读取，请重新登录或重置本机授权凭据。",
  VERIFICATION_REQUIRED: "授权验证已超过验证周期，请重新验证。",
  UNKNOWN: "授权状态异常，请重试验证或重新登录。",
};

export function licenseReasonMessage(reason: LicenseReason, retryAfterSeconds?: number | null): string {
  const base = reasonMessages[reason] ?? reasonMessages.UNKNOWN;
  if (!retryAfterSeconds || retryAfterSeconds <= 0) return base;
  if (reason !== "ACCOUNT_LOCKED" && reason !== "TOO_MANY_REQUESTS") return base;
  const wait = retryAfterSeconds >= 60 ? `约 ${Math.ceil(retryAfterSeconds / 60)} 分钟` : `${Math.ceil(retryAfterSeconds)} 秒`;
  return `${base}（${wait}后可重试）`;
}

export const accessTokenPattern = /^evat_[A-Za-z0-9_-]{43}$/;
export const refreshTokenPattern = /^evrt_[A-Za-z0-9_-]{43}$/;
export const deviceKeyPattern = /^[A-Za-z0-9._-]{16,128}$/;

/** 与服务端 `accountKey` 保持一致的账号归一化键（仅用于本机凭据绑定与切换判断）。 */
export function licenseAccountKey(userName: string): string {
  return userName.normalize("NFKC").trim().toLowerCase();
}
