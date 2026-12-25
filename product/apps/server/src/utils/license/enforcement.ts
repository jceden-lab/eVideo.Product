import type { NextFunction, Request, Response } from "express";
import { serverLicenseOperationClass } from "./policy";

/**
 * U4 Local Server 独立授权保护：进程内授权边界。
 *
 * 信任边界（最小实现）：
 *   - 授权状态只有一个可信来源：由 Desktop 主进程持有的 U3 授权控制器，以**进程内对象**
 *     （ServerLicenseAuthority）注入；它只根据 U2 中央授权服务的返回更新状态。
 *   - 本模块**不读取任何 HTTP 输入**：没有授权请求头、Cookie、查询参数、请求体字段，
 *     也没有可被 HTTP 写入的本地配置文件。普通 HTTP 调用方无法把状态改成已授权。
 *   - 没有注册可信授权来源时（例如 Local Server 被独立启动）受保护操作一律拒绝（fail-closed）。
 *   - 每次受保护操作都向可信来源请求一次**在线确认**（不缓存、不设本地时间窗口），
 *     因此网络不可用或无法确认授权时立即拒绝，不提供离线宽限期。
 *   - 只有 Desktop 本机网关在完成同一请求的在线确认后，才能用进程内对象标记
 *     （markLicenseConfirmedForRequest）避免重复往返；该标记不可通过 HTTP 伪造。
 */

export const licenseRestrictedErrorCode = "LICENSE_RESTRICTED";

export type ServerLicenseEnforcementMode = "enforce" | "disabled";

export interface ServerLicenseDecision {
  allowed: boolean;
  state?: string;
  reason?: string;
  message?: string;
}

/** 由 Desktop 主进程提供的只读授权来源（U3 LicenseController 结构兼容）。 */
export interface ServerLicenseAuthority {
  /** 只读快照：仅用于诊断与状态展示，不作为放行依据。 */
  snapshot(): { state: string; reason: string };
  /** 受保护操作前的在线确认（向 U2 中央授权服务确认当前授权状态）。 */
  confirmProtectedOperation(): Promise<ServerLicenseDecision>;
}

export interface ServerLicenseStatus {
  mode: ServerLicenseEnforcementMode;
  authorityRegistered: boolean;
  revision: number;
}

let mode: ServerLicenseEnforcementMode = "disabled";
let authority: ServerLicenseAuthority | null = null;
let revision = 0;
/** 已由本进程可信网关为本次请求完成在线确认的响应对象；不经过 HTTP，不可伪造。 */
const confirmedRequests = new WeakSet<object>();

/**
 * 由 createApp 在挂载 Local Server 时调用。
 * 默认 `enforce` 且没有授权来源 → 受保护操作全部拒绝（Local Server 启动默认未授权）。
 * 只有明确传入 `disabled` 的非授权产品形态（非 Windows 内测桌面）才不启用授权边界。
 */
export function configureServerLicense(options: {
  enforcement?: ServerLicenseEnforcementMode;
  authority?: ServerLicenseAuthority | null;
}): void {
  mode = options.enforcement === "disabled" ? "disabled" : "enforce";
  authority = options.authority ?? null;
  revision += 1;
}

/** 注册/替换可信授权来源（仅进程内调用）。返回撤销函数。 */
export function installServerLicenseAuthority(next: ServerLicenseAuthority | null): () => void {
  authority = next;
  revision += 1;
  return () => {
    if (authority === next) {
      authority = null;
      revision += 1;
    }
  };
}

/** 测试与进程清理用：回到“未挂载 Local Server”的库状态。 */
export function resetServerLicenseEnforcement(): void {
  mode = "disabled";
  authority = null;
  revision += 1;
}

export function serverLicenseStatus(): ServerLicenseStatus {
  return { mode, authorityRegistered: authority !== null, revision };
}

