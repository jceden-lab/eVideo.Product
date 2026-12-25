import axios from "axios";

export type EditPlanStatus = "draft" | "pendingApproval" | "approved" | "rendering" | "succeeded" | "failed" | "cancelled";
export type EditRenderStatus = "queued" | "running" | "interrupted" | "finalizing" | "succeeded" | "failed" | "cancelled";

export type EditPlanClip = {
  clipId: string;
  assetId: string;
  order: number;
  sourceStartMs: number;
  sourceEndMs: number;
  enabled: boolean;
  durationMs: number;
  timelineStartMs: number;
};

export type EditPlanRenderJob = {
  renderJobId: string;
  editPlanId: string;
  status: EditRenderStatus;
  progress: { percent: number; updatedAt: number };
  error?: { code: string; message: string; details?: string; at: number };
  output: {
    path: string;
    outputAssetId: string;
    sha256?: string;
    size?: number;
    durationMs?: number;
    width?: number;
    height?: number;
    fps?: number;
    hasAudio?: boolean;
  };
  createdAt?: number;
  updatedAt?: number;
  startedAt?: number;
  finishedAt?: number;
};

export type EditPlanView = {
  version: 1;
  id: string;
  revision: number;
  title: string;
  request?: string;
  status: EditPlanStatus;
  output: { width: number; height: number; fps: number; format: "mp4"; videoCodec: "libx264"; audioCodec: "aac"; fit: "contain" };
  clips: EditPlanClip[];
  totalDurationMs: number;
  approval?: {
    revision: number;
    digest: string;
    projectId: string;
    approvedAt: number;
    inputs: { assetId: string; path: string; size?: number; sha256?: string; durationMs?: number; width?: number; height?: number; hasAudio?: boolean }[];
  };
  inputProjectRevision?: number;
  activeRenderJobId?: string;
  outputAssetId?: string;
  lastError?: { code: string; message: string; details?: string; at: number };
  createdAt: number;
  updatedAt: number;
  renderJob?: EditPlanRenderJob | null;
};

const client = axios.create({ baseURL: "/api/editing", headers: { "x-toonflow-workspace": "1" } });

type Envelope<T> = { code: number; data: T; message?: string };

function unwrap<T>(response: { data: Envelope<T> }, fallback: string): T {
  if (response.data.code !== 200 || response.data.data === undefined) throw new Error(response.data.message || fallback);
  return response.data.data;
}

export async function getEditPlan(directory: string, planId: string, signal?: AbortSignal) {
  const response = await client.get<Envelope<{ projectRevision: number; plan: EditPlanView }>>("/plans/get", { params: { directory, planId }, signal });
  return unwrap(response, "读取剪辑计划失败").plan;
}

/**
 * M5-WP3：项目内容视图读取剪辑计划列表（服务端已先做 renderJob 对账，不重复实现恢复逻辑）。
 * 返回的是 describeEditPlan 视图：含状态、成片素材 id 与最近错误，但不含 renderJob。
 */
export async function listEditPlans(directory: string, signal?: AbortSignal) {
  const response = await client.get<Envelope<{ projectRevision: number; plans: EditPlanView[] }>>("/plans/list", { params: { directory }, signal });
  return unwrap(response, "读取剪辑计划失败").plans;
}

export type EditClipUpdate = {
  clipId?: string;
  assetId: string;
  order: number;
  sourceStartMs: number;
  sourceEndMs: number;
  enabled: boolean;
};

export type UpdateEditPlanInput = {
  planId: string;
  expectedRevision: number;
  title?: string;
  request?: string;
  output?: EditPlanView["output"];
  clips?: EditClipUpdate[];
};

export async function updateEditPlan(directory: string, input: UpdateEditPlanInput) {
  const response = await client.put<Envelope<{ projectRevision: number; plan: EditPlanView }>>("/plans/update", { directory, ...input });
  return unwrap(response, "保存剪辑计划修改失败");
}

export async function approveEditPlan(directory: string, planId: string, expectedRevision: number) {
  const response = await client.post<Envelope<{ projectRevision: number; plan: EditPlanView }>>("/plans/approve", { directory, planId, expectedRevision });
  return unwrap(response, "批准剪辑计划失败");
}

export async function startEditRender(directory: string, planId: string) {
  const response = await client.post<Envelope<{ projectRevision: number; plan: EditPlanView; job: EditPlanRenderJob }>>("/render/start", { directory, planId });
  return unwrap(response, "启动渲染失败");
}

export async function cancelEditRender(directory: string, jobId: string) {
  const response = await client.post<Envelope<{ job: EditPlanRenderJob }>>("/render/cancel", { directory, jobId });
  return unwrap(response, "取消渲染失败").job;
}

export async function retryEditRender(directory: string, jobId: string) {
  const response = await client.post<Envelope<{ job: EditPlanRenderJob }>>("/render/retry", { directory, jobId });
  return unwrap(response, "重试渲染失败").job;
}
