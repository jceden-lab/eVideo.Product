<template>
  <section class="editPlan" aria-label="剪辑计划">
    <div v-if="!plan && loading" class="planLoading" role="status">正在读取剪辑计划…</div>
    <div v-else-if="!plan && error" class="planError" role="alert">{{ error }}</div>
    <div v-else-if="!plan" class="planLoading" role="status">正在等待剪辑计划…</div>
    <template v-else-if="plan">
      <header class="planHeader">
        <div class="planTitle">
          <span class="planEyebrow">剪辑计划 · 第 {{ plan.revision }} 版</span>
          <el-input v-if="editing" v-model="draftTitle" aria-label="剪辑计划标题" maxlength="200" />
          <h3 v-else>{{ plan.title }}</h3>
        </div>
        <el-tag :type="planTag(plan.status)" size="small">{{ planStatusLabel(plan.status) }}</el-tag>
      </header>
      <p v-if="plan.request && !editing" class="planRequest">{{ plan.request }}</p>
      <div class="planMeta">
        <span v-if="!editing">输出 {{ plan.output.width }}×{{ plan.output.height }} · {{ plan.output.fps }} fps · MP4（{{ plan.output.videoCodec }} / {{ plan.output.audioCodec }}）· {{ plan.output.fit }}</span>
        <span v-if="!editing">总时长 {{ formatTime(plan.totalDurationMs) }}</span>
      </div>

      <template v-if="editing">
        <div class="editForm">
          <div class="editRow">
            <label class="editField">输出画幅
              <el-select v-model="draftOutputPreset" size="small" aria-label="输出画幅">
                <el-option v-for="preset in outputPresets" :key="preset.value" :label="preset.label" :value="preset.value" />
              </el-select>
            </label>
            <label class="editField">帧率
              <el-select v-model="draftFps" size="small" aria-label="输出帧率">
                <el-option v-for="fps in frameRates" :key="fps" :label="`${fps} fps`" :value="fps" />
              </el-select>
            </label>
          </div>
          <ol class="planClips">
            <li v-for="(clip, index) in draftClips" :key="clip.clipId ?? `new-${index}`" class="planClip">
              <span class="clipOrder" aria-hidden="true">{{ index + 1 }}</span>
              <div class="clipBody">
                <el-select v-model="clip.assetId" size="small" placeholder="选择视频素材" aria-label="片段素材">
                  <el-option v-for="asset in videoAssets" :key="asset.id" :label="assetLabel(asset)" :value="asset.id" />
                </el-select>
                <div class="editRow">
                  <label class="editField">开始 ms
                    <el-input-number v-model="clip.sourceStartMs" size="small" :min="0" :step="100" controls-position="right" />
                  </label>
                  <label class="editField">结束 ms
                    <el-input-number v-model="clip.sourceEndMs" size="small" :min="1" :step="100" controls-position="right" />
                  </label>
                  <el-checkbox v-model="clip.enabled">启用</el-checkbox>
                </div>
                <div class="editRow">
                  <el-button size="small" :disabled="index === 0" @click="moveClip(index, -1)">上移</el-button>
                  <el-button size="small" :disabled="index === draftClips.length - 1" @click="moveClip(index, 1)">下移</el-button>
                  <el-button size="small" :disabled="draftClips.length <= 1" @click="removeClip(index)">删除</el-button>
                </div>
              </div>
            </li>
          </ol>
          <div class="editRow">
            <el-select v-model="draftAddAssetId" size="small" placeholder="选择要新增的片段素材" aria-label="新增片段素材">
              <el-option v-for="asset in videoAssets" :key="asset.id" :label="assetLabel(asset)" :value="asset.id" />
            </el-select>
            <el-button size="small" :disabled="!draftAddAssetId" @click="addClip">新增片段</el-button>
          </div>
        </div>
      </template>

      <ol v-else class="planClips">
        <li v-for="clip in plan.clips" :key="clip.clipId" class="planClip" :class="{ clipDisabled: !clip.enabled }">
          <span class="clipOrder" aria-hidden="true">{{ clip.order }}</span>
          <div class="clipBody">
            <strong class="clipName">{{ assetName(clip.assetId) }}</strong>
            <span v-if="assetFor(clip.assetId)" class="clipPath">{{ assetFor(clip.assetId)!.path }}</span>
            <span>
              <el-tag v-if="assetFor(clip.assetId)" size="small" effect="plain" :type="assetFor(clip.assetId)!.origin === 'derived' ? 'warning' : 'info'">{{ assetOriginLabel(clip.assetId) }}</el-tag>
              裁剪 {{ formatTime(clip.sourceStartMs) }} → {{ formatTime(clip.sourceEndMs) }}（{{ formatTime(clip.durationMs) }}）
              <template v-if="clip.enabled"> · 成片位置 {{ formatTime(clip.timelineStartMs) }} → {{ formatTime(clip.timelineStartMs + clip.durationMs) }}</template>
              <template v-else> · 已停用（不参与成片）</template>
            </span>
          </div>
        </li>
      </ol>
      <div class="planMeta">
        <span v-if="plan.approval">已批准第 {{ plan.approval.revision }} 版 · {{ formatDate(plan.approval.approvedAt) }} · {{ plan.approval.inputs.length }} 个输入快照</span>
        <span v-else>尚未审批</span>
        <span v-if="plan.inputProjectRevision">审批时工程 revision {{ plan.inputProjectRevision }}</span>
      </div>
      <p v-if="!editing && (plan.status === 'draft' || plan.status === 'pendingApproval')" class="planHint">
        可在对话中让 AI 调整片段，或点击“修改片段”直接编辑顺序、裁剪区间与输出规格；批准后计划定义不可修改。
      </p>
      <p v-if="!editing && plan.status === 'cancelled'" class="planHint">
        已取消的剪辑计划不可恢复；如需继续，请在对话中重新提交剪辑需求。
      </p>

      <div v-if="plan.renderJob && plan.renderJob.status !== 'succeeded'" class="renderState">
        <div class="renderHeader">
          <strong>渲染任务 {{ shortId(plan.renderJob.renderJobId) }}</strong>
          <el-tag size="small" :type="jobTag(plan.renderJob.status)">{{ jobStatusLabel(plan.renderJob.status) }}</el-tag>
        </div>
        <template v-if="plan.renderJob.status === 'queued' || plan.renderJob.status === 'running'">
          <el-progress :percentage="progressPercent" :strokeWidth="6" />
          <p class="renderHint" role="status">{{ jobStatusHint(plan.renderJob.status) }}（{{ progressPercent }}%）</p>
        </template>
        <p v-else class="renderHint" role="status">{{ jobStatusHint(plan.renderJob.status) }}</p>
        <p v-if="plan.renderJob.error" class="planError" role="alert">{{ errorHeadline(plan.renderJob.error) }}</p>
        <details v-if="plan.renderJob.error && errorDetail(plan.renderJob.error)" class="errorDetail">
          <summary>查看技术细节</summary>
          <pre>{{ errorDetail(plan.renderJob.error) }}</pre>
        </details>
      </div>
      <p v-if="plan.lastError && !plan.renderJob?.error" class="planError" role="alert">
        上次失败：{{ errorHeadline(plan.lastError) }}
      </p>

      <div v-if="plan.status === 'succeeded' || plan.renderJob?.status === 'succeeded'" class="renderSuccess">
        <div class="renderHeader">
          <strong>成片 · 派生剪辑结果</strong>
          <el-tag v-if="outputAsset" size="small" type="success">已登记为项目素材</el-tag>
          <el-tag v-else-if="outputResolution.state === 'error'" size="small" type="warning">成片暂不可用</el-tag>
        </div>
        <p v-if="outputPath" class="outputPath">{{ outputPath }}</p>
        <p class="renderOutput">
          <template v-if="plan.renderJob?.output.width">{{ plan.renderJob.output.width }}×{{ plan.renderJob.output.height }} · {{ plan.renderJob.output.fps }} fps · </template>
          {{ formatTime(plan.renderJob?.output.durationMs ?? plan.totalDurationMs) }}
          <template v-if="plan.renderJob?.output.hasAudio"> · 含 AAC 音轨</template>
          <template v-if="plan.outputAssetId"> · 素材 {{ shortId(plan.outputAssetId) }}</template>
        </p>
        <p v-if="outputAsset?.derivedFrom?.length" class="renderOutput">派生自 {{ outputAsset.derivedFrom.map(shortId).join("、") }}</p>
        <div v-if="outputUrl" class="outputPlayer">
          <videoPlayer :src="outputUrl" :label="`成片播放器 · ${plan.title}`" />
        </div>
        <p v-else-if="outputPath && outputStatus !== 'error'" class="planLoading" role="status">正在校验成片文件…</p>
        <p v-if="outputError" class="planError" role="alert">{{ outputError }}</p>
        <div class="outputActions">
          <el-button size="small" :loading="saving" :disabled="outputStatus !== 'ready' || saving" @click="saveOutput">保存成片…</el-button>
          <el-button size="small" :disabled="outputStatus !== 'ready'" @click="revealOutput">在文件夹中定位</el-button>
          <el-button size="small" :loading="exporting" @click="exportProjectZip">导出项目 ZIP</el-button>
        </div>
        <p class="planMeta">成片以派生素材随项目保存并进入项目 ZIP；内部渲染暂存目录不会导出。</p>
      </div>

      <p v-if="error" class="planError" role="alert">{{ error }}</p>
      <footer class="planActions">
        <template v-if="editing">
          <el-button :disabled="savingEdit" @click="cancelEdit">取消修改</el-button>
          <el-button type="primary" :loading="savingEdit" @click="saveEdits">保存修改</el-button>
        </template>
        <template v-else>
          <el-button v-if="plan.status === 'draft' || plan.status === 'pendingApproval'" :disabled="busy" @click="startEdit">修改片段</el-button>
          <el-button v-if="plan.status === 'draft' || plan.status === 'pendingApproval'" type="primary" :loading="busy" @click="approve">确认并批准</el-button>
          <el-button v-if="plan.status === 'approved'" type="primary" :loading="busy" @click="startRender">开始渲染</el-button>
          <el-button v-if="plan.renderJob && (plan.renderJob.status === 'queued' || plan.renderJob.status === 'running')" :loading="busy" @click="cancelRender">取消渲染</el-button>
          <el-button v-if="plan.renderJob && (plan.renderJob.status === 'interrupted' || plan.renderJob.status === 'failed' || plan.renderJob.status === 'finalizing')" :loading="busy" @click="retryRender">
            {{ plan.renderJob.status === "finalizing" ? "重试登记" : "重试渲染" }}
          </el-button>
          <el-button text size="small" :loading="loading" :disabled="busy" @click="load()">刷新</el-button>
        </template>
      </footer>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { AgentToolCall } from "@toonflow/server/agent/types";