function restricted(decision: ServerLicenseDecision, state: string): ServerLicenseDecision {
  return {
    allowed: false,
    state: decision.state ?? state,
    reason: decision.reason ?? "LICENSE_RESTRICTED",
    message: decision.message ?? "当前授权状态不允许此操作。",
  };
}

/**
 * 受保护操作的统一判定入口（HTTP 中间件与内部执行边界共用）。
 * 每次都向可信来源请求在线确认；来源缺失、异常或返回结构不合法时一律拒绝。
 */
export async function confirmServerProtectedOperation(action: string): Promise<ServerLicenseDecision> {
  if (mode === "disabled") return { allowed: true };
  void action;
  const current = authority;
  if (!current) {
    return {
      allowed: false,
      state: "UNAUTHENTICATED",
      reason: "LICENSE_AUTHORITY_MISSING",
      message: "Local Server 尚未取得可信授权来源，受保护操作已拒绝。",
    };
  }
  try {
    const decision = await current.confirmProtectedOperation();
    if (!decision || typeof decision !== "object" || typeof decision.allowed !== "boolean") {
      return restricted({ allowed: false }, "RESTRICTED");
    }
    return decision.allowed ? { allowed: true } : restricted(decision, "RESTRICTED");
  } catch {
    // 确认过程抛错同样视为“无法确认授权状态”。
    return restricted({ allowed: false, reason: "LICENSE_AUTHORITY_UNAVAILABLE" }, "RESTRICTED");
  }
}

export class LicenseRestrictedError extends Error {
  readonly status = 403;
  readonly code = licenseRestrictedErrorCode;
  readonly errorCode = licenseRestrictedErrorCode;
  readonly state: string;
  readonly reason: string;
  readonly action: string;

  constructor(decision: ServerLicenseDecision, action: string) {
    super(decision.message ?? "当前授权状态不允许此操作。");
    this.name = "LicenseRestrictedError";
    this.state = decision.state ?? "RESTRICTED";
    this.reason = decision.reason ?? "LICENSE_RESTRICTED";
    this.action = action;
  }
}

export function isLicenseRestrictedError(cause: unknown): cause is LicenseRestrictedError {
  return !!cause && typeof cause === "object"
    && (cause as { errorCode?: unknown }).errorCode === licenseRestrictedErrorCode;
}

export function licenseRestrictedResponseBody(error: LicenseRestrictedError) {
  return {
    code: 403,
    errorCode: licenseRestrictedErrorCode,
    state: error.state,
    reason: error.reason,
    message: error.message,
  };
}

/**
 * 内部执行边界（Agent / Worker / 后台任务 / 任务恢复 / 生成 / FFmpeg / 渲染）使用。
 * 未授权时抛出 403 LICENSE_RESTRICTED，调用方不会进入实际执行。
 */
export async function requireServerProtectedOperation(action: string): Promise<void> {
  const decision = await confirmServerProtectedOperation(action);
  if (!decision.allowed) throw new LicenseRestrictedError(decision, action);
}

/**
 * 仅由 Desktop 本机网关在**已为本次请求完成在线确认**后调用，
 * 让 Local Server 的中间件不再重复向中央授权服务确认一次。
 */
export function markLicenseConfirmedForRequest(response: object): void {
  confirmedRequests.add(response);
}

export function licenseGuardMiddleware() {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (mode === "disabled") return next();
    if (serverLicenseOperationClass(request.method, request.path) === "read") return next();
    if (confirmedRequests.has(response)) return next();
    void confirmServerProtectedOperation(`${request.method} ${request.path}`).then(decision => {
      if (decision.allowed) return next();
      response.status(403).json({
        code: 403,
        errorCode: licenseRestrictedErrorCode,
        state: decision.state ?? "RESTRICTED",
        reason: decision.reason ?? "LICENSE_RESTRICTED",
        message: decision.message ?? "当前授权状态不允许此操作。",
      });
    }, next);
  };
}
