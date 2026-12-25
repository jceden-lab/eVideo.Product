import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { ToolContext } from "@toonflow/tools-scaffold/runtime";
import { z } from "zod";
import { dirname } from "node:path";
import * as creative from "@/utils/creativeRuns";
import * as promptSkills from "@/utils/creativePromptSkills";
import * as mediaTasks from "@/utils/media/tasks";
import { currentIdentity } from "@/utils/multiTenant/context";
import { modelExecutionBlockedCode } from "../../../../../packages/modelCatalog/controlledExecution";

const stepSchema = z.strictObject({
  planId: z.uuid(),
  stepId: z.uuid(),
});

function result(plan: creative.AnyCreativePlan, extra?: Record<string, unknown>) {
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
      ...("key" in step ? { key: step.key, dependsOn: step.dependsOn } : {}),
      ...("promptSkill" in step && step.promptSkill ? { promptSkill: step.promptSkill } : {}),
      artifacts: step.artifacts.map(item => ({ path: item.path, mediaType: item.mediaType, sha256: item.sha256 })),
    })),
    ...extra,
  };
  return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
}

function supersededDetails(plan: creative.AnyCreativePlan) {
  const superseded = plan.supersedes ?? [];
  if (!superseded.length) return undefined;
  return {
    supersededPlanIds: superseded,
    supersedeNotice: `提交新计划时已取消同一对话中 ${superseded.length} 个较早的待确认计划（状态变为 cancelled，不会再执行）。回复用户时必须如实说明：旧计划已被新计划替代，用户需要重新确认新计划；不得声称旧计划仍然有效或仍在等待确认。`,
  };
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
  const listMediaModels: ToolDefinition = {
    name: "listMediaModels",
    label: "查询可用媒体模型",
    description: "查询当前可用的图片、视频、音频生成模型。只读，不调用模型、不产生费用。返回项的 providerId 与 modelId 用于 submitCreativePlan / submitCreativePlanV2 的 generateImage、generateVideo 步骤。",
    promptSnippet: "为 generateImage 或 generateVideo 步骤选定模型前，先用 listMediaModels 查询当前可用的媒体模型。",
    promptGuidelines: [
      "图片、视频步骤的 providerId 与 modelId 必须来自 listMediaModels 的返回，不要编造或猜测模型标识；当前没有可用的媒体模型时，直接说明限制，不要提交无法执行的生成步骤。",
    ],
    parameters: z.toJSONSchema(z.strictObject({}), { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, _params, signal) {
      signal?.throwIfAborted();
      if (!context.media) throw new Error("当前对话没有可用的媒体模型目录");
      const models = await context.media.listModels();
      const details = { models };
      return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
    },
  };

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
      "同一对话再次调用 submitCreativePlan 会取消尚未执行的旧计划（旧计划变为已取消，不能再执行），工具结果里的 supersededPlanIds 列出被替代的旧计划。回复用户时如实说明旧计划已被新计划替代、需要重新确认新计划，不要说旧计划仍然保留或仍然有效。",
      "用户确认计划后，每轮只执行一个尚未完成的步骤。若步骤返回 unknown 或中断，立即停止，只说明需要查询原任务，不重新提交。",
    ],
    parameters: z.toJSONSchema(creative.creativePlanInputSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const plan = await creative.createPlan(context.cwd, params, sessionFile, runId);
      return result(plan, supersededDetails(plan));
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
      const existing = await creative.getPlan(context.cwd, args.planId);
      if (existing.version === 2) {
        const { plan: next } = await creative.executePlanStepV2(context.cwd, args.planId, args.stepId, runId, signal);
        return result(next, { stepId: args.stepId });
      }
      const started = await creative.beginStep(context.cwd, args.planId, args.stepId, runId);
      const plan = started.plan;
      const step = started.step as creative.CreativeStep;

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
        const blocked = !!error && typeof error === "object" && "code" in error && error.code === modelExecutionBlockedCode;
        const task = await mediaTasks.status(context.cwd, [taskId], false, actor)
          .then(items => items[0])
          .catch(() => undefined);
        const state = blocked ? "failed" : task ? taskResultState(task.state) : "interrupted";
        let artifacts: creative.CreativeArtifact[] = [];
        if (task?.state === "succeeded" && task.result?.data?.length) {
          artifacts = await creative.artifactsFromMedia(context.cwd, task.result.data);
        }
        const message = blocked && error instanceof Error
          ? error.message
          : task?.result?.message || (error instanceof Error ? error.message : "媒体任务状态无法确认");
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

  const submitPlanV2: ToolDefinition = {
    name: "submitCreativePlanV2",
    label: "提交多镜头创作计划",
    description: "把多镜头短片创作需求整理为可审阅、可确认、可按依赖关系执行的 Creative Plan v2。只读取当前统一创作工程（project.json）的 projectId/projectRevision 并写入计划，不写工程、不生成媒体、不调用供应商。",
    promptSnippet: "用户要求制作包含多个镜头的短片、故事或多镜头视频时，先用 submitCreativePlanV2 提交结构化计划，等待用户确认。",
    promptGuidelines: [
      "先读取当前统一创作工程（project.json）状态，再调用 submitCreativePlanV2。步骤用 key 表达稳定的计划内引用：writeStory → writeCharacter/writeScene → writeShot（用 sceneRef/characterRefs 引用前面步骤的 key）→ 每个镜头的 generateImage → generateVideo（用 firstFrameFromStepKey 引用该镜头的图片步骤）→ adoptMedia（sourceStepKey 引用生成步骤，shotRef 引用镜头步骤的 key，把生成结果登记为工程素材并写入镜头的 outputAssetIds）。",
      "每个步骤都必须用 dependsOn 明确声明所依赖步骤的 key；被引用对象的步骤必须在依赖闭包中。步骤数上限 64，足以表达 4–6 个镜头的完整计划。",
      "更新已有角色/场景/镜头使用 mode=update 并提供工程中已有的 targetId；新建对象省略 targetId 由系统预分配稳定 ID。图片/视频步骤使用现有模型选择流程可用的 providerId、modelId 与完整参数；需要模型提示词规范时按 listModelPromptSkills 的步骤读取并填写 promptSkill 与 originalPrompt。",
      "submitCreativePlanV2 只提交计划。只有用户确认后才调用 executeCreativePlan 或 executeCreativeStep；未批准的计划不能执行任何有副作用或计费的步骤。",
      "同一对话再次调用 submitCreativePlanV2 会取消尚未执行的旧计划（旧计划变为已取消，不能再执行），工具结果里的 supersededPlanIds 列出被替代的旧计划。回复用户时如实说明旧计划已被新计划替代、需要重新确认新计划，不要说旧计划仍然保留或仍然有效。",
      "状态为 unknown/interrupted 的媒体步骤只查询原任务，不得重新提交。",
    ],
    parameters: z.toJSONSchema(creative.creativePlanV2InputSchema, { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const plan = await creative.createPlanV2(context.cwd, params, sessionFile, runId);
      return result(plan, supersededDetails(plan));
    },
  };

  const executePlan: ToolDefinition = {
    name: "executeCreativePlan",
    label: "执行已确认的多镜头计划",
    description: "按已批准 Creative Plan v2 的步骤依赖执行当前可运行的步骤（工程写入、现有 mediaTasks 媒体生成与素材采用）。已成功的步骤不会重复执行；unknown/interrupted 的媒体任务只查询原任务，不会自动重提。",
    promptSnippet: "用户确认多镜头计划后，用 executeCreativePlan 按依赖执行尚未完成的步骤。",
    promptGuidelines: [
      "仅当计划状态为 approved 或 running 时调用 executeCreativePlan；该工具按 dependsOn 推进所有当前可执行的步骤，并保留失败、未知或中断状态及失败原因。",
      "部分失败后再次调用只会继续仍为 pending 且依赖已成功的步骤；已完成步骤与已提交的媒体任务不会重复执行。",
    ],
    parameters: z.toJSONSchema(z.strictObject({ planId: z.uuid() }), { io: "input", target: "draft-07" }),
    executionMode: "sequential",
    async execute(_toolCallId, params, signal) {
      signal?.throwIfAborted();
      const args = z.strictObject({ planId: z.uuid() }).parse(params);
      if (!runId) throw new Error("当前执行缺少 Agent Run 标识");
      const plan = await creative.runPlanV2(context.cwd, args.planId, runId, { signal });
      return result(plan);
    },
  };

  return [listMediaModels, listPromptSkills, submitPlan, submitPlanV2, executeStep, executePlan];
}
