<template>
  <section class="creativePlan" aria-label="创作计划">
    <div v-if="!plan && loading" class="planLoading" role="status">正在整理创作计划…</div>
    <div v-else-if="!plan && error" class="planError" role="alert">{{ error }}</div>
    <template v-else-if="plan">
      <header class="planHeader">
        <div class="planTitle">
          <span class="planEyebrow">创作计划 · 第 {{ plan.revision }} 版</span>
          <h3 v-if="!editing">{{ plan.title }}</h3>
          <el-input v-else v-model="draft.title" aria-label="计划标题" maxlength="120" />
        </div>
        <el-tag :type="statusType(plan.status)" size="small">{{ statusLabel(plan.status) }}</el-tag>
      </header>
      <p v-if="plan.sourceRunId || plan.approvalRevision || plan.executionRunIds.length" class="planTrace">
        <span v-if="plan.sourceRunId">来源 Run {{ shortId(plan.sourceRunId) }}</span>
        <span v-if="plan.approvalRevision">批准第 {{ plan.approvalRevision }} 版</span>
        <span v-if="plan.executionRunIds.length">执行 Run {{ plan.executionRunIds.map(shortId).join("、") }}</span>
      </p>
      <p v-if="!editing" class="planGoal">{{ plan.goal }}</p>
      <el-input v-else v-model="draft.goal" type="textarea" :rows="2" resize="none" aria-label="计划目标" />
      <ol class="planSteps">
        <li v-for="step in plan.steps" :key="step.id" class="planStep" :class="`step_${step.state}`">
          <div class="stepMarker" aria-hidden="true">{{ step.index }}</div>
          <div class="stepBody">
            <div v-if="!editing" class="stepHeading">
              <strong>{{ step.title }}</strong>
              <el-tag size="small" effect="plain">{{ actionLabel(step.action) }}</el-tag>
            </div>
            <template v-else>
              <el-input v-model="draft.steps[step.index - 1]!.title" :aria-label="`步骤 ${step.index} 标题`" maxlength="120" />
              <el-input v-model="draft.steps[step.index - 1]!.description" type="textarea" :rows="2" resize="none" :aria-label="`步骤 ${step.index} 说明`" />
            </template>
            <p v-if="!editing">{{ step.description }}</p>
            <div v-if="!editing" class="stepMeta">
              <span>{{ stateLabel(step.state) }}</span>
              <span v-if="step.action === 'generateImage' || step.action === 'generateVideo'">
                {{ step.input.providerId }} / {{ step.input.modelId }}
              </span>
              <span v-if="step.taskId">媒体任务 {{ shortId(step.taskId) }}</span>
              <span v-if="step.runId">执行 Run {{ shortId(step.runId) }}</span>
            </div>
            <details v-if="!editing && step.action === 'localWrite'" class="stepInput">
              <summary>写入文件 · {{ step.input.path }} · {{ step.input.contentLength }} 字符</summary>
              <pre v-if="step.input.contentPreview">{{ step.input.contentPreview }}</pre>
            </details>
            <details v-else-if="!editing && (step.action === 'generateImage' || step.action === 'generateVideo')" class="stepInput">
              <summary>
                模型与提示词 · {{ step.input.promptLength }} 字符
                <template v-if="promptSkill(step)"> · 规范 {{ promptSkillLabel(step) }}</template>
              </summary>
              <p v-if="step.input.firstFrameFromStep">首帧来自第 {{ step.input.firstFrameFromStep }} 步</p>
              <p v-if="step.input.originalPromptPreview">原始提示词：{{ step.input.originalPromptPreview }}</p>
              <p v-if="promptSkill(step)">最终提示词（按规范优化后）：</p>
              <pre v-if="step.input.promptPreview">{{ step.input.promptPreview }}</pre>
            </details>
            <p v-if="step.error" class="stepError" role="alert">{{ step.error }}</p>
            <div v-if="!editing && step.artifacts.length" class="planArtifacts">
              <figure v-for="artifact in step.artifacts" :key="artifact.path" class="planArtifact">
                <img v-if="artifact.mediaType === 'image' && previews[artifact.path]" :src="previews[artifact.path]" :alt="artifact.path" />
                <video v-else-if="artifact.mediaType === 'video' && previews[artifact.path]" :src="previews[artifact.path]" controls preload="metadata"></video>
                <figcaption>
                  <span>{{ artifact.path }}</span>
                  <el-button
                    v-if="artifact.mediaType === 'image' || artifact.mediaType === 'video'"
                    size="small"
                    :type="isAdopted(artifact.path) ? 'success' : 'default'"
                    :disabled="isAdopted(artifact.path)"
                    :title="adoptionTitle(artifact.path)"
                    @click="adopt(artifact.path)">
                    {{ isAdopted(artifact.path) ? "已采用" : "采用到项目" }}
                  </el-button>
                </figcaption>
              </figure>
            </div>
          </div>
        </li>
      </ol>
      <p v-if="error" class="planError" role="alert">{{ error }}</p>
      <footer v-if="plan.status === 'proposed'" class="planActions">
        <template v-if="editing">
          <el-button :disabled="busy" @click="cancelEdit">取消</el-button>
          <el-button type="primary" :loading="busy" @click="saveEdits">保存修改</el-button>
        </template>
        <template v-else>
          <el-button :icon="IconPencil" :disabled="busy" @click="startEdit">修改计划</el-button>
          <span v-if="remoteRunning" class="confirmHint" role="status">当前回复结束后可确认计划</span>
          <el-button :disabled="busy || remoteRunning" :loading="decision === 'reject'" @click="confirm('reject')">拒绝</el-button>
          <el-button type="primary" :loading="decision === 'approve'" :disabled="busy || remoteRunning" @click="confirm('approve')">确认并执行</el-button>
        </template>
      </footer>
      <footer v-else-if="plan.status === 'approved' || plan.status === 'running'" class="planActions planStatus">
        <span role="status">{{ plan.status === "running" ? "正在按已批准的步骤执行" : "计划已批准，等待 Agent 开始执行" }}</span>
        <div>
          <el-button v-if="!remoteRunning && plan.steps.some(step => step.state === 'pending')" text size="small" @click="emit('approved', plan.id)">继续执行</el-button>
          <el-button text size="small" :loading="loading" @click="load">刷新</el-button>
        </div>
      </footer>
      <footer v-else-if="plan.status === 'failed' && plan.steps.some(step => step.state === 'unknown')" class="planActions planStatus">
        <span>外部任务状态未知，只查询原任务</span>
        <el-button text size="small" :loading="loading" @click="load">查询任务状态</el-button>
      </footer>
    </template>
  </section>
