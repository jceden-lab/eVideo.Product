import type { LicenseReason, LicenseSnapshot, LicenseState } from "./licenseProtocol";

/**
 * U3-04 Desktop 授权状态机。
 * 五个状态与允许的迁移固定如下，任何未列出的迁移都视为编程错误（fail-closed）。
 */
const allowedTransitions: Record<LicenseState, readonly LicenseState[]> = {
  UNAUTHENTICATED: ["AUTHENTICATING", "RESTRICTED"],
  AUTHENTICATING: ["AUTHORIZED", "RESTRICTED", "UNAUTHENTICATED"],
  // AUTHORIZED -> UNAUTHENTICATED 只用于“本机授权凭据被显式重置”。
  AUTHORIZED: ["RESTRICTED", "AUTHENTICATING", "LOGGING_OUT", "UNAUTHENTICATED"],
  RESTRICTED: ["AUTHENTICATING", "AUTHORIZED", "UNAUTHENTICATED", "LOGGING_OUT"],
  LOGGING_OUT: ["UNAUTHENTICATED"],
};

export function canTransitionLicenseState(from: LicenseState, to: LicenseState): boolean {
  return from === to || allowedTransitions[from].includes(to);
}

/**
 * 受保护操作的放行判断（只读状态快照，不发网络请求）：
 * - 只有 AUTHORIZED 才可能放行；
 * - 且最近一次服务端验证必须落在验证周期内，否则需要重新验证（不提供离线宽限期）；
 * - RESTRICTED / UNAUTHENTICATED / AUTHENTICATING / LOGGING_OUT 一律拒绝。
 */
export function evaluateProtectedAccess(
  snapshot: Pick<LicenseSnapshot, "state" | "reason" | "verifiedAt">,
  now: number,
  verifyIntervalMs: number,
): { allowed: boolean; reason: LicenseReason } {
  if (snapshot.state !== "AUTHORIZED") {
    if (snapshot.state === "RESTRICTED") return { allowed: false, reason: snapshot.reason };
    if (snapshot.state === "AUTHENTICATING") return { allowed: false, reason: "AUTHENTICATING" };
    if (snapshot.state === "LOGGING_OUT") return { allowed: false, reason: "LOGGING_OUT" };
    return { allowed: false, reason: "NOT_AUTHENTICATED" };
  }
  if (snapshot.verifiedAt === null || !Number.isFinite(snapshot.verifiedAt) || now - snapshot.verifiedAt > verifyIntervalMs) {
    return { allowed: false, reason: "VERIFICATION_REQUIRED" };
  }
  return { allowed: true, reason: "NONE" };
}
