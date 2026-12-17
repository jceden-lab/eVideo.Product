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

export type CreativePlanView = {
  id: string;
  revision: number;
  title: string;
  goal: string;
  status: "proposed" | "approved" | "rejected" | "running" | "completed" | "failed" | "cancelled";
  sourceRunId?: string;
  executionRunIds: string[];
  approvalRevision?: number;
  adoptedPath?: string;
  adoptions: CreativeAdoptionView[];
  steps: {
    id: string;
    index: number;
    action: "localWrite" | "generateImage" | "generateVideo";
    title: string;
    description: string;
    state: "pending" | "running" | "succeeded" | "failed" | "unknown" | "interrupted";
    taskId?: string;
    runId?: string;
    artifacts: CreativeArtifactView[];
    error?: string;
    input: Record<string, unknown>;
  }[];
};
