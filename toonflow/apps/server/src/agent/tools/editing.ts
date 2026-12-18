import { z } from "zod";
import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { ToolContext } from "@toonflow/tools-scaffold/runtime";
import * as editing from "@/utils/editing";
import { findEditPlan, loadProject } from "@/utils/editing/service";

const clipInput = editing.editClipInputSchema;
const outputInput = editing.editOutputInputSchema;

const probeSchema = z.strictObject({
  assetId: z.uuid().describe("当前工程中已登记的视频素材 ID"),
});

const submitSchema = z.strictObject({
  planId: z.uuid().optional().describe("更新已有草稿时提供；新建时省略"),
  expectedRevision: z.number().int().positive().optional().describe("更新已有草稿时必须是当前 revision"),
  title: z.string().trim().min(1).max(200),
  request: z.string().max(8000).optional().describe("用户的剪辑需求原文，仅用于展示与审计"),
  output: outputInput,
  clips: z.array(clipInput).min(1).max(64),
});

const startSchema = z.strictObject({
  planId: z.uuid().describe("已经由用户明确批准、具有审批摘要的剪辑计划 ID"),
});

const statusSchema = z.strictObject({
  planId: z.uuid().optional(),
  jobId: z.uuid().optional(),
});

function toolResult(details: Record<string, unknown>, text: string) {
  return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
}

export function createEditingTools(context: ToolContext): ToolDefinition[] {
  const probeMedia: ToolDefinition = {
    name: "probeEditMedia",
    label: "探测剪辑素材",
    description: "读取当前工程中某个已登记视频素材的时长、画幅、音轨和哈希快照。只读，不写文件、不调用模型。",
    promptSnippet: "生成剪辑计划前，用 probeEditMedia 查看候选视频素材的真实时长与画幅，避免裁剪区间越界。",
    promptGuidelines: [
      "只能探测当前 project.json 中已登记的视频素材 ID；不能提交任意文件路径。",
      "剪辑时间统一使用整数毫秒，区间为 [sourceStartMs, sourceEndMs)，结束时间不能超过素材时长。",
    ],
    parameters: z.toJSONSchema(probeSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = probeSchema.parse(params);
      const project = await loadProject(context.cwd);
      const asset = project.assets.find(item => item.id === args.assetId);
      if (!asset) throw new Error("当前工程中不存在该素材");
      if (asset.kind !== "video") throw new Error("只能探测视频素材");
      const snapshot = await editing.probeProjectVideo(context.cwd, asset.id, asset.path, signal);
      return toolResult(snapshot, "已读取素材信息");
    },
  };

  const submitPlan: ToolDefinition = {
    name: "submitEditPlan",
    label: "提交剪辑计划",
    description: "把用户的剪辑需求整理为结构化 EditPlan（片段裁剪顺序 + 固定输出规格）。只保存草稿或更新未批准草稿，不审批、不渲染、不接受 FFmpeg 参数或路径。",
    promptSnippet: "用户要求合并、排序或裁剪本地视频时，先用 probeEditMedia 查询素材，再用 submitEditPlan 提交结构化剪辑计划并等待用户确认。",
    promptGuidelines: [
      "只填写 clipId（可省略）、assetId、order、sourceStartMs、sourceEndMs、enabled；不得提交 FFmpeg 命令、滤镜、输出路径或任意文件路径。",
      "输出规格只能从固定白名单选择：画幅 1920×1080、1280×720、1080×1920、720×1280、1080×1080，帧率 24/25/30/60，MP4 H.264/AAC，contain 适配。",
      "submitEditPlan 不批准计划。审批和开始渲染只能由用户在界面中确认；批准后的计划定义不可修改，需要修改时新建草稿。",
    ],
    parameters: z.toJSONSchema(submitSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = submitSchema.parse(params);
      if (args.planId) {
        if (args.expectedRevision === undefined) throw new Error("更新已有剪辑计划必须提供 expectedRevision");
        const result = await editing.updateEditPlan(context.cwd, {
          planId: args.planId,
          expectedRevision: args.expectedRevision,
          title: args.title,
          ...(args.request === undefined ? {} : { request: args.request }),
          output: args.output,
          clips: args.clips,
        });
        return toolResult({ plan: result.plan }, "已更新剪辑计划草稿，等待用户确认");
      }
      const result = await editing.createEditPlan(context.cwd, {
        title: args.title,
        ...(args.request === undefined ? {} : { request: args.request }),
        output: args.output,
        clips: args.clips,
      });
      return toolResult({ plan: result.plan }, "已提交剪辑计划草稿，等待用户确认");
    },
  };

  const startRender: ToolDefinition = {
    name: "startEditRender",
    label: "开始剪辑渲染",
    description: "启动一个已经由用户批准、且审批摘要有效的剪辑计划的本地固定 FFmpeg 渲染任务。只接受 planId，不接受任何命令或参数。",
    promptSnippet: "只有用户已经在计划卡片中确认批准后，才可以用 startEditRender 启动本地渲染。",
    promptGuidelines: [
      "startEditRender 仅对已批准计划生效；草稿、已修改、已取消或已成功的计划都会被后端拒绝。",
      "中断或失败的任务不会自动重试，必须由用户在界面中显式点击重试；Agent 不得反复调用 startEditRender 或 retry。",
      "渲染结果由后端用 FFprobe 验收并登记为项目素材，Agent 只读取返回的任务状态和输出素材引用，不直接操作文件。",
    ],
    parameters: z.toJSONSchema(startSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = startSchema.parse(params);
      const result = await editing.startEditRender(context.cwd, { planId: args.planId });
      return toolResult({ plan: result.plan, job: result.job }, "已提交本地渲染任务");
    },
  };

  const getStatus: ToolDefinition = {
    name: "getEditRenderStatus",
    label: "查询剪辑渲染状态",
    description: "查询剪辑计划或渲染任务的当前状态、失败原因和输出素材引用。只读。",
    promptSnippet: "需要向用户反馈渲染进度、失败原因或结果素材时，用 getEditRenderStatus 读取。",
    parameters: z.toJSONSchema(statusSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = statusSchema.parse(params);
      if (args.jobId) {
        const job = await editing.getRenderJobState(context.cwd, args.jobId);
        return toolResult({ job }, "已读取渲染任务状态");
      }
      if (!args.planId) throw new Error("请提供 planId 或 jobId");
      const project = await loadProject(context.cwd);
      const plan = findEditPlan(project, args.planId);
      const result = await editing.getEditPlanWithRenderState(context.cwd, plan.id);
      return toolResult(result, "已读取剪辑计划与渲染状态");
    },
  };

  return [probeMedia, submitPlan, startRender, getStatus];
}
