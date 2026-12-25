import { translate } from "@toonflow/i18n";
import type { EditPlanView } from "./editModel";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D6 / WP3）：项目内容视图里的成片与作品状态。
 *
 * 只读取既有剪辑计划（GET /api/editing/plans/list 与 plans/get）整理成用户可见的阶段，
 * 不新增项目状态模型、不写工程、不自动重试渲染；服务端 reconcileRenderJobs 仍是唯一恢复来源。
 */

export type EditOutputStage = "none" | "draft" | "pendingApproval" | "approved" | "rendering" | "succeeded" | "failed" | "interrupted" | "cancelled";

export type EditOutputSummary = {
  planId: string;
  title: string;
  stage: EditOutputStage;
  stageLabel: string;
  detail: string;
  /** 成片是否存在（计划已成功并登记了成片素材）。 */
  hasOutput: boolean;
  outputAssetId?: string;
  percent: number;
  updatedAt: number;
};

const stageLabels: Record<EditOutputStage, string> = {
  none: "还没有剪辑计划",
  draft: "剪辑计划草稿",
  pendingApproval: "剪辑计划等待确认",
  approved: "剪辑计划已批准",
  rendering: "正在生成成片",
  succeeded: "成片已生成",
  failed: "成片生成失败",
  interrupted: "成片生成中断",
  cancelled: "剪辑计划已取消",
};

/** 渲染失败/中断原因的人话版本；未知详情保留服务端原文。 */
export function editOutputFailureText(error: { code?: string; message?: string } | undefined) {
  if (!error) return "";
  if (error.code === "EDIT_RENDER_INTERRUPTED") return translate("上次渲染在应用退出或重启时中断，需要你确认后重新开始生成。");
  return (error.message ?? "").trim();
}

export function editOutputStage(plan: Pick<EditPlanView, "status" | "renderJob">): EditOutputStage {
  const job = plan.renderJob?.status;
  if (job === "queued" || job === "running" || job === "finalizing") return "rendering";
  if (job === "interrupted") return "interrupted";
  if (plan.status === "succeeded") return "succeeded";
  if (plan.status === "failed") return "failed";
  if (plan.status === "cancelled") return "cancelled";
  if (plan.status === "rendering") return "rendering";
  if (plan.status === "approved") return "approved";
  if (plan.status === "pendingApproval") return "pendingApproval";
  return "draft";
}

export function summarizeEditOutput(plan: EditPlanView): EditOutputSummary {
  const stage = editOutputStage(plan);
  const percent = Math.max(0, Math.min(100, Math.round(plan.renderJob?.progress?.percent ?? 0)));
  let detail = "";
  if (stage === "rendering") detail = translate("正在生成成片（{0}%）", [percent]);
  else if (stage === "failed" || stage === "interrupted") detail = editOutputFailureText(plan.lastError ?? plan.renderJob?.error);
  else if (stage === "succeeded") detail = plan.outputAssetId ? translate("成片已保存为项目素材，可以预览、另存或随项目一起导出。") : translate("剪辑计划已完成，但工程里还没有登记成片素材。");
  else if (stage === "approved") detail = translate("已批准，等待你点「开始生成成片」。");
  else if (stage === "pendingApproval") detail = translate("确认并批准后才会开始生成成片。");
  else if (stage === "cancelled") detail = translate("已取消的剪辑计划不会生成成片。");
  else detail = translate("可以继续在 AI 创作里补充剪辑要求。");
  return {
    planId: plan.id,
    title: plan.title,
    stage,
    stageLabel: translate(stageLabels[stage]),
    detail,
    hasOutput: stage === "succeeded" && !!plan.outputAssetId,
    ...(plan.outputAssetId ? { outputAssetId: plan.outputAssetId } : {}),
    percent,
    updatedAt: plan.updatedAt,
  };
}

/** 最近更新的剪辑计划排在最前；没有计划时返回空数组。 */
export function summarizeEditOutputs(plans: readonly EditPlanView[]): EditOutputSummary[] {
  return [...plans].map(summarizeEditOutput).sort((left, right) => right.updatedAt - left.updatedAt);
}

/** 是否还需要继续轮询渲染状态（有任务在排队/渲染/收尾时）。 */
export function needsRenderWatch(plans: readonly EditPlanView[]) {
  return plans.some(plan => ["queued", "running", "finalizing"].includes(plan.renderJob?.status ?? "") || plan.status === "rendering");
}

/** 项目内容视图只需要展示“有没有成片”和“当前处于哪个阶段”。 */
export function currentOutputSummary(plans: readonly EditPlanView[]) {
  const summaries = summarizeEditOutputs(plans);
  return {
    latest: summaries[0] ?? null,
    output: summaries.find(item => item.hasOutput) ?? null,
  };
}
