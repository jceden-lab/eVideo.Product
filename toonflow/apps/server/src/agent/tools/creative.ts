import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { ToolContext } from "@toonflow/tools-scaffold/runtime";
import { z } from "zod";
import { dirname } from "node:path";
import * as creative from "@/utils/creativeRuns";
import * as promptSkills from "@/utils/creativePromptSkills";
import * as mediaTasks from "@/utils/media/tasks";
import { currentIdentity } from "@/utils/multiTenant/context";

const stepSchema = z.strictObject({
  planId: z.uuid(),
  stepId: z.uuid(),
});

function result(plan: creative.CreativePlan, extra?: Record<string, unknown>) {
  const details = {
    planId: plan.id,
    revision: plan.revision,
    status: plan.status,
    steps: plan.steps.map(step => ({
      id: step.id,
      index: step.index,
      title: step.title,
      action: step.action,
      state: step.state,
      taskId: step.taskId,
      ...(step.promptSkill ? { promptSkill: step.promptSkill } : {}),
      artifacts: step.artifacts.map(item => ({ path: item.path, mediaType: item.mediaType, sha256: item.sha256 })),
    })),
    ...extra,
  };
  return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
}

function taskResultState(state: string) {
  if (state === "succeeded") return "succeeded" as const;
  if (state === "unknown") return "unknown" as const;
  if (state === "interrupted") return "interrupted" as const;
  return "failed" as const;
}

async function persistAfterEffect(
  cwd: string,
  planId: string,
  stepId: string,
  value: Parameters<typeof creative.finishStep>[3],
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await creative.finishStep(cwd, planId, stepId, value);
    } catch (error) {
      lastError = error;
    }
  }
  throw Object.assign(new Error("操作已经执行，但执行结果未能写入记录；请勿重复执行"), {
    cause: lastError,
    status: 500,
  });
}

