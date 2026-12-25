import { createLicenseApiClient, type LicenseApiClient, type LicenseApiError } from "./licenseClient";
import type { LicenseServiceConfig } from "./licenseConfig";
import type { LicenseCredentialStore } from "./licenseCredentialStore";
import type { LicenseGate } from "./licenseGate";
import {
  licenseAccountKey,
  licenseReasonMessage,
  type LicenseDeviceList,
  type LicenseDeviceView,
  type LicenseGateDecision,
  type LicenseReason,
  type LicenseSessionBundle,
  type LicenseSnapshot,
  type LicenseState,
  type LicenseStatusPayload,
} from "./licenseProtocol";
import { canTransitionLicenseState, evaluateProtectedAccess } from "./licenseState";

/**
 * U3 Desktop 授权状态控制器（Electrobun 主进程内运行）。
 * - Access Token 只保存在本进程内存；
 * - Refresh Token / deviceKey 通过 LicenseCredentialStore（Windows DPAPI）落盘；
 * - 授权是否有效完全以中央授权服务返回为准；
 * - 定期验证（默认 5 分钟）与受保护操作前的新鲜度检查都不提供离线宽限期；
 * - 任何日志与快照都不包含 Token、密码或服务端内部错误。
 */

export interface LicenseControllerOptions {
  config: LicenseServiceConfig;
  store: LicenseCredentialStore;
  client?: LicenseApiClient;
  now?: () => number;
  deviceName?: string;
  platform?: string;
  onChange?: (snapshot: LicenseSnapshot) => void;
  onLog?: (event: string) => void;
}

export type LicenseDeviceResult = { ok: true; value: LicenseDeviceList } | { ok: false; message: string };
export type LicenseRevokeResult = { ok: true; device: LicenseDeviceView } | { ok: false; message: string };

export interface LicenseController extends LicenseGate {
  snapshot(): LicenseSnapshot;
  start(): void;
  stop(): void;
  login(userName: string, password: string): Promise<LicenseSnapshot>;
  logout(): Promise<LicenseSnapshot>;
  verifyNow(): Promise<LicenseSnapshot>;
  confirmProtectedOperation(): Promise<LicenseGateDecision>;
  resetCredentials(): Promise<LicenseSnapshot>;
  listDevices(): Promise<LicenseDeviceResult>;
  revokeDevice(deviceId: string): Promise<LicenseRevokeResult>;
}

const reverifyThrottleMs = 3000;

/** 失败日志只输出 kind/status/errorCode/tlsCode 这类脱敏字段，不含任何凭据或响应正文。 */
function describeApiError(error: LicenseApiError): string {
  return `${error.kind}${error.status !== undefined ? `/${error.status}` : ""}${error.errorCode ? `/${error.errorCode}` : ""}${error.tlsCode ? `/${error.tlsCode}` : ""}`;
}

