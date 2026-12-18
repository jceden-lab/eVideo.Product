export const creativePlanHistoryUnavailableMessage = "该创作计划记录未随项目迁移到当前环境。项目中的创作内容和已生成素材不受影响。";

export type CreativePlanLoadFailure = {
  kind: "unavailable" | "error";
  message: string;
};

type ErrorShape = {
  message?: unknown;
  code?: unknown;
  response?: {
    status?: unknown;
    data?: { code?: unknown; message?: unknown } | null;
  };
};

function messageText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export function classifyCreativePlanLoadError(cause: unknown): CreativePlanLoadFailure {
  const failure = cause && typeof cause === "object" ? cause as ErrorShape : undefined;
  const response = failure?.response;
  const status = typeof response?.status === "number" ? response.status : undefined;
  if (status === 404) {
    return { kind: "unavailable", message: creativePlanHistoryUnavailableMessage };
  }
  const detail = messageText(response?.data?.message) || messageText(failure?.message) || "未知错误";
  if (status !== undefined) {
    return { kind: "error", message: `读取创作计划失败（HTTP ${status}）：${detail}` };
  }
  const networkCode = messageText(failure?.code);
  if (networkCode.startsWith("ERR_") || /network|fetch|connection|connect|timeout|socket/i.test(detail)) {
    return { kind: "error", message: `无法连接本机服务，创作计划未加载：${detail}` };
  }
  return { kind: "error", message: `读取创作计划失败：${detail}` };
}