import videoPlayer from "@/components/videoPlayer.vue";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import saveFile from "@/lib/saveFile";
import { getProjectState } from "@/lib/projectModel";
import {
  editOutputReadError,
  isEditOutputSucceeded,
  loadVerifiedEditOutput,
  resolveEditPlanOutput,
  sha256Hex,
} from "@/lib/editOutput";
import {
  approveEditPlan,
  cancelEditRender,
  getEditPlan,
  retryEditRender,
  startEditRender,
  updateEditPlan,
  type EditClipUpdate,
  type EditPlanView,
} from "@/lib/editModel";

type ProjectAssetInfo = { id: string; kind: string; path: string; origin: "original" | "derived"; mimeType?: string; sha256?: string; derivedFrom?: string[] };
type DraftClip = { clipId?: string; assetId: string; sourceStartMs: number | undefined; sourceEndMs: number | undefined; enabled: boolean };
type OutputStatus = "idle" | "preparing" | "ready" | "error";

const outputPresets = [
  { value: "1920x1080", width: 1920, height: 1080, label: "1920×1080（横屏 16:9）" },
  { value: "1280x720", width: 1280, height: 720, label: "1280×720（横屏 16:9）" },
  { value: "1080x1920", width: 1080, height: 1920, label: "1080×1920（竖屏 9:16）" },
  { value: "720x1280", width: 720, height: 1280, label: "720×1280（竖屏 9:16）" },
  { value: "1080x1080", width: 1080, height: 1080, label: "1080×1080（方形 1:1）" },
];
const frameRates = [24, 25, 30, 60];

