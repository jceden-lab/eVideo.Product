<template>
  <section class="creativePlan" data-tour="creative-plan-card" aria-label="创作计划">
    <div v-if="!plan && loading" class="planLoading" role="status">正在整理创作计划…</div>
    <div v-else-if="!plan && unavailable" class="planUnavailable" role="status">
      <strong>历史创作计划暂不可用</strong>
      <p>{{ unavailable }}</p>
    </div>
    <div v-else-if="!plan && error" class="planError" role="alert">{{ error }}</div>
    <template v-else-if="plan">
      <header class="planHeader">
        <div class="planTitle">
          <span class="planEyebrow">{{ plan.version === 2 ? "多镜头创作计划" : "创作计划" }} · 第 {{ contentVersion }} 版</span>
          <h3 v-if="!editing">{{ plan.title }}</h3>
          <el-input v-else v-model="draft.title" aria-label="计划标题" maxlength="120" />
        </div>
        <el-tag :type="statusType(plan.status)" size="small">{{ statusLabel(plan.status) }}</el-tag>
      </header>
      <p v-if="!editing" class="planGoal">{{ plan.goal }}</p>
      <el-input v-else v-model="draft.goal" type="textarea" :rows="2" resize="none" aria-label="计划目标" />
      <ul v-if="!editing && overview.length" class="planOverview">
        <li v-for="item in overview" :key="item">{{ item }}</li>
      </ul>
      <p v-if="!editing && relationNote" class="planRelation" role="note">{{ relationNote }}</p>
      <p v-if="!editing && externalMediaCount" class="planNotice" role="note">
        本计划有 {{ externalMediaCount }} 个图片/视频步骤使用外部模型服务。确认并执行后会向对应服务发送提示词与参考素材，可能产生真实调用费用。
      </p>
      <p v-if="!editing && notice" class="planNotice" role="status">{{ notice }}</p>
      <p v-if="editing" class="planEditNotice" role="note">
        这里只调整计划的标题、目标和步骤说明，用来表达你希望怎样安排。保存后计划说明会更新并需要重新确认；它不会修改故事正文、角色设定、场景或镜头内容——要改这些内容，请在对话里重新提交一份新计划。
      </p>
      <ol class="planSteps" data-tour="plan-steps">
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
              <span class="stepState">{{ stepStateLabel(step) }}</span>
              <span v-if="step.action === 'generateImage' || step.action === 'generateVideo'">{{ mediaKindLabel(step) }}</span>
            </div>
            <p v-if="!editing && step.action === 'writeStory'" class="stepDomain">
              故事 · {{ step.input.title || "未命名" }}<template v-if="step.input.synopsisPreview"> · {{ step.input.synopsisPreview }}</template>
            </p>
            <p v-else-if="!editing && (step.action === 'writeCharacter' || step.action === 'writeScene')" class="stepDomain">
              {{ step.action === "writeCharacter" ? "角色" : "场景" }} · {{ step.input.mode === "create" ? "新建" : "修改已有" }} · {{ step.input.name }}<template v-if="step.input.descriptionPreview"> · {{ step.input.descriptionPreview }}</template>
            </p>
            <p v-else-if="!editing && step.action === 'writeShot'" class="stepDomain">
              镜头 {{ step.input.order ?? "-" }} · {{ step.input.mode === "create" ? "新建" : "修改已有" }}<template v-if="step.input.descriptionPreview"> · {{ step.input.descriptionPreview }}</template>
            </p>
            <p v-else-if="!editing && step.action === 'adoptMedia'" class="stepDomain">
              把生成结果登记为项目素材<template v-if="step.input.shotId">，并关联到对应镜头</template>
            </p>
            <details v-if="!editing && step.action === 'localWrite'" class="stepInput">
              <summary>写入项目文件 · {{ step.input.contentLength }} 字符</summary>
              <pre v-if="step.input.contentPreview">{{ step.input.contentPreview }}</pre>
            </details>
            <details v-else-if="!editing && (step.action === 'generateImage' || step.action === 'generateVideo')" class="stepInput">
              <summary>
                查看提示词 · {{ step.input.promptLength }} 字符
                <template v-if="promptSkill(step)"> · 规范 {{ promptSkillLabel(step) }}</template>
              </summary>
              <p v-if="step.input.firstFrameFromStep">首帧来自第 {{ step.input.firstFrameFromStep }} 步</p>
              <p v-if="step.input.firstFrameFromStepId">首帧来自步骤 {{ stepRefLabel(step.input.firstFrameFromStepId) }}</p>
              <p v-if="step.input.originalPromptPreview">原始提示词：{{ step.input.originalPromptPreview }}</p>
              <p v-if="promptSkill(step)">最终提示词（按规范优化后）：</p>
              <pre v-if="step.input.promptPreview">{{ step.input.promptPreview }}</pre>
            </details>
            <p v-if="step.blockedByPolicy" class="stepPolicyNote" role="note">未执行：{{ step.error }}</p>
            <p v-else-if="step.error" class="stepError" role="alert">{{ step.error }}</p>
            <div v-if="!editing && step.artifacts.length" class="planArtifacts">
              <figure v-for="artifact in step.artifacts" :key="artifact.path" class="planArtifact">
                <img v-if="artifact.mediaType === 'image' && previews[artifact.path]" :src="previews[artifact.path]" :alt="artifactLabel(artifact)" />
                <video v-else-if="artifact.mediaType === 'video' && previews[artifact.path]" :src="previews[artifact.path]" controls preload="metadata"></video>
                <figcaption>
                  <span>{{ artifactLabel(artifact) }}</span>
                  <el-button
                    v-if="plan.version !== 2 && (artifact.mediaType === 'image' || artifact.mediaType === 'video')"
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
      <p v-if="plan.status === 'proposed' && !editing" class="planHint">确认前不会写入项目，也不会生成任何素材；确认后才会按步骤执行。</p>
      <p v-if="plan.status === 'proposed' && !editing" class="planEditHint">
        「修改计划」只调整计划本身的标题、目标和步骤说明，不会修改故事正文、角色设定、场景或镜头内容；要改这些内容，请在对话中重新提交一份新计划。
      </p>
      <footer v-if="plan.status === 'proposed'" class="planActions" data-tour="plan-actions">
        <template v-if="editing">
          <el-button :disabled="busy" @click="cancelEdit">取消</el-button>
          <el-button type="primary" :loading="busy" @click="saveEdits">保存计划说明</el-button>
        </template>
        <template v-else>
          <el-button data-tour="plan-edit" :icon="IconPencil" :disabled="busy" title="只调整计划标题、目标和步骤说明，不修改项目内容" @click="startEdit">修改计划</el-button>
          <span v-if="remoteRunning" class="confirmHint" role="status">当前回复结束后可确认计划</span>
          <el-button :disabled="busy || remoteRunning" :loading="decision === 'reject'" @click="confirm('reject')">拒绝</el-button>
          <el-button type="primary" :loading="decision === 'approve'" :disabled="busy || remoteRunning" @click="confirm('approve')">确认并执行</el-button>
        </template>
      </footer>
      <footer v-else-if="plan.status === 'approved' || plan.status === 'running'" class="planActions planStatus">
        <span role="status">{{ plan.status === "running" ? "正在按已确认的步骤执行…" : "计划已确认，正在等待开始执行…" }}</span>
        <div>
          <el-button v-if="!remoteRunning && plan.steps.some(step => step.state === 'pending')" text size="small" @click="emit('approved', plan.id)">继续执行未完成的步骤</el-button>
          <el-button text size="small" :loading="loading" @click="load">刷新</el-button>
        </div>
      </footer>
      <footer v-else-if="plan.status === 'failed' && plan.steps.some(step => step.state === 'unknown')" class="planActions planStatus">
        <span>有生成任务的结果尚未确认，只查询原任务，不会重复提交</span>
        <el-button text size="small" :loading="loading" @click="load">查询任务状态</el-button>
      </footer>
      <footer v-else-if="plan.status === 'failed' && plan.version === 2" class="planActions planStatus">
        <span>{{ failedSummary }}</span>
        <el-button text size="small" :loading="loading" @click="load">刷新状态</el-button>
      </footer>
      <footer v-else-if="plan.status === 'completed'" class="planActions planStatus">
        <span role="status">已按你确认的内容执行完成</span>
        <el-button text size="small" :loading="loading" @click="load">刷新</el-button>
      </footer>
      <details v-if="!editing" class="planDiagnostics">
        <summary>技术信息（排查用）</summary>
        <dl>
          <dt>计划编号</dt><dd>{{ plan.id }}</dd>
          <dt>内容版本</dt><dd>第 {{ contentVersion }} 版（内部修订号 {{ plan.revision }}）</dd>
          <template v-if="plan.projectId"><dt>所属工程</dt><dd>{{ plan.projectId }} · 计划基于工程 revision {{ plan.projectRevision }}</dd></template>
          <template v-if="plan.sourceRunId"><dt>来源运行</dt><dd>{{ plan.sourceRunId }}</dd></template>
          <template v-if="plan.approvalRevision"><dt>确认时的内部修订号</dt><dd>{{ plan.approvalRevision }}</dd></template>
          <template v-if="plan.executionRunIds.length"><dt>执行运行</dt><dd>{{ plan.executionRunIds.join("、") }}</dd></template>
          <template v-if="plan.supersedes?.length"><dt>替代的旧计划</dt><dd>{{ plan.supersedes.join("、") }}</dd></template>
          <template v-if="plan.supersededBy"><dt>被哪个计划替代</dt><dd>{{ plan.supersededBy }}</dd></template>
        </dl>
        <ol class="diagnosticSteps">
          <li v-for="step in plan.steps" :key="step.id">
            <span>#{{ step.index }} {{ step.title }}（{{ step.id }}）</span>
            <span v-if="step.key">步骤 key {{ step.key }}</span>
            <span v-if="step.dependsOn?.length">依赖步骤 {{ step.dependsOn.map(stepRefLabel).join("、") }}</span>
            <span v-if="step.taskId">媒体任务 {{ step.taskId }}</span>
            <span v-if="step.runId">执行运行 {{ step.runId }}</span>
            <span v-if="step.result?.entityId">工程对象 {{ step.result.entityId }}</span>
            <span v-if="step.result?.assetId">工程素材 {{ step.result.assetId }}</span>
            <span v-if="step.input.providerId">模型 {{ step.input.providerId }} / {{ step.input.modelId }}</span>
            <span v-if="promptSkill(step)">提示词规范 {{ promptSkillLabel(step) }}</span>
            <span v-if="step.action === 'localWrite'">写入路径 {{ step.input.path }}</span>
            <span v-for="artifact in step.artifacts" :key="artifact.path">产物 {{ artifact.path }} · SHA-256 {{ artifact.sha256.slice(0, 12) }}…</span>
          </li>
        </ol>
      </details>
    </template>
  </section>
