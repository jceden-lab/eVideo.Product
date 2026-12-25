import axios from "axios";
import { translate } from "@toonflow/i18n";

/**
 * 把本机接口或网络异常整理成普通用户能理解的反馈。
 * 服务端已经翻译的 message 优先保留；原始错误只留在调用方的技术详情区域。
 */
export function userFacingError(cause: unknown, fallback: string) {
  const response = axios.isAxiosError(cause) ? cause.response : undefined;
  const serverMessage = response?.data && typeof response.data === "object" && "message" in response.data
    ? (response.data as { message?: unknown }).message
    : undefined;
  if (typeof serverMessage === "string" && serverMessage.trim()) return serverMessage.trim();

  const code = axios.isAxiosError(cause) ? cause.code : undefined;
  const detail = cause instanceof Error ? cause.message.trim() : "";
  if (code === "ECONNABORTED" || code === "ETIMEDOUT" || /timeout/i.test(detail)) {
    return translate("请求超时，请重试。");
  }
  if (!response && (code === "ERR_NETWORK" || /network|fetch|connection|connect|socket/i.test(detail))) {
    return translate("无法连接本机服务，请检查本机服务后重试。");
  }
  if (response?.status) return translate("操作失败（HTTP {0}）。请稍后重试。", [response.status]);
  return detail || fallback;
}
