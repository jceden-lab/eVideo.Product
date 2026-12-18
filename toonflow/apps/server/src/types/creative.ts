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
    result?: CreativeStepResultView;
    input: Record<string, unknown>;
  }[];
};