</template>

<script setup lang="ts">
import axios from "axios";
import { ElMessage } from "element-plus";
import { IconPencil } from "@tabler/icons-vue";
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import type { AgentToolCall } from "@toonflow/server/agent/types";
import type { CreativePlanView } from "@toonflow/server/creative";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { classifyCreativePlanLoadError } from "@/lib/creativePlanError";
import { userFacingError } from "@/lib/userFacingError";
import { projectContentUpdatedEvent } from "@/lib/projectContentModel";
import { notifyTourAnchor } from "@/lib/tour";
import { creativePlanReplacedEvent, notifyCreativePlansReplaced, planReplacedIncludes, type CreativePlanReplacedDetail } from "@/lib/creativePlanSync";
import { syntheticLoopbackConnectionId } from "../../../../../packages/modelCatalog/controlledExecution";

type Plan = CreativePlanView;
type Step = CreativePlanView["steps"][number];

const props = defineProps<{ tool: AgentToolCall; directory?: string; remoteRunning?: boolean }>();
const emit = defineEmits<{ approved: [planId: string] }>();
const plan = ref<Plan>();
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const unavailable = ref("");
const editing = ref(false);
const notice = ref("");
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

const overview = computed(() => {
  if (!plan.value || plan.value.version !== 2) return [] as string[];
  const steps = plan.value.steps;
  const inputsOf = (action: Step["action"]) => steps.filter(step => step.action === action).map(step => step.input as Record<string, any>);
  const items: string[] = [];
  const stories = inputsOf("writeStory");
  if (stories.length) {
    const titles = stories.map(item => item.title || translate("未命名")).join("、");
    items.push(translate("故事：{0}{1}", [titles, stories[0]!.synopsisPreview ? ` · ${stories[0]!.synopsisPreview}` : ""]));
  }
  const characters = inputsOf("writeCharacter").map(item => `${item.name || translate("未命名")}${item.mode === "update" ? translate("（更新）") : ""}`);
  if (characters.length) items.push(translate("角色：{0}", [characters.join("、")]));
  const scenes = inputsOf("writeScene").map(item => `${item.name || translate("未命名")}${item.mode === "update" ? translate("（更新）") : ""}`);
  if (scenes.length) items.push(translate("场景：{0}", [scenes.join("、")]));
  const shots = inputsOf("writeShot");
  if (shots.length) items.push(translate("镜头：{0} 个（顺序 {1}）", [shots.length, shots.map(item => item.order ?? "-").join("、")]));
  const images = inputsOf("generateImage").length;
  const videos = inputsOf("generateVideo").length;
  if (images || videos) items.push(translate("媒体生成：{0} 张图片、{1} 个视频（确认后才执行）", [images, videos]));
  return items;
});