const props = defineProps<{ tool: AgentToolCall; directory?: string }>();
const plan = ref<EditPlanView>();
const loading = ref(false);
const busy = ref(false);
const error = ref("");
const projectAssets = ref<Record<string, ProjectAssetInfo>>({});
const outputUrl = ref("");
const outputStatus = ref<OutputStatus>("idle");
const outputError = ref("");
const saving = ref(false);
const exporting = ref(false);
const editing = ref(false);
const savingEdit = ref(false);
const draftTitle = ref("");
const draftOutputPreset = ref("");
const draftFps = ref(30);
const draftClips = ref<DraftClip[]>([]);
const draftAddAssetId = ref("");
let pollTimer: ReturnType<typeof setTimeout> | undefined;
let outputObjectUrl = "";
let outputBytes: ArrayBuffer | undefined;
let outputLoadToken = 0;
let loadChain: Promise<void> = Promise.resolve();

const planId = computed(() => {
  if (!props.tool.result) return undefined;
  try {
    const details = JSON.parse(props.tool.result) as Record<string, unknown>;
    const candidate = (details.plan as { id?: unknown } | undefined)?.id ?? details.planId;
    return typeof candidate === "string" ? candidate : undefined;
  } catch {
    return undefined;
  }
});
const outputResolution = computed(() => resolveEditPlanOutput(plan.value, projectAssets.value));
const outputAsset = computed(() => (plan.value?.outputAssetId ? projectAssets.value[plan.value.outputAssetId] : undefined));
const outputPath = computed(() => (outputResolution.value.state === "available" ? outputResolution.value.path : ""));
const outputKey = computed(() => {
  const directory = props.directory ?? "";
  if (!plan.value || !directory || !isEditOutputSucceeded(plan.value)) return `none|${directory}`;
  const resolution = outputResolution.value;
  return resolution.state === "available"
    ? `${resolution.source}|${resolution.path}|${resolution.expectedSha256 ?? ""}|${directory}`
    : `${resolution.state}|${resolution.state === "error" ? resolution.code : ""}|${directory}`;
});
const outputRefresh = ref(0);
const videoAssets = computed(() => Object.values(projectAssets.value).filter(asset => asset.kind === "video"));
const progressPercent = computed(() => Math.max(0, Math.min(100, Math.round(plan.value?.renderJob?.progress?.percent ?? 0))));

