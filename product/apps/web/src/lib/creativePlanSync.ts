/**
 * EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE（D-04）：创作计划卡之间的状态同步信号。
 *
 * 同一段对话里重新提交新计划时，服务端会把被替代的旧计划标记为 cancelled 并写入 supersededBy；
 * 旧计划卡只在挂载时读取一次自己的计划记录，因此同一会话内仍显示「等待你确认」。
 * 新计划卡读到 `supersedes` 后广播被替代的计划编号，对应的旧计划卡重新读取自己的记录即可显示
 * 「已取消 / 已被后来提交的新计划替代」——不改变任何服务端计划生命周期、替代关系或确认链路。
 *
 * 只做浏览器内事件通知，不依赖 Vue / axios，可在 verification 中直接验证。
 */

export const creativePlanReplacedEvent = "evideo:creative-plan-replaced";

export type CreativePlanReplacedDetail = { planIds: string[] };

function normalizePlanIds(planIds: unknown): string[] {
  if (!Array.isArray(planIds)) return [];
  return [...new Set(planIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0))];
}

/** 新计划替代了旧计划：广播被替代的计划编号，让对应计划卡重新读取自己的状态。 */
export function notifyCreativePlansReplaced(planIds: readonly string[]) {
  const detail: CreativePlanReplacedDetail = { planIds: normalizePlanIds(planIds) };
  if (!detail.planIds.length || typeof window === "undefined") return detail;
  window.dispatchEvent(new CustomEvent<CreativePlanReplacedDetail>(creativePlanReplacedEvent, { detail }));
  return detail;
}

/** 当前计划卡关心的计划编号是否在本次替代事件里。 */
export function planReplacedIncludes(detail: CreativePlanReplacedDetail | undefined, planId: string | undefined) {
  if (!detail || !planId) return false;
  return normalizePlanIds(detail.planIds).includes(planId);
}