export function createCreativeTools(context: ToolContext, sessionFile?: string, runId?: string): ToolDefinition[] {
  const lookupSchema = z.strictObject({
    modelId: z.string().trim().min(1).max(256).describe("当前计划步骤选用的模型 ID（Model Catalog 中显示的模型标识）"),
    capability: z.enum(["image", "video"]).optional().describe("生成类型；生成图片为 image，生成视频为 video"),
  });
  const listPromptSkills: ToolDefinition = {
    name: "listModelPromptSkills",
    label: "查询模型提示词规范",
    description: "按模型 ID 查询已安装的模型专属提示词 Skill。只读，不修改文件、不调用模型。返回项来自现有 Skill 目录中在 metadata.models 声明了适用模型的 SKILL.md；正文用 skillOperator(action=read) 读取。",
    promptSnippet: "选定图片或视频模型后，查询该模型的专属提示词规范。",
    promptGuidelines: [
      "为 generateImage 或 generateVideo 步骤选定模型后，先调用 listModelPromptSkills 查询该模型的提示词规范；有适用规范时用 skillOperator(action=read) 读取正文，再按其要求优化该步骤的生成提示词。",
      "使用规范时，在步骤中填写 promptSkill（规范名称）与 originalPrompt（优化前的原始提示词或用户原始需求），把优化后的最终提示词写入 request.prompt；没有实际读取和遵循规范时不要填写 promptSkill。规范与通用镜头/画面规则共同使用，保留用户原始意图、主体和约束，不借规范扩大计划范围。",
    ],
    parameters: z.toJSONSchema(lookupSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = lookupSchema.parse(params);
      const skills = await promptSkills.findCreativePromptSkills(context.cwd, args.modelId, args.capability);
      const details = {
        modelId: args.modelId,
        ...(args.capability ? { capability: args.capability } : {}),
        skills: skills.map(skill => ({
          name: skill.name,
          description: skill.description,
          scope: skill.scope,
          ...(skill.vendor ? { vendor: skill.vendor } : {}),
          ...(skill.version ? { version: skill.version } : {}),
          models: skill.models,
          modes: skill.modes,
          sha256: skill.sha256,
        })),
      };
      return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
    },
  };

  const submitPlan: ToolDefinition = {
    name: "submitCreativePlan",
    label: "提交创作计划",
    description: "把单镜头创作请求整理为可查看、可修改、可确认的步骤计划。此工具只保存计划，不写项目文件、不生成媒体，也不调用供应商。",
    promptSnippet: "制作或修改单个短剧/漫剧镜头片段时，先用 submitCreativePlan 提交计划，等待用户确认。",
    promptGuidelines: [
      "用户要求创作、生成或制作一个镜头片段时，先用 submitCreativePlan 给出 1–6 个清晰步骤，不要先调用写入或媒体生成工具。计划中的参数必须足够执行：图片/视频步骤填写现有模型选择流程可用的 providerId、modelId 与完整生成参数；视频引用计划中较早的图片步骤时使用 firstFrameFromStep。",
      "图片/视频步骤使用模型专属提示词规范时，先按 listModelPromptSkills 的步骤读取规范，再用其优化提示词；填写 promptSkill（规范名称）与 originalPrompt（优化前提示词），把最终提示词写入 request.prompt。规范只优化提示词，不改变用户要求或已选模型参数。",
      "submitCreativePlan 仅提交计划。只有工具返回的当前计划已经由用户批准后，才可按顺序调用 executeCreativeStep；若计划被修改或拒绝，重新提交新计划，不执行旧步骤。",
      "用户确认计划后，每轮只执行一个尚未完成的步骤。若步骤返回 unknown 或中断，立即停止，只说明需要查询原任务，不重新提交。",
    ],
    parameters: z.toJSONSchema(creative.creativePlanInputSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const plan = await creative.createPlan(context.cwd, params, sessionFile, runId);
      return result(plan);
    },
  };

  const executeStep: ToolDefinition = {
    name: "executeCreativeStep",
    label: "执行创作步骤",
    description: "执行一个已经由用户批准的创作计划步骤。只接受计划 ID 和步骤 ID；实际路径、内容和模型参数取自批准时的记录，调用方不能替换。",
    promptSnippet: "使用 executeCreativeStep 按顺序执行已经批准的计划步骤。",
    promptGuidelines: [
      "调用 executeCreativeStep 前先读取计划状态；只有 approved 或 running 的计划可执行。已成功、失败、未知或中断的步骤都不能再次执行。",
      "写入步骤不会覆盖已有文件。图片和视频步骤使用现有媒体任务，调用可能在等待期间持续较久；状态未知时停止并保留任务引用。",
    ],
    parameters: z.toJSONSchema(stepSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = stepSchema.parse(params);
      if (!runId) throw new Error("当前执行缺少 Agent Run 标识");
      const { plan, step } = await creative.beginStep(context.cwd, args.planId, args.stepId, runId);

      if (step.action === "localWrite") {
        try {
          signal?.throwIfAborted();
          const parent = dirname(step.path);
          if (parent !== ".") await context.files.mkdir(parent, true);
          signal?.throwIfAborted();
          await context.files.writeFile(step.path, step.content, true);
          const artifact = await creative.artifactForPath(context.cwd, step.path, "file");
          return result(await persistAfterEffect(context.cwd, plan.id, step.id, {
            state: "succeeded",
            artifacts: [artifact],
          }), { stepId: step.id, artifact });
        } catch (error) {
          if ((error as { cause?: unknown })?.cause !== undefined) throw error;
          const message = error instanceof Error ? error.message : "写入文件失败";
          await creative.finishStep(context.cwd, plan.id, step.id, { state: "failed", error: message });
          throw error;
        }
      }

      const taskId = crypto.randomUUID();
      await creative.attachTask(context.cwd, plan.id, step.id, taskId);
      const actor = currentIdentity();
      try {
        signal?.throwIfAborted();
        if (step.action === "generateImage") {
          await mediaTasks.start(context.cwd, taskId, "image", step.request, {}, actor);
        } else {
          const { firstFrameFromStep, lastFrameFromStep, ...videoRequest } = step.request;
          const imageFor = (stepNumber: number | undefined) => stepNumber
            ? plan.steps.find(item => item.index === stepNumber)?.artifacts.find(item => item.mediaType === "image")
            : undefined;
          const firstFrame = imageFor(firstFrameFromStep);
          const lastFrame = imageFor(lastFrameFromStep);
          if ((firstFrameFromStep && !firstFrame) || (lastFrameFromStep && !lastFrame)) {
            throw new Error("视频引用的图片步骤尚未生成可用图片");
          }
          await mediaTasks.start(context.cwd, taskId, "video", {
            ...videoRequest,
            ...(firstFrame ? { firstFrame: { path: firstFrame.path, mimeType: firstFrame.mimeType! } } : {}),
            ...(lastFrame ? { lastFrame: { path: lastFrame.path, mimeType: lastFrame.mimeType! } } : {}),
          }, {}, actor);
        }
        const media = await mediaTasks.wait(context.cwd, taskId, actor, signal);
        const artifacts = await creative.artifactsFromMedia(context.cwd, media);
        return result(await persistAfterEffect(context.cwd, plan.id, step.id, {
          state: "succeeded",
          artifacts,
        }), { stepId: step.id, taskId, artifacts });
      } catch (error) {
        if ((error as { cause?: unknown })?.cause !== undefined) throw error;
        const task = await mediaTasks.status(context.cwd, [taskId], false, actor)
          .then(items => items[0])
          .catch(() => undefined);
        const state = task ? taskResultState(task.state) : "interrupted";
        let artifacts: creative.CreativeArtifact[] = [];
        if (task?.state === "succeeded" && task.result?.data?.length) {
          artifacts = await creative.artifactsFromMedia(context.cwd, task.result.data);
        }
        const message = task?.result?.message || (error instanceof Error ? error.message : "媒体任务状态无法确认");
        const next = await persistAfterEffect(context.cwd, plan.id, step.id, {
          state,
          ...(artifacts.length ? { artifacts } : {}),
          error: state === "succeeded" ? undefined : message,
        });
        if (state === "succeeded") return result(next, { stepId: step.id, taskId, artifacts });
        throw error;
      }
    },
  };

  return [listPromptSkills, submitPlan, executeStep];
}