watch(planId, () => {
  editing.value = false;
  outputLoadToken++;
  clearOutputPreview();
  plan.value = undefined;
  projectAssets.value = {};
  void load();
}, { immediate: true });
watch(() => plan.value?.status, () => schedulePoll());
watch(() => plan.value?.renderJob?.status, () => schedulePoll());
watch([outputKey, outputRefresh], () => { void prepareOutput(); }, { immediate: true });
onBeforeUnmount(() => {
  if (pollTimer) clearTimeout(pollTimer);
  outputLoadToken++;
  clearOutputPreview();
});

function doLoad(clearError: boolean) {
  if (!planId.value || !props.directory) return Promise.resolve();
  if (clearError) error.value = "";
  loading.value = true;
  const directory = props.directory;
  const id = planId.value;
  return Promise.all([
    getEditPlan(directory, id),
    getProjectState(directory).catch(() => undefined),
  ]).then(([nextPlan, state]) => {
    plan.value = nextPlan;
    const map: Record<string, ProjectAssetInfo> = {};
    if (state?.initialized && state.project) {
      const assets = (state.project as { assets?: unknown }).assets;
      if (Array.isArray(assets)) {
        for (const raw of assets) {
          if (!raw || typeof raw !== "object") continue;
          const asset = raw as { id?: unknown; kind?: unknown; path?: unknown; origin?: unknown; mimeType?: unknown; sha256?: unknown; derivedFrom?: unknown };
          if (typeof asset.id !== "string" || typeof asset.path !== "string") continue;
          map[asset.id] = {
            id: asset.id,
            kind: typeof asset.kind === "string" ? asset.kind : "",
            path: asset.path,
            origin: asset.origin === "derived" ? "derived" : "original",
            ...(typeof asset.mimeType === "string" ? { mimeType: asset.mimeType } : {}),
            ...(typeof asset.sha256 === "string" ? { sha256: asset.sha256 } : {}),
            ...(Array.isArray(asset.derivedFrom) ? { derivedFrom: asset.derivedFrom.filter((item): item is string => typeof item === "string") } : {}),
          };
        }
      }
    }
    projectAssets.value = map;
    outputRefresh.value++;
  }).catch((cause: unknown) => {
    error.value = actionError(cause, "读取剪辑计划失败");
  }).finally(() => {
    loading.value = false;
    schedulePoll();
  });
}