// 用户可见版本：只随“用户修改计划内容”递增；内部 revision 只在技术信息里出现。
const contentVersion = computed(() => plan.value?.contentVersion ?? 1);
const externalMediaCount = computed(() => (plan.value?.steps ?? []).filter(step =>
  (step.action === "generateImage" || step.action === "generateVideo") && step.input.providerId !== syntheticLoopbackConnectionId).length);
const relationNote = computed(() => {
  const current = plan.value;
  if (!current) return "";
  if (current.supersededBy) return translate("此计划已被后来提交的新计划替代并取消，不会再执行。请查看并确认最新的计划。");
  if (current.status === "cancelled") return translate("此计划已取消，不会再执行。");
  if (current.status === "rejected") return translate("你已拒绝此计划，它不会执行。如需调整，可以在对话中说明修改要求。");
  if (current.supersedes?.length) return translate("此计划替代了之前提交的 {0} 个计划（旧计划已取消，不会再执行）。请确认这份最新计划。", [current.supersedes.length]);
  return "";
});
const failedSummary = computed(() => {
  const steps = plan.value?.steps ?? [];
  const unfinished = steps.filter(step => step.state !== "succeeded");
  if (unfinished.length && unfinished.every(step => step.blockedByPolicy)) {
    return translate("有步骤被当前版本的执行策略阻止，没有向任何模型服务发送请求，也没有生成任何素材。");
  }
  return translate("部分步骤未完成，请查看各步骤的原因后处理。");
});

