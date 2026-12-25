import { projectError, type EditInputSnapshot, type EditPlanRecord, type EditOutputRecord } from "@/utils/project/schema";

/**
 * 固定编译器：只接受结构化 EditPlan + 审批时输入快照 + 系统生成的暂存路径。
 * 不接收任何 Agent/用户提供的 FFmpeg 字符串、滤镜、路径或编码参数。
 */

export type CompiledFfmpegCall = { method: string; args: unknown[] };
export type CompiledFfmpeg = {
  options: { timeout: number };
  calls: CompiledFfmpegCall[];
  operation: CompiledFfmpegCall;
  plannedDurationMs: number;
  timeoutSeconds: number;
};

export const renderStagingRoot = ".evideo-render";
const stagingPathPattern = /^\.evideo-render\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/output\.partial\.mp4$/;

export function renderStagingPath(jobId: string) {
  return `${renderStagingRoot}/${jobId}/output.partial.mp4`;
}

export function renderFinalPath(planId: string, jobId: string) {
  return `assets/editing/${planId}/${jobId}.mp4`;
}

function seconds(ms: number) {
  return (ms / 1000).toFixed(3);
}

function videoFilter(index: number, clipDurationMs: number, output: EditOutputRecord) {
  const duration = seconds(clipDurationMs);
  const video = `[${index}:v]setpts=PTS-STARTPTS,fps=${output.fps},`
    + `scale=${output.width}:${output.height}:force_original_aspect_ratio=decrease,`
    + `pad=${output.width}:${output.height}:(ow-iw)/2:(oh-ih)/2:color=black,`
    + `setsar=1,format=yuv420p[v${index}]`;
  return { video, duration };
}

function audioFilter(index: number, clipDurationMs: number, hasAudio: boolean) {
  const duration = seconds(clipDurationMs);
  if (!hasAudio) {
    return `anullsrc=r=48000:cl=stereo,atrim=duration=${duration},asetpts=PTS-STARTPTS[a${index}]`;
  }
  return `[${index}:a]asetpts=PTS-STARTPTS,aresample=48000,`
    + `aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=${duration}[a${index}]`;
}

export function compileEditPlan(input: {
  plan: EditPlanRecord;
  inputs: EditInputSnapshot[];
  outputPath: string;
}): CompiledFfmpeg {
  const { plan, inputs, outputPath } = input;
  if (!stagingPathPattern.test(outputPath)) {
    throw projectError("渲染输出路径必须由系统生成在受控暂存目录内", 400, "EDIT_COMPILE_OUTPUT_INVALID");
  }
  const clips = [...plan.clips].filter(clip => clip.enabled).sort((left, right) => left.order - right.order);
  if (!clips.length) throw projectError("没有可渲染的启用片段", 422, "EDIT_COMPILE_EMPTY");
  const inputByAsset = new Map(inputs.map(item => [item.assetId, item]));
  let plannedDurationMs = 0;
  for (const clip of clips) {
    const snapshot = inputByAsset.get(clip.assetId);
    if (!snapshot) throw projectError("片段素材缺少审批时的输入快照", 422, "EDIT_COMPILE_INPUT_MISSING");
    if (clip.sourceStartMs < 0 || clip.sourceEndMs <= clip.sourceStartMs || clip.sourceEndMs > snapshot.durationMs) {
      throw projectError("片段裁剪区间超出素材时长或无效", 422, "EDIT_COMPILE_RANGE_INVALID");
    }
    plannedDurationMs += clip.sourceEndMs - clip.sourceStartMs;
  }
  const calls: CompiledFfmpegCall[] = [];
  const filters: string[] = [];
  clips.forEach((clip, index) => {
    const snapshot = inputByAsset.get(clip.assetId)!;
    const durationMs = clip.sourceEndMs - clip.sourceStartMs;
    calls.push({ method: "input", args: [snapshot.path] });
    calls.push({
      method: "inputOptions",
      args: [["-ss", seconds(clip.sourceStartMs), "-t", seconds(durationMs), "-protocol_whitelist", "file"]],
    });
    filters.push(videoFilter(index, durationMs, plan.output).video);
    filters.push(audioFilter(index, durationMs, snapshot.hasAudio));
  });
  const concatInputs = clips.map((_, index) => `[v${index}][a${index}]`).join("");
  filters.push(`${concatInputs}concat=n=${clips.length}:v=1:a=1[vout][aout]`);
  calls.push({ method: "complexFilter", args: [filters.join(";")] });
  calls.push({ method: "output", args: [outputPath] });
  calls.push({
    method: "outputOptions",
    args: [[
      "-map", "[vout]",
      "-map", "[aout]",
      "-c:v", "libx264",
      "-preset", "medium",
      "-crf", "20",
      "-pix_fmt", "yuv420p",
      "-r", String(plan.output.fps),
      "-c:a", "aac",
      "-b:a", "192k",
      "-ar", "48000",
      "-ac", "2",
      "-sn",
      "-dn",
      "-map_metadata", "-1",
      "-movflags", "+faststart",
      "-f", "mp4",
    ]],
  });
  const timeoutSeconds = Math.max(120, Math.ceil(plannedDurationMs / 1000) * 10 + 60);
  return {
    options: { timeout: timeoutSeconds },
    calls,
    operation: { method: "run", args: [] },
    plannedDurationMs,
    timeoutSeconds,
  };
}
