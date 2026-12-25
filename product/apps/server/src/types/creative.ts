export type CreativeArtifactView = {
  path: string;
  mediaType: "file" | "image" | "video";
  mimeType?: string;
  sha256: string;
};

export type CreativeAdoptionView = {
  path: string;
  mediaType: "file" | "image" | "video";
  stepId: string;
  stepIndex: number;
  sha256: string;
  adoptedAt: number;
};

export type CreativePlanStepState = "pending" | "running" | "succeeded" | "failed" | "unknown" | "interrupted" | "blocked";
export type CreativePlanStepAction = "localWrite" | "generateImage" | "generateVideo"
  | "writeStory" | "writeCharacter" | "writeScene" | "writeShot" | "adoptMedia";
export type CreativeStepResultView = { entityId?: string; assetId?: string; projectRevision?: number };

export type CreativePlanView = {
  id: string;
  revision: number;
  /** 用户可见的计划内容版本（第 N 版）；只在用户修改计划内容时递增。 */
  contentVersion?: number;
  /** 本计划替代的较早计划（同一对话内提交新计划时旧计划被取消）。 */
  supersedes?: string[];
  /** 本计划被哪个更新的计划替代（状态为已取消时）。 */
  supersededBy?: string;
  version?: number;
  title: string;
  goal: string;
  status: "proposed" | "approved" | "rejected" | "running" | "completed" | "failed" | "cancelled";
  sourceRunId?: string;
  executionRunIds: string[];
  approvalRevision?: number;
  adoptedPath?: string;
  adoptions: CreativeAdoptionView[];
  projectId?: string;
  projectRevision?: number;
  request?: string;
  resolvedRefs?: Record<string, { kind: string; id: string }>;
  steps: {
    id: string;
    index: number;
    key?: string;
    dependsOn?: string[];
    action: CreativePlanStepAction;
    title: string;
    description: string;
    state: CreativePlanStepState;
    taskId?: string;
    runId?: string;
    artifacts: CreativeArtifactView[];
    error?: string;
    /** 失败原因是受控内测的模型能力策略拦截（不是执行出错，也没有发起任何模型请求）。 */
    blockedByPolicy?: boolean;
    result?: CreativeStepResultView;
    input: Record<string, unknown>;
  }[];
};