watch(() => props.tool.result, () => { if (planId.value) void load(); }, { immediate: true });
watch(() => plan.value?.steps.flatMap(step => step.artifacts).map(item => `${item.path}|${item.mimeType}`).join("\n"), () => { void preparePreviews(); }, { immediate: true });
// 计划状态推进（例如后台步骤完成、采用产物）同样会让工程内容变化：通知项目内容视图重新读取。
function announceProjectContent() {
  if (!props.directory) return;
  window.dispatchEvent(new CustomEvent(projectContentUpdatedEvent, { detail: { directory: props.directory } }));
}
watch(() => plan.value?.status, status => {
  schedulePoll();
  if (status === "completed" || status === "failed") announceProjectContent();
});
// 计划卡出现时提示导览宿主：plan campaign 的页面锚点已就绪（是否自动开始仍由状态与设置决定）。
onMounted(() => {
  notifyTourAnchor("plan");
  window.addEventListener(creativePlanReplacedEvent, onPlanReplaced);
});
onBeforeUnmount(() => {
  if (pollTimer) clearTimeout(pollTimer);
  window.removeEventListener(creativePlanReplacedEvent, onPlanReplaced);
  releasePreviews();
});
// M5 D-04：同一会话里重新提交新计划后，被替代的旧计划卡立即重新读取自己的记录（显示已取消），
// 不再停留在可确认状态；只重新读取，不修改任何计划记录、确认链路或替代关系。
function onPlanReplaced(event: Event) {
  if (planReplacedIncludes((event as CustomEvent<CreativePlanReplacedDetail>).detail, planId.value)) void load();
}

