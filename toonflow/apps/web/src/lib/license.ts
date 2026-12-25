// Desktop 主进程通过 preload 注入的本机授权桥（仅 Windows 内测版本机主窗口存在）。
// 页面只能读取脱敏快照并发起登录/退出/验证请求；授权状态只存在于主进程内存，页面无法伪造。

export type LicenseState = "UNAUTHENTICATED" | "AUTHENTICATING" | "AUTHORIZED" | "RESTRICTED" | "LOGGING_OUT";

export interface LicenseSnapshot {
  state: LicenseState;
  reason: string;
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

export type LicenseDeviceResult = { ok: true; value: LicenseDeviceList } | { ok: false; message: string };
export type LicenseRevokeResult = { ok: true; device: LicenseDeviceView } | { ok: false; message: string };

type LicenseBridge = { request(action: string, payload?: unknown): Promise<unknown> };

export const licenseBridge = (window as Window & { evideoLicense?: LicenseBridge }).evideoLicense;
export const licenseAvailable = !!licenseBridge;
