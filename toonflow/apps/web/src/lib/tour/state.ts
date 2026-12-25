import type { TourCampaign } from "./types";
import { defaultPreferenceStorage } from "../devicePreferenceStorage";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D3）：新手导览状态的本机设备级持久化。
 *
 * - 存储位置是本机设备级持久化（服务端 settings.json 的 settings.stores 桶，键名 `evideo.tour.state.v1`），
 *   由 `@/lib/devicePreferenceStorage` 提供；不再依赖随机回环端口 origin 的 localStorage（D-02）。
 * - 每个 campaign 独立保存 id、revision、完成状态与跳过状态；彼此互不影响。
 * - 手动重播只增加 manualReplays 计数，不改写 completedRevision / skippedRevision / autoShownRevision。
 * - 不写项目文件、不写服务端、不上传；当前不支持跨设备同步，也不代表账号级状态。
 * - 自动导览进行到一半被异常中断（关窗、崩溃、页面销毁）时只留下 progress 进度，
 *   不会被记成已完成或已跳过；下次满足条件时从这一步恢复（见 pendingProgress / shouldAutoStart）。
 */

export const tourStateStorageKey = "evideo.tour.state.v1";
export const tourStateVersion = 1;

/**
 * 自动导览的未完成进度。只有“自动开始且未看完”的导览才会写入；
 * 手动重播不写进度，因此手动重播不会改变自动播放状态。
 */
export type TourProgress = {
  /** 记录进度时的 campaign revision；revision 变化后旧进度不再用于恢复。 */
  revision: number;
  /** 上次停留的步骤 id。 */
  stepId: string;
  /** 上次停留的步骤下标；步骤 id 在新版 campaign 里找不到时用来回退定位。 */
  stepIndex: number;
  updatedAt: number;
};

export type TourCampaignState = {
  id: string;
  /** 最近一次与用户交互时的 campaign revision。 */
  revision: number;
  /** 用户完整看完并点「完成」时的最高 revision；0 表示从未完成。 */
  completedRevision: number;
  /** 用户点「跳过」时的最高 revision；0 表示从未跳过。 */
  skippedRevision: number;
  /** 最近一次自动开始（含恢复）的 revision；配合 progress 判断是否需要恢复。 */
  autoShownRevision: number;
  completedAt?: number;
  skippedAt?: number;
  autoShownAt?: number;
  manualReplays: number;
  /** 自动导览被异常中断时留下的未完成步骤；完成、跳过或没有进度时不存在。 */
  progress?: TourProgress;
};

export type TourState = { version: number; campaigns: Record<string, TourCampaignState> };

export type TourStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function emptyTourState(): TourState {
  return { version: tourStateVersion, campaigns: {} };
}

function revisionValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function timeValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined;
}

function progressValue(raw: unknown): TourProgress | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const revision = revisionValue(record.revision);
  const stepId = typeof record.stepId === "string" ? record.stepId.trim().slice(0, 80) : "";
  const rawIndex = record.stepIndex;
  const stepIndex = typeof rawIndex === "number" && Number.isFinite(rawIndex) && rawIndex >= 0 ? Math.floor(rawIndex) : -1;
  if (!revision || !stepId || stepIndex < 0) return undefined;
  return { revision, stepId, stepIndex, updatedAt: timeValue(record.updatedAt) ?? 0 };
}

function normalizeCampaign(id: string, raw: unknown): TourCampaignState {
  const record = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const completedRevision = revisionValue(record.completedRevision);
  const skippedRevision = revisionValue(record.skippedRevision);
  const progress = progressValue(record.progress);
  return {
    id,
    revision: Math.max(revisionValue(record.revision), completedRevision, skippedRevision),
    completedRevision,
    skippedRevision,
    autoShownRevision: revisionValue(record.autoShownRevision),
    ...(timeValue(record.completedAt) === undefined ? {} : { completedAt: timeValue(record.completedAt) }),
    ...(timeValue(record.skippedAt) === undefined ? {} : { skippedAt: timeValue(record.skippedAt) }),
    ...(timeValue(record.autoShownAt) === undefined ? {} : { autoShownAt: timeValue(record.autoShownAt) }),
    manualReplays: revisionValue(record.manualReplays),
    ...(progress ? { progress } : {}),
  };
}

/** 容错解析：结构不符时退回空状态，绝不因为坏数据阻断应用启动。 */
export function parseTourState(raw: unknown): TourState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyTourState();
  const record = raw as Record<string, unknown>;
  if (record.version !== tourStateVersion) return emptyTourState();
  const source = record.campaigns && typeof record.campaigns === "object" && !Array.isArray(record.campaigns)
    ? record.campaigns as Record<string, unknown>
    : {};
  const campaigns: Record<string, TourCampaignState> = {};
  for (const [id, value] of Object.entries(source)) {
    if (!id || id.length > 64) continue;
    campaigns[id] = normalizeCampaign(id, value);
  }
  return { version: tourStateVersion, campaigns };
}

export function defaultTourStorage(): TourStorage | null {
  return defaultPreferenceStorage();
}

export function loadTourState(storage: TourStorage | null = defaultTourStorage()): TourState {
  if (!storage) return emptyTourState();
  try {
    const text = storage.getItem(tourStateStorageKey);
    return text ? parseTourState(JSON.parse(text)) : emptyTourState();
  } catch {
    return emptyTourState();
  }
}

