import { ref } from "vue";
import type { TourCampaign } from "./types";
import { allTourCampaigns } from "./campaigns";
import { replayableCampaigns } from "./state";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（WP5）：导览对外的入口。
 * TourHost 在 App 根级挂载并注册 starter；页面只通过 startTour() 请求重播或开始。
 */

/** 工作区收到该事件后按 detail.panel 展开对应面板（AI 创作 / 项目内容）。 */
export const tourPrepareEvent = "evideo:tour-prepare";
/** 计划卡 / 剪辑卡挂载时派发，提示宿主可以尝试自动开始对应 campaign。 */
export const tourAnchorEvent = "evideo:tour-anchor";

export type TourStartOptions = { manual?: boolean };
type TourStarter = (campaignId: string, options?: TourStartOptions) => Promise<boolean>;

let starter: TourStarter | null = null;

/** 当前是否有导览在进行（供界面禁用入口或调试）。 */
export const tourActive = ref(false);

export function registerTourStarter(next: TourStarter | null) {
  starter = next;
}

export async function startTour(campaignId: string, options: TourStartOptions = {}): Promise<boolean> {
  if (!starter) return false;
  return starter(campaignId, options);
}

/** 帮助面板里「重播新手导览」的可选项。 */
export function tourReplayMenu(): TourCampaign[] {
  return replayableCampaigns(allTourCampaigns());
}

export function notifyTourAnchor(campaignId: string) {
  window.dispatchEvent(new CustomEvent(tourAnchorEvent, { detail: { campaign: campaignId } }));
}