</template>

<script setup lang="ts">
import axios from "axios";
import { ElMessage } from "element-plus";
import { IconPencil } from "@tabler/icons-vue";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import type { AgentToolCall } from "@toonflow/server/agent/types";
import type { CreativePlanView } from "@toonflow/server/creative";
import useWorkspaceFiles from "@/lib/workspaceFiles";

type Plan = CreativePlanView;
type Step = CreativePlanView["steps"][number];

const props = defineProps<{ tool: AgentToolCall; directory?: string; remoteRunning?: boolean }>();
const emit = defineEmits<{ approved: [planId: string] }>();
const plan = ref<Plan>();
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const editing = ref(false);
const decision = ref<"approve" | "reject">();
const draft = reactive({ title: "", goal: "", steps: [] as { id: string; title: string; description: string }[] });
const previews = reactive<Record<string, string>>({});
let previewReleases: (() => void)[] = [];
let pollTimer: ReturnType<typeof setTimeout> | undefined;

const planId = computed(() => {
  let details: Record<string, unknown> | undefined;
  if (props.tool.result) {
    try { details = JSON.parse(props.tool.result) as Record<string, unknown>; } catch { /* 工具流式文本可能尚未完成 */ }
  }
  const value = details?.planId ?? (details?.plan as Record<string, unknown> | undefined)?.id;
  return typeof value === "string" ? value : undefined;
});

watch(() => props.tool.result, () => { if (planId.value) void load(); }, { immediate: true });
watch(() => plan.value?.steps.flatMap(step => step.artifacts).map(item => `${item.path}|${item.mimeType}`).join("\n"), () => { void preparePreviews(); }, { immediate: true });
watch(() => plan.value?.status, schedulePoll);
onBeforeUnmount(() => {
  if (pollTimer) clearTimeout(pollTimer);
  releasePreviews();
});