async function load() {
  if (!planId.value || !props.directory || loading.value) return;
  loading.value = true;
  error.value = "";
  unavailable.value = "";
  try {
    const { data } = await axios.get<{ code: number; data: Plan; message?: string }>("/api/creative/plans/get", {
      params: { directory: props.directory, planId: planId.value },
      headers: { "x-toonflow-workspace": "1" },
    });
    if (data.code !== 200 || !data.data) throw new Error(data.message || translate("读取创作计划失败"));
    plan.value = data.data;
    // 计划已不是待确认状态（例如已被新计划替代并取消）时退出编辑态，避免继续编辑一份已失效的计划。
    if (plan.value.status !== "proposed") editing.value = false;
    // 本计划替代了旧计划：通知对应计划卡重新读取状态。
    if (plan.value.supersedes?.length) notifyCreativePlansReplaced(plan.value.supersedes);
  } catch (cause) {
    const failure = classifyCreativePlanLoadError(cause);
    if (failure.kind === "unavailable") {
      plan.value = undefined;
      releasePreviews();
      unavailable.value = failure.message;
    } else {
      error.value = failure.message;
    }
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
  notice.value = "";
  error.value = "";
}

function cancelEdit() {
  editing.value = false;
  notice.value = "";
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
    if (data.code !== 200 || !data.data) throw new Error(data.message || translate("保存计划失败"));
    plan.value = data.data;
    editing.value = false;
    notice.value = translate("已保存为第 {0} 版。计划说明已更新，需要重新确认后才会执行；项目里的故事、角色、场景和镜头内容没有被修改。", [data.data.contentVersion ?? 1]);
  } catch (cause) {
    error.value = userFacingError(cause, translate("保存计划失败"));
  } finally {
    busy.value = false;
  }
}