function load(clearError = true) {
  if (!planId.value || !props.directory) return Promise.resolve();
  loadChain = loadChain.then(() => doLoad(clearError), () => doLoad(clearError));
  return loadChain;
}

async function prepareOutput() {
  const token = ++outputLoadToken;
  clearOutputPreview();
  const currentPlan = plan.value;
  const directory = props.directory;
  if (!currentPlan || !directory || !isEditOutputSucceeded(currentPlan)) return;
  const resolution = resolveEditPlanOutput(currentPlan, projectAssets.value);
  if (resolution.state === "none") return;
  if (resolution.state === "error") {
    outputStatus.value = "error";
    outputError.value = resolution.message;
    return;
  }
  outputStatus.value = "preparing";
  try {
    const files = useWorkspaceFiles(directory);
    const verified = await loadVerifiedEditOutput(currentPlan, projectAssets.value, path => files.read(path), sha256Hex);
    if (token !== outputLoadToken) return;
    if (verified.state === "error") {
      outputStatus.value = "error";
      outputError.value = verified.message;
      return;
    }
    if (verified.state !== "ready") return;
    outputObjectUrl = URL.createObjectURL(new Blob([verified.bytes], { type: verified.mimeType || "video/mp4" }));
    outputBytes = verified.bytes;
    outputUrl.value = outputObjectUrl;
    outputStatus.value = "ready";
  } catch (cause) {
    if (token !== outputLoadToken) return;
    outputStatus.value = "error";
    outputError.value = editOutputReadError(cause, resolution.path);
  }
}

function schedulePoll() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = undefined;
  const current = plan.value;
  if (!current) return;
  const active = current.status === "rendering"
    || ["queued", "running", "finalizing"].includes(current.renderJob?.status ?? "");
  if (!active) return;
  pollTimer = setTimeout(() => { void load(); }, 1500);
}

