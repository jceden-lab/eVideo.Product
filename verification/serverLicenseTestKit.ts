/**
 * U4 Local Server 授权边界测试夹具（只被 verification/ 使用，不被产品源码、构建或安装包引用）。
 *
 * 既有 Local Server 路由回归在 U4 之后默认处于「授权边界已启用」状态，
 * 因此这些回归显式注入一个“已授权”的桩授权来源：它们继续覆盖既有业务行为，
 * 同时仍然完整经过 U4 的授权边界（策略分类 → 在线确认 → 放行）。
 */
import {
  installServerLicenseAuthority,
  resetServerLicenseEnforcement,
  serverLicenseStatus,
  type ServerLicenseAuthority,
  type ServerLicenseDecision,
} from "../toonflow/apps/server/src/utils/license/index.ts";

export interface StubAuthorityState {
  allowed: boolean;
  state?: string;
  reason?: string;
  message?: string;
}

export interface StubLicenseAuthority {
  authority: ServerLicenseAuthority;
  /** 每次“在线确认”被调用的 action 记录（含 HTTP 与内部边界）。 */
  confirmations: string[];
  count(): number;
  reset(): void;
  set(next: StubAuthorityState): void;
  /** 让下一次（或之后所有）确认抛错，模拟“无法确认授权状态”。 */
  setFailure(value: boolean): void;
}

export function createStubLicenseAuthority(initial: StubAuthorityState = { allowed: true }): StubLicenseAuthority {
  let current: StubAuthorityState = { allowed: initial.allowed, state: initial.state, reason: initial.reason, message: initial.message };
  let failure = false;
  const confirmations: string[] = [];
  const authority: ServerLicenseAuthority = {
    snapshot: () => ({
      state: current.state ?? (current.allowed ? "AUTHORIZED" : "RESTRICTED"),
      reason: current.reason ?? (current.allowed ? "NONE" : "NOT_AUTHENTICATED"),
    }),
    async confirmProtectedOperation(): Promise<ServerLicenseDecision> {
      confirmations.push("confirm");
      if (failure) throw new Error("synthetic authority failure");
      if (current.allowed) return { allowed: true };
      return {
        allowed: false,
        state: current.state ?? "RESTRICTED",
        reason: current.reason ?? "NOT_AUTHENTICATED",
        message: current.message ?? "当前授权状态不允许此操作。",
      };
    },
  };
  return {
    authority,
    confirmations,
    count: () => confirmations.length,
    reset: () => { confirmations.length = 0; },
    set: next => { current = { ...next }; },
    setFailure: value => { failure = value; },
  };
}

/** 已授权桩授权来源：既有 Local Server 路由回归在启用授权边界的前提下继续验证业务行为。 */
export function authorizedLicenseAuthority(): ServerLicenseAuthority {
  return createStubLicenseAuthority({ allowed: true }).authority;
}

/** 把进程级授权边界恢复为“未挂载 Local Server”的库状态（测试收尾用）。 */
export function cleanupServerLicenseEnforcement(): void {
  resetServerLicenseEnforcement();
}

export { installServerLicenseAuthority, serverLicenseStatus };