async function confirm(action: "approve" | "reject") {
  if (!plan.value || !props.directory || busy.value) return;
  busy.value = true;
  decision.value = action;
  notice.value = "";
  error.value = "";
  try {
    const { data } = await axios.post<{ code: number; data: Plan; message?: string }>("/api/creative/plans/confirm", {
      directory: props.directory, planId: plan.value.id, revision: plan.value.revision, decision: action,
    }, { headers: { "x-toonflow-workspace": "1" } });
    if (data.code !== 200 || !data.data) throw new Error(data.message || translate("确认计划失败"));
    plan.value = data.data;
    if (action === "approve") emit("approved", plan.value.id);
  } catch (cause) {
    error.value = userFacingError(cause, translate("确认计划失败"));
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
    if (data.code !== 200 || !data.data) throw new Error(data.message || translate("采用产物失败"));
    plan.value = data.data;
    announceProjectContent();
    ElMessage.success(translate("产物已采用到当前项目"));
  } catch (cause) {
    error.value = userFacingError(cause, translate("采用产物失败"));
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
function stepRefLabel(value: unknown) {
  if (typeof value !== "string") return "";
  const id = value;
  const target = plan.value?.steps.find(step => step.id === id);
  return target ? `#${target.index} ${target.title}` : shortId(id);
}
// 计划卡只显示用户语言；模型标识、任务 ID、路径等留在技术信息折叠里。
function mediaKindLabel(step: Step) {
  return step.input.providerId === syntheticLoopbackConnectionId ? translate("本机合成模型（不联网）") : translate("外部模型服务");
}
function artifactLabel(artifact: { mediaType: string }) {
  return artifact.mediaType === "image" ? translate("生成的图片") : artifact.mediaType === "video" ? translate("生成的视频") : translate("生成的文件");
}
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
  if (adoption) return translate("第 {0} 步产物，采用于 {1}", [adoption.stepIndex, new Date(adoption.adoptedAt).toLocaleString()]);
  return plan.value?.adoptedPath === path ? translate("旧版采用记录") : undefined;
}
function statusType(value: Plan["status"]): "success" | "warning" | "danger" | "info" | "primary" {
  if (value === "completed" || value === "approved") return "success";
  if (value === "failed") return "danger";
  if (value === "cancelled" || value === "rejected") return "info";
  if (value === "running") return "primary";
  return "warning";
}
function statusLabel(value: Plan["status"]) {
  return {
    proposed: translate("等待你确认"), approved: translate("已确认"), rejected: translate("已拒绝"), running: translate("正在执行"),
    completed: translate("已完成"), failed: translate("未完成"), cancelled: translate("已取消"),
  }[value];
}
function actionLabel(value: Step["action"]) {
  return {
    localWrite: translate("写入项目文件"),
    generateImage: translate("生成图片"),
    generateVideo: translate("生成视频"),
    writeStory: translate("写入故事"),
    writeCharacter: translate("写入角色"),
    writeScene: translate("写入场景"),
    writeShot: translate("写入镜头"),
    adoptMedia: translate("登记素材"),
  }[value];
}
function stateLabel(value: Step["state"]) {
  return {
    pending: translate("尚未执行"), running: translate("正在执行"), succeeded: translate("已完成"), failed: translate("失败"),
    unknown: translate("状态未知"), interrupted: translate("已中断"), blocked: translate("未执行（前置步骤未完成）"),
  }[value];
}
// 被策略阻止的步骤不是执行失败，也没有发起任何模型请求：单独用“受限未执行”表达。
function stepStateLabel(step: Step) {
  return step.blockedByPolicy ? translate("受限未执行") : stateLabel(step.state);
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
.planUnavailable { padding: 10px 12px; border: 1px solid var(--el-border-color); border-left: 3px solid var(--el-color-info); border-radius: var(--ui-radius); background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); }
.planUnavailable strong { font-size: 13px; }
.planUnavailable p { margin: 6px 0 0; font-size: 12px; line-height: 1.6; }
.planHeader, .stepHeading, .planActions, .planStatus, .stepMeta, figcaption { display: flex; align-items: center; gap: 8px; }
.planHeader { justify-content: space-between; align-items: flex-start; }
.planTitle { min-width: 0; }
.planTitle h3 { margin: 2px 0 0; font-size: 14px; line-height: 1.45; }
.planEyebrow { color: var(--el-text-color-secondary); font-size: 11px; }
.planGoal { margin: 8px 0 12px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.65; white-space: pre-wrap; }
.planOverview { margin: 0 0 10px; padding-left: 18px; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.7; }
.planRelation { margin: 0 0 8px; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; }
.planNotice { margin: 0 0 8px; padding: 6px 8px; border-left: 3px solid var(--el-color-warning); border-radius: var(--ui-radius-small); background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; }
.planEditNotice { margin: 8px 0 0; padding: 6px 8px; border-left: 3px solid var(--el-color-primary); border-radius: var(--ui-radius-small); background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; }
.planEditHint { margin: 10px 0 0; color: var(--el-text-color-secondary); font-size: 11px; line-height: 1.6; }
.planHint { margin: 10px 0 0; color: var(--el-text-color-secondary); font-size: 11px; line-height: 1.6; }
.planSteps { display: grid; gap: 10px; margin: 10px 0 0; padding: 0; list-style: none; }
.planStep { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 8px; }
.stepMarker { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color-light); color: var(--el-text-color-secondary); font-size: 11px; }
.stepBody { display: grid; gap: 6px; min-width: 0; }
.stepHeading strong { flex: 1; font-size: 13px; }
.stepBody p { margin: 0; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
.stepBody .stepError { color: var(--el-color-danger); }
.stepBody .stepPolicyNote { padding: 4px 8px; border-left: 3px solid var(--el-color-warning); border-radius: var(--ui-radius-small); background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); }
.stepMeta { flex-wrap: wrap; color: var(--el-text-color-secondary); font-size: 11px; }
.stepMeta span + span::before { content: "·"; margin-right: 8px; }
.stepMeta .stepState { color: var(--el-text-color-regular); }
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
.planDiagnostics { margin-top: 12px; color: var(--el-text-color-secondary); font-size: 11px; }
.planDiagnostics summary { width: fit-content; cursor: pointer; }
.planDiagnostics dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 2px 8px; margin: 6px 0 0; }
.planDiagnostics dt { color: var(--el-text-color-secondary); }
.planDiagnostics dd { margin: 0; overflow-wrap: anywhere; }
.diagnosticSteps { display: grid; gap: 4px; margin: 8px 0 0; padding-left: 18px; }
.diagnosticSteps li { display: grid; gap: 2px; overflow-wrap: anywhere; }
@media (max-width: 560px) {
  .planHeader { gap: 8px; }
  .planArtifact figcaption { align-items: flex-start; flex-direction: column; }
}
</style>