function actionError(cause: unknown, fallback: string) {
  if (cause && typeof cause === "object" && "response" in cause) {
    const response = (cause as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return cause instanceof Error ? cause.message : fallback;
}

async function run(action: () => Promise<void>, fallback = "操作失败") {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  let failure = "";
  try {
    await action();
  } catch (cause) {
    failure = actionError(cause, fallback);
  } finally {
    busy.value = false;
  }
  await load(!failure);
  if (failure) error.value = failure;
}

function approve() {
  if (!plan.value || !props.directory) return;
  const current = plan.value;
  return run(async () => { await approveEditPlan(props.directory!, current.id, current.revision); }, "批准剪辑计划失败");
}

function startRender() {
  if (!plan.value || !props.directory) return;
  const current = plan.value;
  return run(async () => { await startEditRender(props.directory!, current.id); }, "启动渲染失败");
}

function cancelRender() {
  if (!plan.value?.renderJob || !props.directory) return;
  const jobId = plan.value.renderJob.renderJobId;
  return run(async () => { await cancelEditRender(props.directory!, jobId); }, "取消渲染失败");
}

function retryRender() {
  if (!plan.value?.renderJob || !props.directory) return;
  const jobId = plan.value.renderJob.renderJobId;
  return run(async () => { await retryEditRender(props.directory!, jobId); }, "重试渲染失败");
}

function startEdit() {
  if (!plan.value) return;
  draftTitle.value = plan.value.title;
  draftOutputPreset.value = `${plan.value.output.width}x${plan.value.output.height}`;
  draftFps.value = plan.value.output.fps;
  draftClips.value = plan.value.clips.map(clip => ({
    clipId: clip.clipId,
    assetId: clip.assetId,
    sourceStartMs: clip.sourceStartMs,
    sourceEndMs: clip.sourceEndMs,
    enabled: clip.enabled,
  }));
  draftAddAssetId.value = "";
  editing.value = true;
  error.value = "";
}

function cancelEdit() {
  editing.value = false;
  error.value = "";
}

function moveClip(index: number, delta: number) {
  const next = [...draftClips.value];
  const target = index + delta;
  if (target < 0 || target >= next.length) return;
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  draftClips.value = next;
}

function removeClip(index: number) {
  if (draftClips.value.length <= 1) return;
  draftClips.value = draftClips.value.filter((_, item) => item !== index);
}

function addClip() {
  if (!draftAddAssetId.value) return;
  const assetId = draftAddAssetId.value;
  const durationMs = plan.value?.approval?.inputs.find(item => item.assetId === assetId)?.durationMs;
  draftClips.value = [...draftClips.value, {
    assetId,
    sourceStartMs: 0,
    sourceEndMs: durationMs ? Math.min(durationMs, 1000) : 1000,
    enabled: true,
  }];
  draftAddAssetId.value = "";
}

async function saveEdits() {
  if (!plan.value || !props.directory || savingEdit.value) return;
  const title = draftTitle.value.trim();
  if (!title) {
    error.value = "剪辑计划标题不能为空";
    return;
  }
  if (!draftClips.value.length) {
    error.value = "至少保留一个片段";
    return;
  }
  const clips: EditClipUpdate[] = [];
  for (const [index, clip] of draftClips.value.entries()) {
    if (!clip.assetId) {
      error.value = `第 ${index + 1} 段尚未选择素材`;
      return;
    }
    const start = clip.sourceStartMs;
    const end = clip.sourceEndMs;
    if (typeof start !== "number" || typeof end !== "number" || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) {
      error.value = `第 ${index + 1} 段裁剪区间无效：开始须 ≥ 0 且小于结束（整数毫秒）`;
      return;
    }
    clips.push({
      ...(clip.clipId ? { clipId: clip.clipId } : {}),
      assetId: clip.assetId,
      order: index + 1,
      sourceStartMs: start,
      sourceEndMs: end,
      enabled: clip.enabled,
    });
  }
  const preset = outputPresets.find(item => item.value === draftOutputPreset.value)
    ?? outputPresets.find(item => item.value === `${plan.value!.output.width}x${plan.value!.output.height}`)!;
  savingEdit.value = true;
  error.value = "";
  try {
    await updateEditPlan(props.directory, {
      planId: plan.value.id,
      expectedRevision: plan.value.revision,
      title,
      output: { width: preset.width, height: preset.height, fps: draftFps.value, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" },
      clips,
    });
    editing.value = false;
    await load();
  } catch (cause) {
    error.value = actionError(cause, "保存剪辑计划修改失败");
  } finally {
    savingEdit.value = false;
  }
}

async function saveOutput() {
  if (!props.directory || saving.value) return;
  const path = outputPath.value;
  const bytes = outputBytes;
  if (!path || outputStatus.value !== "ready" || !bytes) {
    outputError.value = "成片尚未通过文件与 SHA-256 校验，当前不能保存。";
    return;
  }
  saving.value = true;
  error.value = "";
  outputError.value = "";
  try {
    const fileName = path.split("/").pop() || "eVideo-成片.mp4";
    await saveFile(new Blob([bytes], { type: "video/mp4" }), fileName);
  } catch (cause) {
    outputError.value = actionError(cause, "保存成片失败");
  } finally {
    saving.value = false;
  }
}

async function revealOutput() {
  if (!props.directory) return;
  if (!outputPath.value || outputStatus.value !== "ready") {
    outputError.value = "成片尚未通过文件与 SHA-256 校验，当前不能定位文件。";
    return;
  }
  outputError.value = "";
  try {
    await useWorkspaceFiles(props.directory).reveal(outputPath.value);
  } catch (cause) {
    outputError.value = actionError(cause, "定位成片失败");
  }
}

async function exportProjectZip() {
  if (!props.directory || exporting.value) return;
  exporting.value = true;
  error.value = "";
  try {
    const blob = await useWorkspaceFiles(props.directory).exportZip();
    const name = props.directory.split(/[\\/]/).filter(Boolean).pop() ?? "eVideo-project";
    await saveFile(blob, `${name}.zip`);
  } catch (cause) {
    error.value = actionError(cause, "导出项目 ZIP 失败");
  } finally {
    exporting.value = false;
  }
}

function clearOutputPreview() {
  if (outputObjectUrl) {
    URL.revokeObjectURL(outputObjectUrl);
    outputObjectUrl = "";
  }
  outputBytes = undefined;
  outputUrl.value = "";
  outputStatus.value = "idle";
  outputError.value = "";
}

function assetFor(assetId: string) {
  return projectAssets.value[assetId];
}

function assetName(assetId: string) {
  const path = assetFor(assetId)?.path;
  return path ? path.split("/").pop() || path : `素材 ${shortId(assetId)}`;
}

function assetLabel(asset: ProjectAssetInfo) {
  return `${asset.path.split("/").pop() || asset.path}${asset.origin === "derived" ? "（派生）" : ""}`;
}

function assetOriginLabel(assetId: string) {
  const origin = assetFor(assetId)?.origin;
  return origin === "derived" ? "派生素材" : origin === "original" ? "原始素材" : "";
}

function shortId(value: string) { return value.slice(0, 8); }
function formatTime(ms: number) {
  if (ms < 1000) return `${ms} ms`;
  const seconds = ms / 1000;
  return seconds < 60 ? `${seconds.toFixed(2)} 秒` : `${Math.floor(seconds / 60)} 分 ${(seconds % 60).toFixed(1)} 秒`;
}
function formatDate(value: number) { return new Date(value).toLocaleString(); }
type TagType = "success" | "warning" | "danger" | "info" | "primary";
function planTag(status: EditPlanView["status"]): TagType {
  if (status === "succeeded" || status === "approved") return "success";
  if (status === "failed" || status === "cancelled") return status === "cancelled" ? "info" : "danger";
  if (status === "rendering") return "primary";
  return "warning";
}
function planStatusLabel(status: EditPlanView["status"]) {
  return { draft: "草稿（待批准）", pendingApproval: "待批准", approved: "已批准", rendering: "渲染中", succeeded: "已完成", failed: "失败", cancelled: "已取消" }[status];
}
function jobTag(status: string): TagType {
  if (status === "succeeded") return "success";
  if (status === "failed" || status === "interrupted" || status === "cancelled") return status === "cancelled" ? "info" : "danger";
  if (status === "running" || status === "finalizing") return "primary";
  return "warning";
}
function jobStatusLabel(status: string) {
  return { queued: "排队中", running: "渲染中", interrupted: "已中断（需确认后重试）", finalizing: "验收登记中", succeeded: "渲染完成", failed: "渲染失败", cancelled: "已取消" }[status] ?? status;
}
function jobStatusHint(status: string) {
  return {
    queued: "排队中，等待本机渲染资源…",
    running: "正在本机 FFmpeg 渲染…",
    finalizing: "转码完成，正在验收输出并登记为项目素材…",
    interrupted: "上次渲染中断（应用退出或渲染线程异常），不会自动重跑；请确认后点击“重试渲染”。",
    failed: "渲染失败，不会自动重跑；请查看错误原因后点击“重试渲染”。",
    cancelled: "渲染已取消（终态），不会自动续跑。",
    succeeded: "渲染完成。",
  }[status] ?? status;
}
function errorHeadline(error: { code: string; message: string }) {
  const firstLine = (error.message.split(/\r?\n/)[0] ?? "").trim();
  const text = firstLine.length > 220 ? `${firstLine.slice(0, 220)}…` : firstLine;
  return `${error.code}：${text}`;
}
function errorDetail(error: { message?: string; details?: string }) {
  const raw = (error.details && error.details.trim()) || error.message || "";
  if (!raw) return "";
  return raw.length > 4000 ? `${raw.slice(0, 4000)}…` : raw;
}
</script>

<style scoped lang="scss">
.editPlan {
  margin-top: 4px;
  padding: 12px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--ui-radius);
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
}
.planLoading, .planError { color: var(--el-text-color-secondary); font-size: 12px; }
.planError { color: var(--el-color-danger); }
.planHeader, .renderHeader, .planActions { display: flex; align-items: center; gap: 8px; }
.planHeader, .renderHeader { justify-content: space-between; align-items: flex-start; }
.planTitle { min-width: 0; flex: 1; }
.planTitle h3 { margin: 2px 0 0; font-size: 14px; line-height: 1.45; word-break: break-word; }
.planEyebrow { color: var(--el-text-color-secondary); font-size: 11px; }
.planRequest { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
.planMeta { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 11px; }
.planHint { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 11px; line-height: 1.6; }
.planClips { display: grid; gap: 8px; margin: 10px 0 0; padding: 0; list-style: none; }
.planClip { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 8px; }
.clipOrder { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color-light); color: var(--el-text-color-secondary); font-size: 11px; }
.clipBody { display: grid; gap: 3px; min-width: 0; font-size: 12px; }
.clipName { font-size: 13px; word-break: break-all; }
.clipPath { color: var(--el-text-color-secondary); font-size: 11px; word-break: break-all; }
.clipBody span { color: var(--el-text-color-regular); line-height: 1.6; }
.clipDisabled { opacity: 0.55; }
.editForm { display: grid; gap: 8px; margin-top: 8px; }
.editRow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.editField { display: grid; gap: 3px; color: var(--el-text-color-secondary); font-size: 11px; }
.renderState { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--el-border-color); }
.renderHint { margin: 6px 0 0; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; }
.errorDetail { margin: 4px 0 0; color: var(--el-text-color-secondary); font-size: 11px; }
.errorDetail pre { max-height: 160px; overflow: auto; margin: 4px 0 0; padding: 6px; border-radius: 4px; background: var(--el-fill-color-light); font-size: 10px; white-space: pre-wrap; word-break: break-all; }
.renderOutput { margin: 6px 0 0; color: var(--el-text-color-regular); font-size: 12px; }
.renderSuccess { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--el-border-color); display: grid; gap: 6px; }
.outputPath { margin: 0; color: var(--el-text-color-regular); font-size: 11px; word-break: break-all; font-family: ui-monospace, monospace; }
.outputPlayer { width: 100%; overflow: hidden; border-radius: 6px; background: #000; }
.outputActions { display: flex; flex-wrap: wrap; gap: 8px; }
.outputActions .el-button { margin: 0; }
.planActions { justify-content: flex-end; margin-top: 12px; flex-wrap: wrap; }
.planActions .el-button { margin: 0; }
</style>
