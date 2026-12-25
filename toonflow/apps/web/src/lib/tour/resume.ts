import type { TourCampaign, TourResumePoint, TourStep } from "./types";
import { pendingProgress, shouldAutoStart, type TourProgress, type TourState } from "./state";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D3 收尾）：异常中断后的恢复判定（与 Vue / DOM 无关）。
 *
 * 负责人确定的自动播放语义：
 *   未开始            → 在合适的首次进入时机自动启动
 *   进行中但异常中断  → 下次合适时机恢复未完成的那一步
 *   已完成 / 已跳过   → 不再自动播放
 *   手动重播          → 不改变自动播放状态（不写进度、不改完成或跳过记录）
 *
 * 本模块只回答“现在能不能自动开始 / 恢复、从哪里开始”，DOM 是否可见由宿主通过 context 传入。
 */

export type TourStartContext = {
  /** 当前路由 path（例如 /home、/workspace）；用于确认页面已经准备好。 */
  routePath: string;
  /** 是否已经打开项目（workspace / plan / edit 需要）。 */
  projectOpen: boolean;
  /** 该步骤此刻是否有可见目标（宿主按 data-tour 锚点判断，包含步骤自带的后备锚点）。 */
  visible(step: TourStep): boolean;
  /** campaign 首步的主锚点是否可见；保持 M5 既有规则：没有计划卡时不自动弹出计划 / 剪辑导览。 */
  primaryVisible(campaign: TourCampaign): boolean;
  /** 本会话内该 campaign 是否已经因为异常结束而暂停自动恢复（避免反复弹出或死循环）。 */
  blocked?: boolean;
  /**
   * M5 D-07：首页提交的创作需求正在送进工作区会话（排队 / 提交中）。
   * 此时暂缓自动导览，避免导览的「切到项目内容并收起右侧面板」抢走刚打开的 AI 创作面板。
   */
  pendingDelivery?: boolean;
};

export type TourStartDecision =
  /** 可以开始：resume 非空表示从上次中断的那一步继续，为空表示从 campaign 起始步骤开始。 */
  | { action: "start"; resume: TourResumePoint | null; reason: "first-run" | "resume" | "fallback" }
  /** 现在不具备条件，等下一次合适时机（路由变化、锚点挂载、项目打开）。 */
  | { action: "defer"; reason: "blocked" | "handled" | "not-ready" | "pending-delivery" };

/** 这一步是否属于当前路由；没有声明 route 的步骤在任何路由都可以展示。 */
export function routeReady(step: TourStep, routePath: string) {
  return !step.route || step.route === routePath;
}

/** 把中断进度定位回 campaign 里的步骤下标：优先按步骤 id，找不到时退回记录的下标。 */
export function resumeStepIndex(campaign: TourCampaign, progress: TourProgress): number | null {
  const byId = campaign.steps.findIndex(step => step.id === progress.stepId);
  if (byId >= 0) return byId;
  if (Number.isInteger(progress.stepIndex) && progress.stepIndex >= 0 && progress.stepIndex < campaign.steps.length) {
    return progress.stepIndex;
  }
  return null;
}

/**
 * 自动开始 / 恢复判定：
 *
 * 1. 本会话已异常结束过、已完成、已跳过 → 暂缓（不会自动再弹）。
 * 2. 有同一 revision 的中断进度，且当前路由与目标都就绪 → 回到那一步恢复。
 * 3. 中断的那一步现在无法恢复 → 只有在 campaign 起始步骤此刻可用时才安全回退到起始步骤；
 *    否则暂缓，等下一次合适时机，绝不带着失效目标启动。
 * 4. 没有中断进度（未开始）→ 在起始步骤可用的首次时机自动开始。
 */
export function decideAutoStart(state: TourState, campaign: TourCampaign, context: TourStartContext): TourStartDecision {
  if (context.blocked) return { action: "defer", reason: "blocked" };
  if (!shouldAutoStart(state, campaign)) return { action: "defer", reason: "handled" };
  if (campaign.requiresProject && !context.projectOpen) return { action: "defer", reason: "not-ready" };
  if (context.pendingDelivery) return { action: "defer", reason: "pending-delivery" };

  const progress = pendingProgress(state, campaign);
  if (progress) {
    const index = resumeStepIndex(campaign, progress);
    const step = index === null ? null : campaign.steps[index];
    if (step && routeReady(step, context.routePath) && context.visible(step)) {
      return { action: "start", resume: { stepId: step.id, stepIndex: index! }, reason: "resume" };
    }
  }

  const first = campaign.steps[0];
  if (!first || !routeReady(first, context.routePath) || !context.primaryVisible(campaign)) {
    return { action: "defer", reason: "not-ready" };
  }
  return { action: "start", resume: null, reason: progress ? "fallback" : "first-run" };
}