export function createLicenseController(options: LicenseControllerOptions): LicenseController {
  const { config, store } = options;
  const now = options.now ?? (() => Date.now());
  const client = options.client ?? (config.baseUrl ? createLicenseApiClient({ baseUrl: config.baseUrl, timeoutMs: config.requestTimeoutMs }) : undefined);
  const onChange = options.onChange;
  const onLog = options.onLog ?? (() => undefined);

  let state: LicenseState = "UNAUTHENTICATED";
  let reason: LicenseReason = "NOT_AUTHENTICATED";
  let userName: string | null = null;
  let entitlementExpiresAt: number | null = null;
  let sessionExpiresAt: number | null = null;
  let deviceSlot: number | null = null;
  let verifiedAt: number | null = null;
  let retryAfterSeconds: number | null = null;
  const credentialProtection: "dpapi" | "unavailable" = store.protection;
  let updatedAt = now();
  // 以下令牌只存在于本进程内存。
  let accessToken: string | null = null;
  let accessTokenExpiresAt = 0;
  let refreshToken: string | null = null;
  let deviceKey: string | null = null;
  let accountKey: string | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let started = false;
  let stopped = false;
  let lastReverifyAt = 0;
  let confirmation: Promise<void> | null = null;
  let verification: Promise<LicenseSnapshot> | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function run<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.then(() => undefined, () => undefined);
    return next;
  }

  function snapshot(): LicenseSnapshot {
    return {
      state,
      reason,
      message: licenseReasonMessage(reason, retryAfterSeconds),
      userName,
      entitlementExpiresAt,
      sessionExpiresAt,
      deviceSlot,
      verifiedAt,
      retryAfterSeconds,
      serviceConfigured: Boolean(config.baseUrl),
      credentialProtection,
      updatedAt,
    };
  }

  function emit(): void {
    updatedAt = now();
    onChange?.(snapshot());
  }

  function transition(next: LicenseState, nextReason: LicenseReason, retryAfter: number | null = null): void {
    if (!canTransitionLicenseState(state, next)) {
      onLog(`授权状态迁移被拒绝：${state} -> ${next}`);
      return;
    }
    if (state !== next || reason !== nextReason) onLog(`授权状态：${state}/${reason} -> ${next}/${nextReason}`);
    state = next;
    reason = nextReason;
    retryAfterSeconds = retryAfter;
    emit();
  }

  function clearSessionMemory(): void {
    accessToken = null;
    accessTokenExpiresAt = 0;
    refreshToken = null;
    accountKey = null;
    userName = null;
    entitlementExpiresAt = null;
    sessionExpiresAt = null;
    deviceSlot = null;
    verifiedAt = null;
  }

  function applyStatus(status: LicenseStatusPayload): void {
    userName = status.user.userName;
    entitlementExpiresAt = status.entitlement.expiresAt;
    sessionExpiresAt = status.session.expiresAt;
    deviceSlot = status.device.slot;
  }

  function stopTimer(): void {
    if (timer === undefined) return;
    clearInterval(timer);
    timer = undefined;
  }

  function ensureTimer(): void {
    if (timer !== undefined || stopped) return;
    const interval = Math.max(1000, Math.floor(config.verifyIntervalMs / 2));
    timer = setInterval(() => {
      void tick();
    }, interval);
  }

  function markRestricted(nextReason: LicenseReason, retryAfter: number | null = null): void {
    transition("RESTRICTED", nextReason, retryAfter);
    // 保持定时重试：网络恢复或管理员恢复后，下一次成功验证即可恢复授权。
    if (refreshToken) ensureTimer();
  }

  async function dropSession(nextReason: LicenseReason): Promise<void> {
    clearSessionMemory();
    await store.clearRefresh().catch(() => false);
    stopTimer();
    transition("UNAUTHENTICATED", nextReason);
  }

  async function adoptSession(bundle: LicenseSessionBundle): Promise<boolean> {
    const key = licenseAccountKey(bundle.status.user.userName);
    const saved = await store.saveRefresh({ token: bundle.refreshToken, accountKey: key, userName: bundle.status.user.userName });
    if (!saved) {
      // 无法安全持久化轮换后的 Refresh Token：立即丢弃内存令牌，安全失败，不降级为明文。
      clearSessionMemory();
      await store.clearRefresh().catch(() => false);
      stopTimer();
      transition("RESTRICTED", "CREDENTIAL_PROTECTION_UNAVAILABLE");
      return false;
    }
    refreshToken = bundle.refreshToken;
    accessToken = bundle.accessToken;
    accessTokenExpiresAt = bundle.accessTokenExpiresAt;
    accountKey = key;
    applyStatus(bundle.status);
    verifiedAt = now();
    transition("AUTHORIZED", "NONE");
    ensureTimer();
    return true;
  }

  async function refreshSession(): Promise<void> {
    const token = refreshToken;
    if (!token || !client) return;
    const result = await client.refresh(token);
    if (result.ok) {
      await adoptSession(result.value);
      return;
    }
    await handleSessionFailure(result.error);
  }

  async function verifyAccessToken(): Promise<void> {
    if (!accessToken || !client) {
      await refreshSession();
      return;
    }
    const result = await client.verify(accessToken);
    if (result.ok) {
      applyStatus(result.value.status);
      accessTokenExpiresAt = result.value.accessTokenExpiresAt;
      verifiedAt = now();
      transition("AUTHORIZED", "NONE");
      ensureTimer();
      return;
    }
    if (result.error.kind === "http" && result.error.status === 401) {
      // Access Token 失效或过期：尝试用 Refresh Token 恢复一次；最终状态由刷新结果决定。
      accessToken = null;
      await refreshSession();
      return;
    }
    await handleSessionFailure(result.error);
  }

  async function handleSessionFailure(error: LicenseApiError): Promise<void> {
    onLog(`授权验证失败：${describeApiError(error)}`);
    if (error.kind === "network" || error.kind === "timeout") {
      markRestricted("NETWORK_UNAVAILABLE");
      return;
    }
    if (error.kind === "certificate") {
      // TLS 校验失败（例如测试机尚未导入内测根证书）：不是网络不可达，提示可执行的排查方向。
      markRestricted("CERTIFICATE_UNTRUSTED");
      return;
    }
    if (error.kind === "malformed") {
      markRestricted("UNEXPECTED_RESPONSE");
      return;
    }
    switch (error.errorCode) {
      case "USER_DISABLED":
      case "TENANT_DISABLED":
      case "ENTITLEMENT_EXPIRED":
      case "DEVICE_REVOKED":
        markRestricted(error.errorCode);
        return;
      case "ACCOUNT_LOCKED":
        markRestricted("ACCOUNT_LOCKED", error.retryAfterSeconds ?? null);
        return;
      case "TOO_MANY_REQUESTS":
        markRestricted("TOO_MANY_REQUESTS", error.retryAfterSeconds ?? null);
        return;
      case "SESSION_REVOKED":
      case "SESSION_EXPIRED":
      case "REFRESH_TOKEN_INVALID":
      case "REFRESH_TOKEN_EXPIRED":
      case "REFRESH_TOKEN_REUSED":
      case "ACCESS_TOKEN_INVALID":
      case "ACCESS_TOKEN_MISSING":
      case "ACCESS_TOKEN_EXPIRED":
        await dropSession("SESSION_INVALID");
        return;
      default:
        markRestricted(error.status !== undefined && error.status >= 500 ? "SERVICE_UNAVAILABLE" : "UNEXPECTED_RESPONSE");
    }
  }

  function handleLoginFailure(error: LicenseApiError): void {
    onLog(`授权登录失败：${describeApiError(error)}`);
    if (error.kind === "network" || error.kind === "timeout") {
      transition("UNAUTHENTICATED", "NETWORK_UNAVAILABLE");
      return;
    }
    if (error.kind === "certificate") {
      transition("UNAUTHENTICATED", "CERTIFICATE_UNTRUSTED");
      return;
    }
    if (error.kind === "malformed") {
      transition("UNAUTHENTICATED", "UNEXPECTED_RESPONSE");
      return;
    }
    const code = error.errorCode ?? "";
    let mapped: LicenseReason;
    switch (code) {
      case "INVALID_CREDENTIALS": mapped = "INVALID_CREDENTIALS"; break;
      case "ACCOUNT_LOCKED": mapped = "ACCOUNT_LOCKED"; break;
      case "TOO_MANY_REQUESTS": mapped = "TOO_MANY_REQUESTS"; break;
      case "USER_DISABLED": mapped = "USER_DISABLED"; break;
      case "TENANT_DISABLED": mapped = "TENANT_DISABLED"; break;
      case "DEVICE_REVOKED": mapped = "DEVICE_REVOKED"; break;
      case "DEVICE_LIMIT_REACHED": mapped = "DEVICE_LIMIT_REACHED"; break;
      case "ENTITLEMENT_EXPIRED": mapped = "ENTITLEMENT_EXPIRED"; break;
      default: mapped = error.status !== undefined && error.status >= 500 ? "SERVICE_UNAVAILABLE" : "UNEXPECTED_RESPONSE";
    }
    const retryAfter = mapped === "ACCOUNT_LOCKED" || mapped === "TOO_MANY_REQUESTS" ? error.retryAfterSeconds ?? null : null;
    transition("UNAUTHENTICATED", mapped, retryAfter);
  }

  async function ensureDeviceKey(): Promise<string | null> {
    if (deviceKey) return deviceKey;
    const loaded = await store.load();
    if (!loaded.ok) {
      transition("RESTRICTED", loaded.code === "CREDENTIAL_STORE_CORRUPT" ? "CREDENTIAL_STORE_CORRUPT" : "CREDENTIAL_PROTECTION_UNAVAILABLE");
      return null;
    }
    deviceKey = loaded.deviceKey;
    return deviceKey;
  }

  async function restore(): Promise<void> {
    if (!config.baseUrl || !client) {
      transition("RESTRICTED", "SERVICE_NOT_CONFIGURED");
      return;
    }
    const loaded = await store.load();
    if (!loaded.ok) {
      transition("RESTRICTED", loaded.code === "CREDENTIAL_STORE_CORRUPT" ? "CREDENTIAL_STORE_CORRUPT" : "CREDENTIAL_PROTECTION_UNAVAILABLE");
      return;
    }
    deviceKey = loaded.deviceKey;
    if (loaded.discardedCorruptRefresh) {
      transition("UNAUTHENTICATED", "CREDENTIAL_STORE_CORRUPT");
      return;
    }
    if (!loaded.refresh) {
      transition("UNAUTHENTICATED", "NOT_AUTHENTICATED");
      return;
    }
    refreshToken = loaded.refresh.token;
    accountKey = loaded.refresh.accountKey;
    userName = loaded.refresh.userName;
    transition("AUTHENTICATING", "RESTORING");
    await refreshSession();
    ensureTimer();
  }

  async function tick(): Promise<void> {
    if (stopped) return;
    await run(async () => {
      if (stopped) return;
      if (state === "AUTHENTICATING" || state === "LOGGING_OUT") return;
      if (!refreshToken) return;
      if (accessToken && accessTokenExpiresAt - now() > config.refreshAheadMs) await verifyAccessToken();
      else await refreshSession();
    });
  }

  function triggerReverify(): void {
    const at = now();
    if (at - lastReverifyAt < reverifyThrottleMs) return;
    lastReverifyAt = at;
    void verifyNow().catch(() => undefined);
  }

  function authorizeProtectedOperation(at: number = now()): LicenseGateDecision {
    const decision = evaluateProtectedAccess(snapshot(), at, config.verifyIntervalMs);
    if (decision.allowed) return { allowed: true };
    if (decision.reason === "VERIFICATION_REQUIRED") triggerReverify();
    return { allowed: false, state, reason: decision.reason, message: licenseReasonMessage(decision.reason) };
  }

  /**
   * 受保护操作前的在线确认（U3 验收收口）。
   * 验证周期（默认 300 秒）只是定期主动请求服务端的频率，不是离线许可时长：
   * 即使上次成功验证仍落在验证周期内，只要当前无法向中央授权服务确认授权状态，
   * 受保护操作就必须被拒绝并进入受限状态（不提供离线宽限期）。
   * - 已处于受限/未登录/登录中/退出中：直接按当前快照拒绝，不发起确认；
   * - AUTHORIZED：向中央服务确认一次（verify，必要时先刷新令牌），确认失败按既有失败语义处理；
   * - 并发的受保护操作合并为同一次确认，避免放大请求。
   */
  function confirmProtectedOperation(): Promise<LicenseGateDecision> {
    if (state !== "AUTHORIZED") return Promise.resolve(authorizeProtectedOperation());
    if (!confirmation) {
      confirmation = (async () => {
        try {
          await verifyNow();
        } catch {
          // 确认过程本身异常同样视为“无法确认授权状态”（fail-closed）。
          markRestricted("UNEXPECTED_RESPONSE");
        } finally {
          confirmation = null;
        }
      })();
    }
    return confirmation.then(() => authorizeProtectedOperation());
  }

  function login(inputUserName: string, password: string): Promise<LicenseSnapshot> {
    return run(async () => {
      const trimmed = inputUserName.trim();
      if (!trimmed || !password) return snapshot();
      if (state === "LOGGING_OUT") return snapshot();
      if (!config.baseUrl || !client) {
        markRestricted("SERVICE_NOT_CONFIGURED");
        return snapshot();
      }
      const nextKey = licenseAccountKey(trimmed);
      transition("AUTHENTICATING", "AUTHENTICATING");
      // 账号切换：先注销并清理上一个账号的本机会话凭据，避免跨账号复用；不触碰本地项目与素材。
      if (refreshToken && accountKey && accountKey !== nextKey) {
        const previous = refreshToken;
        clearSessionMemory();
        await store.clearRefresh().catch(() => false);
        stopTimer();
        if (client) await client.logout(previous);
      }
      const key = await ensureDeviceKey();
      if (!key) return snapshot();
      const result = await client.login({
        userName: trimmed,
        password,
        deviceKey: key,
        ...(options.deviceName ? { deviceName: options.deviceName } : {}),
        ...(options.platform ? { platform: options.platform } : {}),
      });
      if (!result.ok) {
        handleLoginFailure(result.error);
        return snapshot();
      }
      accountKey = nextKey;
      await adoptSession(result.value);
      return snapshot();
    });
  }

  function logout(): Promise<LicenseSnapshot> {
    return run(async () => {
      if (state === "UNAUTHENTICATED" && !refreshToken) {
        transition("UNAUTHENTICATED", "SIGNED_OUT");
        return snapshot();
      }
      if (state !== "UNAUTHENTICATED") transition("LOGGING_OUT", "LOGGING_OUT");
      const token = refreshToken;
      // 尽力调用 U2 logout；网络失败不影响本地清理，也不删除任何本地项目或素材。
      if (token && client) await client.logout(token);
      clearSessionMemory();
      await store.clearRefresh().catch(() => false);
      stopTimer();
      transition("UNAUTHENTICATED", "SIGNED_OUT");
      return snapshot();
    });
  }

  function verifyNow(): Promise<LicenseSnapshot> {
    if (!verification) {
      verification = run(async () => {
        if (!config.baseUrl || !client) {
          if (state !== "RESTRICTED" || reason !== "SERVICE_NOT_CONFIGURED") markRestricted("SERVICE_NOT_CONFIGURED");
          return snapshot();
        }
        if (!refreshToken && !accessToken) {
          await restore();
          return snapshot();
        }
        if (state === "AUTHENTICATING" || state === "LOGGING_OUT") return snapshot();
        if (accessToken && accessTokenExpiresAt - now() > config.refreshAheadMs) await verifyAccessToken();
        else await refreshSession();
        return snapshot();
      }).finally(() => {
        verification = null;
      });
    }
    return verification;
  }

  function resetCredentials(): Promise<LicenseSnapshot> {
    return run(async () => {
      clearSessionMemory();
      await store.reset();
      deviceKey = null;
      stopTimer();
      transition("UNAUTHENTICATED", "NOT_AUTHENTICATED");
      return snapshot();
    });
  }

  function listDevices(): Promise<LicenseDeviceResult> {
    return run(async () => {
      if (!client || !refreshToken) return { ok: false, message: "尚未登录，无法读取设备列表。" };
      if (!accessToken || accessTokenExpiresAt - now() <= config.refreshAheadMs) await refreshSession();
      if (!accessToken) return { ok: false, message: "当前授权状态不可用，无法读取设备列表。" };
      const first = await client.listDevices(accessToken);
      if (first.ok) return { ok: true, value: first.value };
      if (first.error.kind === "http" && first.error.status === 401) {
        accessToken = null;
        await refreshSession();
        if (accessToken) {
          const retry = await client.listDevices(accessToken);
          if (retry.ok) return { ok: true, value: retry.value };
        }
      }
      return { ok: false, message: "无法读取设备列表，请稍后重试。" };
    });
  }

  function revokeDevice(deviceId: string): Promise<LicenseRevokeResult> {
    return run(async () => {
      if (!client || !refreshToken) return { ok: false, message: "尚未登录，无法管理设备。" };
      if (!accessToken || accessTokenExpiresAt - now() <= config.refreshAheadMs) await refreshSession();
      if (!accessToken) return { ok: false, message: "当前授权状态不可用，无法管理设备。" };
      const result = await client.revokeDevice(accessToken, deviceId);
      if (result.ok) return { ok: true, device: result.value.device };
      if (result.error.kind === "http" && result.error.status === 401) {
        accessToken = null;
        await refreshSession();
        if (accessToken) {
          const retry = await client.revokeDevice(accessToken, deviceId);
          if (retry.ok) return { ok: true, device: retry.value.device };
        }
      }
      if (result.error.errorCode === "DEVICE_NOT_FOUND") return { ok: false, message: "设备不存在或不属于当前账号。" };
      return { ok: false, message: "无法撤销该设备，请稍后重试。" };
    });
  }

  return {
    snapshot,
    authorizeProtectedOperation,
    confirmProtectedOperation,
    start() {
      if (started) return;
      started = true;
      stopped = false;
      void run(async () => {
        if (!stopped) await restore();
      }).catch(() => undefined);
    },
    stop() {
      stopped = true;
      started = false;
      stopTimer();
      clearSessionMemory();
    },
    login,
    logout,
    verifyNow,
    resetCredentials,
    listDevices,
    revokeDevice,
  };
}
