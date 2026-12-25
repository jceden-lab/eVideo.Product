export type EditOutputPlan = {
  status: string;
  outputAssetId?: string;
  renderJob?: {
    status: string;
    output?: { path?: string; sha256?: string } | null;
  } | null;
};

export type EditOutputAsset = {
  id: string;
  kind: string;
  path: string;
  origin: string;
  mimeType?: string;
  sha256?: string;
};

export type EditOutputResolution =
  | { state: "none" }
  | { state: "error"; code: string; message: string; path?: string }
  | {
    state: "available";
    source: "asset" | "renderJob";
    path: string;
    expectedSha256?: string;
    mimeType?: string;
  };

type ReadyEditOutput = Omit<Extract<EditOutputResolution, { state: "available" }>, "state"> & {
  state: "ready";
  bytes: ArrayBuffer;
};

export type VerifiedEditOutput = Exclude<EditOutputResolution, { state: "available" }> | ReadyEditOutput;

const invalidPathCharacters = /[<>:"|?*\u0000-\u001f]/;
const reservedPathName = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const sha256Pattern = /^[a-f0-9]{64}$/;

export function isSafeProjectRelativePath(value: string) {
  if (!value || value.length > 2048 || value.startsWith("/") || value.endsWith("/") || value.includes("\\")) return false;
  const lower = value.toLowerCase();
  if (lower === "project.json" || lower === ".evideo-render" || lower.startsWith(".evideo-render/")) return false;
  return value.split("/").every(part => !!part && part !== "." && part !== ".."
    && !invalidPathCharacters.test(part) && !/[. ]$/.test(part) && !reservedPathName.test(part));
}

export function isEditOutputSucceeded(plan: EditOutputPlan | null | undefined): plan is EditOutputPlan {
  return !!plan && (plan.status === "succeeded" || plan.renderJob?.status === "succeeded");
}

function invalidOutput(code: string, message: string, path?: string): Extract<EditOutputResolution, { state: "error" }> {
  return { state: "error", code, message, ...(path ? { path } : {}) };
}

export function resolveEditPlanOutput(
  plan: EditOutputPlan | null | undefined,
  assets: Readonly<Record<string, EditOutputAsset>>,
): EditOutputResolution {
  if (!isEditOutputSucceeded(plan)) return { state: "none" };
  if (plan.outputAssetId) {
    const asset = assets[plan.outputAssetId];
    if (!asset) {
      return invalidOutput("EDIT_OUTPUT_ASSET_MISSING", "找不到剪辑计划登记的成片素材，无法恢复成片；不会自动重新渲染。");
    }
    if (asset.kind !== "video" || asset.origin !== "derived") {
      return invalidOutput("EDIT_OUTPUT_ASSET_INVALID", "成片素材记录无效：成片必须是项目内已登记的派生视频素材。");
    }
    if (!isSafeProjectRelativePath(asset.path)) {
      return invalidOutput("EDIT_OUTPUT_PATH_INVALID", "成片素材路径无效，已阻止播放、保存和定位。");
    }
    if (asset.sha256 !== undefined && !sha256Pattern.test(asset.sha256)) {
      return invalidOutput("EDIT_OUTPUT_HASH_INVALID", "成片素材的 SHA-256 记录无效，已阻止播放、保存和定位。", asset.path);
    }
    return {
      state: "available",
      source: "asset",
      path: asset.path,
      ...(asset.sha256 ? { expectedSha256: asset.sha256 } : {}),
      ...(asset.mimeType ? { mimeType: asset.mimeType } : {}),
    };
  }
  if (plan.renderJob?.status === "succeeded") {
    const path = plan.renderJob.output?.path;
    if (!path) return invalidOutput("EDIT_OUTPUT_PATH_MISSING", "渲染任务没有记录成片路径，无法恢复成片。");
    if (!isSafeProjectRelativePath(path)) {
      return invalidOutput("EDIT_OUTPUT_PATH_INVALID", "成片路径无效，已阻止播放、保存和定位。");
    }
    const sha256 = plan.renderJob.output?.sha256;
    if (sha256 !== undefined && !sha256Pattern.test(sha256)) {
      return invalidOutput("EDIT_OUTPUT_HASH_INVALID", "成片任务的 SHA-256 记录无效，已阻止播放、保存和定位。", path);
    }
    return {
      state: "available",
      source: "renderJob",
      path,
      ...(sha256 ? { expectedSha256: sha256 } : {}),
      mimeType: "video/mp4",
    };
  }
  return invalidOutput("EDIT_OUTPUT_ASSET_MISSING", "已完成的剪辑计划缺少成片素材记录，无法恢复成片。");
}

export async function sha256Hex(bytes: ArrayBuffer) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function loadVerifiedEditOutput(
  plan: EditOutputPlan | null | undefined,
  assets: Readonly<Record<string, EditOutputAsset>>,
  read: (path: string) => Promise<ArrayBuffer>,
  hash: (bytes: ArrayBuffer) => Promise<string> = sha256Hex,
): Promise<VerifiedEditOutput> {
  const resolution = resolveEditPlanOutput(plan, assets);
  if (resolution.state !== "available") return resolution;
  const bytes = await read(resolution.path);
  if (resolution.expectedSha256) {
    const actual = (await hash(bytes)).toLowerCase();
    if (actual !== resolution.expectedSha256) {
      return invalidOutput(
        "EDIT_OUTPUT_HASH_MISMATCH",
        "成片文件完整性校验失败（SHA-256 不一致），已阻止播放、保存和定位。",
        resolution.path,
      );
    }
  }
  return { ...resolution, state: "ready", bytes };
}

export function editOutputReadError(cause: unknown, path: string) {
  const failure = cause && typeof cause === "object" ? cause as {
    message?: unknown;
    response?: { status?: unknown };
  } : undefined;
  const status = typeof failure?.response?.status === "number" ? failure.response.status : undefined;
  if (status === 404) return `成片文件不存在：${path}。不会自动重新渲染。`;
  if (status === 400 || status === 403) return `成片文件路径无效或无权访问：${path}。`;
  const detail = typeof failure?.message === "string" && failure.message.trim() ? failure.message : "读取失败";
  return `读取成片文件失败：${detail}`;
}