async function load() {
  if (!planId.value || !props.directory || loading.value) return;
  loading.value = true;
  error.value = "";
  try {
    const { data } = await axios.get<{ code: number; data: Plan; message?: string }>("/api/creative/plans/get", {
      params: { directory: props.directory, planId: planId.value },
      headers: { "x-toonflow-workspace": "1" },
    });
    if (data.code !== 200 || !data.data) throw new Error(data.message || "读取创作计划失败");
    plan.value = data.data;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "读取创作计划失败";
  } finally {
    loading.value = false;
    schedulePoll();
  }
}

function schedulePoll() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = undefined;
  if (!plan.value || !["approved", "running"].includes(plan.value.status)) return;
  pollTimer = setTimeout(() => void load(), 1500);
}

function startEdit() {
  if (!plan.value) return;
  draft.title = plan.value.title;
  draft.goal = plan.value.goal;
  draft.steps = plan.value.steps.map(step => ({ id: step.id, title: step.title, description: step.description }));
  editing.value = true;
  error.value = "";
}

function cancelEdit() {
  editing.value = false;
  error.value = "";
}

async function saveEdits() {
  if (!plan.value || !props.directory || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const { data } = await axios.put<{ code: number; data: Plan; message?: string }>("/api/creative/plans/save", {
      directory: props.directory, planId: plan.value.id, revision: plan.value.revision, ...draft,
    }, { headers: { "x-toonflow-workspace": "1" } });
    if (data.code !== 200 || !data.data) throw new Error(data.message || "保存计划失败");
    plan.value = data.data;
    editing.value = false;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "保存计划失败";
  } finally {
    busy.value = false;
  }
}

async function confirm(action: "approve" | "reject") {
  if (!plan.value || !props.directory || busy.value) return;
  busy.value = true;
  decision.value = action;
  error.value = "";
  try {
    const { data } = await axios.post<{ code: number; data: Plan; message?: string }>("/api/creative/plans/confirm", {
      directory: props.directory, planId: plan.value.id, revision: plan.value.revision, decision: action,
    }, { headers: { "x-toonflow-workspace": "1" } });
    if (data.code !== 200 || !data.data) throw new Error(data.message || "确认计划失败");
    plan.value = data.data;
    if (action === "approve") emit("approved", plan.value.id);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "确认计划失败";
  } finally {
    busy.value = false;
    decision.value = undefined;
  }
}

async function adopt(path: string) {
  if (!plan.value || !props.directory) return;
  try {
    const { data } = await axios.post<{ code: number; data: Plan; message?: string }>("/api/creative/plans/adopt", {
      directory: props.directory, planId: plan.value.id, revision: plan.value.revision, path,
    }, { headers: { "x-toonflow-workspace": "1" } });
    if (data.code !== 200 || !data.data) throw new Error(data.message || "采用产物失败");
    plan.value = data.data;
    ElMessage.success("产物已采用到当前项目");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "采用产物失败";
  }
}

function releasePreviews() {
  for (const release of previewReleases) release();
  previewReleases = [];
  for (const key of Object.keys(previews)) delete previews[key];
}

async function preparePreviews() {
  if (!props.directory) return;
  const items = plan.value?.steps.flatMap(step => step.artifacts).filter(item => item.mediaType === "image" || item.mediaType === "video") ?? [];
  releasePreviews();
  const files = useWorkspaceFiles(props.directory);
  for (const item of items) {
    const preview = files.acquireUrl(item.path, item.mimeType);
    previewReleases.push(preview.release);
    try { previews[item.path] = await preview.url; } catch { /* 文件不可用时保留路径和错误由用户查看 */ }
  }
}