export function saveTourState(state: TourState, storage: TourStorage | null = defaultTourStorage()): TourState {
  if (!storage) return state;
  try {
    storage.setItem(tourStateStorageKey, JSON.stringify(state));
  } catch {
    // 存储被禁用或已满时导览仍可在本次会话内使用，只是不保留进度。
  }
  return state;
}

export function clearTourState(storage: TourStorage | null = defaultTourStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(tourStateStorageKey);
  } catch {
    // 忽略存储异常。
  }
}

export function campaignState(state: TourState, campaignId: string): TourCampaignState {
  return state.campaigns[campaignId] ?? normalizeCampaign(campaignId, {});
}

/** 用户对该 campaign 已处理到哪个 revision（完成或跳过都算处理过）。 */
export function handledRevision(value: TourCampaignState) {
  return Math.max(value.completedRevision, value.skippedRevision);
}

/**
 * 自动播放判定：只看该 campaign 自己的 revision 与状态。
 * 应用版本号、bugfix、其他 campaign 的完成或跳过都不参与判定。
 *
 * - 已完成 / 已跳过（handledRevision >= revision）：false，不再自动播放。
 * - 自动导览异常中断、留下同一 revision 的 progress：true，下次合适时机恢复。
 * - 已经自动弹出过同一 revision 但没有进度（例如旧版本留下的状态）：false，不反复打扰。
 * - 从未自动弹出：true，在首次进入的合适时机自动开始。
 */
export function shouldAutoStart(state: TourState, campaign: TourCampaign): boolean {
  if (!campaign.autoStart || campaign.steps.length === 0) return false;
  const value = campaignState(state, campaign.id);
  if (campaign.revision <= handledRevision(value)) return false;
  if (pendingProgress(state, campaign)) return true;
  return value.autoShownRevision < campaign.revision;
}

/** 用户可主动重播的 campaign（手动重播不要求任何状态）。 */
export function replayableCampaigns(campaigns: readonly TourCampaign[]): TourCampaign[] {
  return campaigns.filter(campaign => campaign.steps.length > 0);
}

type TourCampaignPatch = { [K in keyof TourCampaignState]?: TourCampaignState[K] | undefined };

function update(state: TourState, campaign: TourCampaign, patch: TourCampaignPatch): TourState {
  const current = campaignState(state, campaign.id);
  const next: TourCampaignState = { ...current, revision: Math.max(current.revision, campaign.revision) };
  for (const key of Object.keys(patch) as (keyof TourCampaignState)[]) {
    const value = patch[key];
    if (value === undefined) delete (next as Record<string, unknown>)[key];
    else (next as Record<string, unknown>)[key] = value;
  }
  return { version: tourStateVersion, campaigns: { ...state.campaigns, [campaign.id]: next } };
}

/** 自动弹出（含恢复）：只记录「已经自动开始过这个 revision」，不代表完成或跳过。 */
export function recordAutoShown(state: TourState, campaign: TourCampaign, at = Date.now()): TourState {
  return update(state, campaign, { autoShownRevision: campaign.revision, autoShownAt: at });
}

/** 手动重播：不改写完成/跳过/自动播放记录。 */
export function recordManualReplay(state: TourState, campaign: TourCampaign): TourState {
  const current = campaignState(state, campaign.id);
  return update(state, campaign, { manualReplays: current.manualReplays + 1 });
}

/**
 * 自动导览进入某一步：记录“进行中”的进度。
 * 只由自动开始的导览调用；手动重播不写进度，因此不会改变自动播放状态。
 * 写入进度不等于完成或跳过，也不会让下次刷新无条件弹窗——是否恢复由 shouldAutoStart 与
 * resume.ts 的路由 / 目标可见性检查共同决定。
 */
export function recordProgress(state: TourState, campaign: TourCampaign, step: { stepId: string; stepIndex: number }, at = Date.now()): TourState {
  const stepId = step.stepId.trim().slice(0, 80);
  const stepIndex = Number.isFinite(step.stepIndex) && step.stepIndex >= 0 ? Math.floor(step.stepIndex) : 0;
  if (!stepId) return state;
  return update(state, campaign, { progress: { revision: campaign.revision, stepId, stepIndex, updatedAt: at } });
}

/**
 * 可以恢复的中断进度：必须还没完成、没跳过，并且进度记录的是当前 revision。
 * 旧 revision 留下的进度不再用于恢复（此时按“未开始”重新判断）。
 */
export function pendingProgress(state: TourState, campaign: TourCampaign): TourProgress | null {
  const value = campaignState(state, campaign.id);
  if (campaign.revision <= handledRevision(value)) return null;
  const progress = value.progress;
  if (!progress || progress.revision !== campaign.revision) return null;
  return progress;
}

export function recordCompleted(state: TourState, campaign: TourCampaign, at = Date.now()): TourState {
  const current = campaignState(state, campaign.id);
  return update(state, campaign, {
    completedRevision: Math.max(current.completedRevision, campaign.revision),
    completedAt: at,
    autoShownRevision: Math.max(current.autoShownRevision, campaign.revision),
    progress: undefined,
  });
}

export function recordSkipped(state: TourState, campaign: TourCampaign, at = Date.now()): TourState {
  const current = campaignState(state, campaign.id);
  return update(state, campaign, {
    skippedRevision: Math.max(current.skippedRevision, campaign.revision),
    skippedAt: at,
    autoShownRevision: Math.max(current.autoShownRevision, campaign.revision),
    progress: undefined,
  });
}
