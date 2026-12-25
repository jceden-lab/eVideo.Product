import { licenseOperationClass } from "./licenseOperationPolicy";
import { licenseReasonMessage, type LicenseGateDecision } from "./licenseProtocol";

/**
 * 受保护操作的拦截点（Desktop 本机 HTTP 网关）。
 * 判断只读内存状态快照，不信任任何页面传入的状态、Cookie 或本地缓存文件。
 *
 * 验收收口（U3）：受保护操作必须先向中央授权服务在线确认当前授权状态（confirmProtectedOperation），
 * 不能仅凭“上次成功验证仍落在 300 秒验证周期内”放行——验证周期是定期主动请求服务端的频率，
 * 不是离线许可时长。只读入口（GET/HEAD/OPTIONS 与显式列出的本机操作）不做在线确认。
 */
export interface LicenseGate {
  /** 只读快照判定（不发网络请求），用于展示与内部一致性检查。 */
  authorizeProtectedOperation(now?: number): LicenseGateDecision;
  /**
   * 受保护操作前的在线确认：向中央授权服务确认一次当前授权状态。
   * 已处于受限/未登录等状态时直接拒绝（不发起确认）；确认失败按既有失败语义进入受限或未登录。
   */
  confirmProtectedOperation(): Promise<LicenseGateDecision>;
}

export interface LicenseGateRequest {
  method: string;
  path: string;
}

export interface LicenseGateResponse {
  status(code: number): { json(body: unknown): unknown };
}

export type LicenseGateNext = (error?: unknown) => void;

export const licenseRestrictedErrorCode = "LICENSE_RESTRICTED";

export interface LicenseGateRejection {
  code: 403;
  errorCode: typeof licenseRestrictedErrorCode;
  state: string;
  reason: string;
  message: string;
}

/**
 * 返回拒绝响应体（允许时返回 null）。
 * 同时用于独立中间件与 Windows 内测网关的“按路径分流”中间件，确保 app/pass 两类入口都被覆盖。
 * 只读入口直接放行且不触发在线确认；受保护入口必须完成在线确认后才放行。
 */
export async function licenseGateRejection(gate: LicenseGate, method: string, path: string): Promise<LicenseGateRejection | null> {
  if (licenseOperationClass(method, path) === "read") return null;
  const decision = await gate.confirmProtectedOperation();
  if (decision.allowed) return null;
  return {
    code: 403,
    errorCode: licenseRestrictedErrorCode,
    state: decision.state,
    reason: decision.reason,
    message: `当前授权状态不允许此操作。${licenseReasonMessage(decision.reason)}`,
  };
}

export function licenseGateMiddleware(gate: LicenseGate) {
  return (request: LicenseGateRequest, response: LicenseGateResponse, next: LicenseGateNext): void => {
    void licenseGateRejection(gate, request.method, request.path).then(rejection => {
      if (!rejection) {
        next();
        return;
      }
      response.status(rejection.code).json(rejection);
    }, error => next(error));
  };
}