function shortId(value: string) { return value.slice(0, 8); }
type PromptSkillView = { name: string; version?: string; vendor?: string; sha256: string };
function promptSkill(step: Step): PromptSkillView | undefined {
  const value = step.input.promptSkill;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.name !== "string") return undefined;
  return {
    name: record.name,
    ...(typeof record.version === "string" ? { version: record.version } : {}),
    ...(typeof record.vendor === "string" ? { vendor: record.vendor } : {}),
    sha256: typeof record.sha256 === "string" ? record.sha256 : "",
  };
}
function promptSkillLabel(step: Step) {
  const skill = promptSkill(step);
  if (!skill) return "";
  return [skill.vendor, skill.name, skill.version ? `v${skill.version}` : "", skill.sha256 ? skill.sha256.slice(0, 12) : ""]
    .filter(Boolean).join(" · ");
}
function adoptionFor(path: string) {
  return (plan.value?.adoptions ?? []).find(item => item.path === path);
}
function isAdopted(path: string) {
  return plan.value?.adoptedPath === path || !!adoptionFor(path);
}
function adoptionTitle(path: string) {
  const adoption = adoptionFor(path);
  if (adoption) return `第 ${adoption.stepIndex} 步产物，采用于 ${new Date(adoption.adoptedAt).toLocaleString()}`;
  return plan.value?.adoptedPath === path ? "旧版采用记录" : undefined;
}
function statusType(value: Plan["status"]): "success" | "warning" | "danger" | "info" | "primary" {
  if (value === "completed" || value === "approved") return "success";
  if (value === "failed" || value === "cancelled" || value === "rejected") return value === "rejected" ? "info" : "danger";
  if (value === "running") return "primary";
  return "warning";
}
function statusLabel(value: Plan["status"]) {
  return { proposed: "等待确认", approved: "已批准", rejected: "已拒绝", running: "执行中", completed: "已完成", failed: "需要处理", cancelled: "已取消" }[value];
}
function actionLabel(value: Step["action"]) {
  return { localWrite: "写入项目文件", generateImage: "生成图片", generateVideo: "生成视频" }[value];
}
function stateLabel(value: Step["state"]) {
  return { pending: "等待执行", running: "正在执行", succeeded: "已完成", failed: "失败", unknown: "状态未知", interrupted: "已中断" }[value];
}
</script>

<style scoped lang="scss">
.creativePlan {
  margin-top: 4px;
  padding: 12px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--ui-radius);
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
}

.planLoading, .planError { color: var(--el-text-color-secondary); font-size: 12px; }
.planError { color: var(--el-color-danger); }
.planHeader, .stepHeading, .planActions, .planStatus, .stepMeta, figcaption { display: flex; align-items: center; gap: 8px; }
.planHeader { justify-content: space-between; align-items: flex-start; }
.planTitle { min-width: 0; }
.planTitle h3 { margin: 2px 0 0; font-size: 14px; line-height: 1.45; }
.planEyebrow { color: var(--el-text-color-secondary); font-size: 11px; }
.planTrace { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 6px 0 0; color: var(--el-text-color-secondary); font-size: 11px; }
.planGoal { margin: 8px 0 12px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.65; white-space: pre-wrap; }
.planSteps { display: grid; gap: 10px; margin: 10px 0 0; padding: 0; list-style: none; }
.planStep { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 8px; }
.stepMarker { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color-light); color: var(--el-text-color-secondary); font-size: 11px; }
.stepBody { display: grid; gap: 6px; min-width: 0; }
.stepHeading strong { flex: 1; font-size: 13px; }
.stepBody p { margin: 0; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
.stepBody .stepError { color: var(--el-color-danger); }
.stepMeta { flex-wrap: wrap; color: var(--el-text-color-secondary); font-size: 11px; }
.stepMeta span + span::before { content: "·"; margin-right: 8px; }
.stepInput { color: var(--el-text-color-secondary); font-size: 11px; }
.stepInput summary { width: fit-content; cursor: pointer; }
.stepInput pre { margin: 6px 0 0; padding: 8px; overflow: auto; border-radius: var(--ui-radius-small); background: var(--el-fill-color-light); color: var(--el-text-color-regular); font: 11px/1.6 "Cascadia Code", Consolas, monospace; white-space: pre-wrap; }
.stepInput p { margin-top: 4px; }
.planArtifacts { display: grid; gap: 8px; }
.planArtifact { margin: 0; overflow: hidden; border: 1px solid var(--el-border-color); border-radius: var(--ui-radius-small); background: var(--el-fill-color-lighter); }
.planArtifact img, .planArtifact video { display: block; width: 100%; max-height: 280px; object-fit: contain; background: var(--el-bg-color-page); }
.planArtifact figcaption { justify-content: space-between; padding: 6px 8px; color: var(--el-text-color-secondary); font-size: 11px; }
.planArtifact figcaption span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.planActions { justify-content: flex-end; margin-top: 12px; flex-wrap: wrap; }
.planActions .el-button { margin: 0; }
.confirmHint { color: var(--el-text-color-secondary); font-size: 11px; }
.planStatus { justify-content: space-between; color: var(--el-text-color-secondary); font-size: 12px; }
@media (max-width: 560px) {
  .planHeader { gap: 8px; }
  .planArtifact figcaption { align-items: flex-start; flex-direction: column; }
}
</style>
