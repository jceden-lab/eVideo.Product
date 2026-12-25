<template>
  <section class="editPlan" data-tour="edit-plan-card" aria-label="剪辑计划">
    <div v-if="!plan && loading" class="planLoading" role="status">正在读取剪辑计划…</div>
    <div v-else-if="!plan && error" class="planError" role="alert">{{ error }}</div>
    <div v-else-if="!plan" class="planLoading" role="status">正在等待剪辑计划…</div>
    <template v-else-if="plan">
      <header class="planHeader">
        <div class="planTitle">
          <span class="planEyebrow">剪辑计划</span>
          <el-input v-if="editing" v-model="draftTitle" aria-label="剪辑计划标题" maxlength="200" />
          <h3 v-else>{{ plan.title }}</h3>
        </div>
        <el-tag :type="planTag(plan.status)" size="small">{{ planStatusLabel(plan.status) }}</el-tag>
      </header>
      <p v-if="plan.request && !editing" class="planRequest">{{ plan.request }}</p>
      <p v-if="!editing" class="planMeta">{{ planSummary }}</p>
      <p v-if="!editing && (plan.status === 'draft' || plan.status === 'pendingApproval')" class="planHint">
        确认并批准前不会开始生成成片，也不会修改项目素材。批准后可点击“开始生成成片”。
      </p>

      <template v-if="editing">
        <div class="editForm">
          <div class="editRow">
            <label class="editField">输出画幅
              <el-select v-model="draftOutputPreset" size="small" aria-label="输出画幅">
                <el-option v-for="preset in outputPresets" :key="preset.value" :label="outputPresetLabel(preset)" :value="preset.value" />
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
                <div class="clipTop">
                  <video v-if="clipPreviewUrls[clip.assetId]" class="clipThumb" :src="clipPreviewUrls[clip.assetId]" muted playsinline preload="metadata" @loadedmetadata="seekClipThumb($event, clipDraftStartMs(clip))" />
                  <div class="clipInfo">
                    <el-select v-model="clip.assetId" size="small" placeholder="选择视频素材" aria-label="片段素材">
                      <el-option v-for="asset in videoAssets" :key="asset.id" :label="assetLabel(asset)" :value="asset.id" />
                    </el-select>
                    <div class="editRow">
                      <label class="editField">开始（秒）
                        <el-input-number v-model="clip.sourceStartSeconds" size="small" :min="0" :max="clipMaxSeconds(clip.assetId)" :step="0.1" :precision="3" controls-position="right" />
                      </label>
                      <label class="editField">结束（秒）
                        <el-input-number v-model="clip.sourceEndSeconds" size="small" :min="0.001" :max="clipMaxSeconds(clip.assetId)" :step="0.1" :precision="3" controls-position="right" />
                      </label>
                      <el-checkbox v-model="clip.enabled">参与成片</el-checkbox>
                    </div>
                    <span class="clipRange">本段时长 {{ formatTime(clipDraftDurationMs(clip)) }}</span>
                  </div>
                </div>
                <div class="editRow">
                  <el-button size="small" :disabled="index === 0" @click="moveClip(index, -1)">上移</el-button>
                  <el-button size="small" :disabled="index === draftClips.length - 1" @click="moveClip(index, 1)">下移</el-button>
                  <el-button size="small" :disabled="draftClips.length <= 1" @click="removeClip(index)">删除</el-button>
                  <el-button v-if="clipPreviewUrls[clip.assetId]" size="small" @click="openClipPreview(clip.assetId, clipDraftStartMs(clip), clipDraftEndMs(clip))">预览片段</el-button>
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
          <p class="planHint">修改会重新计算片段顺序和成片时长；保存后仍需确认并批准，批准前不会生成成片。</p>
        </div>
      </template>

      <template v-else>
        <ol class="planClips" data-tour="edit-clips">
          <li v-for="clip in plan.clips" :key="clip.clipId" class="planClip" :class="{ clipDisabled: !clip.enabled }">
            <span class="clipOrder" aria-hidden="true">{{ clip.order }}</span>
            <div class="clipBody">
              <div class="clipTop">
                <video v-if="clipPreviewUrls[clip.assetId]" class="clipThumb" :src="clipPreviewUrls[clip.assetId]" muted playsinline preload="metadata" @loadedmetadata="seekClipThumb($event, clip.sourceStartMs)" />
                <div class="clipInfo">
                  <strong class="clipName">{{ assetName(clip.assetId) }}</strong>
                  <span class="clipRange">裁剪 {{ formatTime(clip.sourceStartMs) }} → {{ formatTime(clip.sourceEndMs) }}（时长 {{ formatTime(clip.durationMs) }}）</span>
                  <span v-if="clip.enabled">成片位置 {{ formatTime(clip.timelineStartMs) }} → {{ formatTime(clip.timelineStartMs + clip.durationMs) }}</span>
                  <span v-else>已停用，不参与成片</span>
                  <el-tag v-if="assetFor(clip.assetId)" size="small" effect="plain" :type="assetFor(clip.assetId)!.origin === 'derived' ? 'warning' : 'info'">{{ assetOriginLabel(clip.assetId) }}</el-tag>
                </div>
                <el-button v-if="clipPreviewUrls[clip.assetId]" size="small" @click="openClipPreview(clip.assetId, clip.sourceStartMs, clip.sourceEndMs)">预览</el-button>
              </div>
            </div>
          </li>
        </ol>
      </template>

      <div v-if="clipPreviewState" class="clipPreview" role="region" :aria-label="`片段预览：${clipPreviewState.name}`">
        <div class="renderHeader">
          <strong>片段预览 · {{ clipPreviewState.name }}</strong>
          <el-button text size="small" @click="stopClipPreview">关闭预览</el-button>
        </div>
        <video ref="clipPreviewVideo" class="clipPreviewVideo" :src="clipPreviewState.url" controls playsinline preload="metadata" @loadedmetadata="startClipPreviewPlayback" @timeupdate="limitClipPreviewPlayback" />
        <p class="planMeta">预览区间 {{ formatTime(clipPreviewState.startMs) }} → {{ formatTime(clipPreviewState.endMs) }}</p>
      </div>

      <div v-if="!editing" class="planMeta">
        <span v-if="plan.approval">已批准 · {{ formatDate(plan.approval.approvedAt) }}</span>
        <span v-else>尚未确认</span>
      </div>
      <p v-if="!editing && (plan.status === 'draft' || plan.status === 'pendingApproval')" class="planHint">
        可以在对话中让 AI 调整片段，或点击“修改片段”调整顺序、裁剪区间和输出规格；批准后不能直接修改，需要重新提交剪辑需求。
      </p>
      <p v-if="!editing && plan.status === 'cancelled'" class="planHint">
        已取消的剪辑计划不可恢复；如需继续，请在对话中重新提交剪辑需求。
      </p>

      <div v-if="plan.renderJob && plan.renderJob.status !== 'succeeded'" class="renderState" data-tour="edit-output">
        <div class="renderHeader">
          <strong>成片生成</strong>
          <el-tag size="small" :type="jobTag(plan.renderJob.status)">{{ jobStatusLabel(plan.renderJob.status) }}</el-tag>
        </div>
        <template v-if="plan.renderJob.status === 'queued' || plan.renderJob.status === 'running'">
          <el-progress :percentage="progressPercent" :strokeWidth="6" />
          <p class="renderHint" role="status">{{ jobStatusHint(plan.renderJob.status) }}（{{ progressPercent }}%）</p>
        </template>
        <p v-else class="renderHint" role="status">{{ jobStatusHint(plan.renderJob.status) }}</p>
        <p v-if="plan.renderJob.error" class="planError" role="alert">{{ errorHeadline(plan.renderJob.error) }}</p>
      </div>
      <p v-if="plan.lastError && !plan.renderJob?.error" class="planError" role="alert">
        上次生成未完成：{{ errorHeadline(plan.lastError) }}
      </p>

      <div v-if="plan.status === 'succeeded' || plan.renderJob?.status === 'succeeded'" class="renderSuccess" data-tour="edit-output">
        <div class="renderHeader">
          <strong>成片已生成</strong>
          <el-tag v-if="outputAsset" size="small" type="success">已保存为项目素材</el-tag>
          <el-tag v-else-if="outputResolution.state === 'error'" size="small" type="warning">成片暂不可用</el-tag>
        </div>
        <p class="renderOutput">
          <template v-if="plan.renderJob?.output.width">{{ plan.renderJob.output.width }}×{{ plan.renderJob.output.height }} · {{ plan.renderJob.output.fps }} fps · </template>
          {{ formatTime(plan.renderJob?.output.durationMs ?? plan.totalDurationMs) }}
          <template v-if="plan.renderJob?.output.hasAudio"> · 含音频</template>
        </p>
        <div v-if="outputUrl" class="outputPlayer">
          <videoPlayer :src="outputUrl" :label="`成片预览 · ${plan.title}`" />
        </div>
        <p v-else-if="outputPath && outputStatus !== 'error'" class="planLoading" role="status">正在检查成片文件…</p>
        <p v-if="outputError" class="planError" role="alert">{{ outputError }}</p>
        <div class="outputActions">
          <el-button size="small" :loading="saving" :disabled="outputStatus !== 'ready' || saving" @click="saveOutput">保存成片…</el-button>
          <el-button size="small" :disabled="outputStatus !== 'ready'" @click="revealOutput">在文件夹中定位</el-button>
          <el-button size="small" :loading="exporting" @click="exportProjectZip">导出项目</el-button>
        </div>
        <p class="planMeta">成片会随项目保存，并包含在导出的项目文件中。</p>
      </div>

      <p v-if="error" class="planError" role="alert">{{ error }}</p>
      <footer class="planActions" data-tour="edit-actions">
        <template v-if="editing">
          <el-button :disabled="savingEdit" @click="cancelEdit">取消修改</el-button>
          <el-button type="primary" :loading="savingEdit" @click="saveEdits">保存修改</el-button>
        </template>
        <template v-else>
          <el-button v-if="plan.status === 'draft' || plan.status === 'pendingApproval'" :disabled="busy" @click="startEdit">修改片段</el-button>
          <el-button v-if="plan.status === 'draft' || plan.status === 'pendingApproval'" type="primary" :loading="busy" @click="approve">确认并批准</el-button>
          <el-button v-if="plan.status === 'approved'" type="primary" :loading="busy" @click="startRender">开始生成成片</el-button>
          <el-button v-if="plan.renderJob && (plan.renderJob.status === 'queued' || plan.renderJob.status === 'running')" :loading="busy" @click="cancelRender">取消生成</el-button>
          <el-button v-if="plan.renderJob && (plan.renderJob.status === 'interrupted' || plan.renderJob.status === 'failed' || plan.renderJob.status === 'finalizing')" :loading="busy" @click="retryRender">
            {{ plan.renderJob.status === "finalizing" ? "重试保存" : "重试生成" }}
          </el-button>
          <el-button text size="small" :loading="loading" :disabled="busy" @click="load()">刷新</el-button>
        </template>
      </footer>

      <details class="planDiagnostics">
        <summary>技术信息（排查用）</summary>
        <dl>
          <dt>计划编号</dt><dd>{{ plan.id }}</dd>
          <dt>内部修订号</dt><dd>{{ plan.revision }}</dd>
          <template v-if="plan.approval">
            <dt>批准时的内部修订号</dt><dd>{{ plan.approval.revision }}</dd>
            <dt>批准时间</dt><dd>{{ formatDate(plan.approval.approvedAt) }}</dd>
            <dt>输入快照</dt><dd>{{ plan.approval.inputs.length }} 个</dd>
          </template>
          <template v-if="plan.inputProjectRevision"><dt>批准时工程修订号</dt><dd>{{ plan.inputProjectRevision }}</dd></template>
          <template v-if="plan.renderJob">
            <dt>生成任务编号</dt><dd>{{ plan.renderJob.renderJobId }}</dd>
            <dt>生成任务状态</dt><dd>{{ plan.renderJob.status }}</dd>
          </template>
          <template v-if="plan.outputAssetId"><dt>成片素材编号</dt><dd>{{ plan.outputAssetId }}</dd></template>
          <template v-if="outputPath"><dt>成片路径</dt><dd>{{ outputPath }}</dd></template>
          <template v-if="outputAsset?.derivedFrom?.length"><dt>成片来源素材</dt><dd>{{ outputAsset.derivedFrom.join("、") }}</dd></template>
        </dl>
        <p v-if="renderErrorDetail" class="diagnosticError"><strong>错误详情</strong><pre>{{ renderErrorDetail }}</pre></p>
        <ol class="diagnosticClips">
          <li v-for="clip in plan.clips" :key="clip.clipId">片段 {{ clip.order }} · {{ clip.clipId }} · {{ clip.assetId }} · {{ clip.sourceStartMs }}–{{ clip.sourceEndMs }} ms</li>
        </ol>
      </details>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { AgentToolCall } from "@toonflow/server/agent/types";
import { translate } from "@toonflow/i18n/vue";
import videoPlayer from "@/components/videoPlayer.vue";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import saveFile from "@/lib/saveFile";
import { getProjectState } from "@/lib/projectModel";
import { userFacingError } from "@/lib/userFacingError";
import { notifyTourAnchor } from "@/lib/tour";
import {
  editOutputReadError,
  isEditOutputSucceeded,
  isSafeProjectRelativePath,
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
type DraftClip = { clipId?: string; assetId: string; sourceStartSeconds: number | undefined; sourceEndSeconds: number | undefined; enabled: boolean };
type ClipPreviewState = { assetId: string; url: string; startMs: number; endMs: number; name: string };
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
const clipPreviewUrls = ref<Record<string, string>>({});
const clipPreviewState = ref<ClipPreviewState>();
const clipPreviewVideo = ref<HTMLVideoElement>();
let clipPreviewReleases: (() => void)[] = [];
let clipPreviewToken = 0;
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
const planSummary = computed(() => {
  const current = plan.value;
  if (!current) return "";
  const enabled = current.clips.filter(clip => clip.enabled).length;
  return translate("共 {0} 个片段，其中 {1} 个参与成片 · 输出 {2} · {3} fps", [
    current.clips.length, enabled, outputPresetLabel(current.output), current.output.fps,
  ]);
});
const renderErrorDetail = computed(() => {
  const failure = plan.value?.renderJob?.error ?? plan.value?.lastError;
  if (!failure) return "";
  const raw = (failure.details && failure.details.trim()) || failure.message || "";
  return `${failure.code}${raw ? `\n${raw}` : ""}`;
});

watch(planId, () => {
  editing.value = false;
  outputLoadToken++;
  stopClipPreview();
  releaseClipPreviews();
  clearOutputPreview();
  plan.value = undefined;
  projectAssets.value = {};
  void load();
}, { immediate: true });
watch(() => plan.value?.status, () => schedulePoll());
watch(() => plan.value?.renderJob?.status, () => schedulePoll());
watch([outputKey, outputRefresh], () => { void prepareOutput(); }, { immediate: true });
watch([plan, projectAssets], () => { void prepareClipPreviews(); }, { immediate: true });
// 剪辑卡出现时提示导览宿主：edit campaign 的页面锚点已就绪。
onMounted(() => notifyTourAnchor("edit"));
onBeforeUnmount(() => {
  if (pollTimer) clearTimeout(pollTimer);
  clipPreviewToken++;
  stopClipPreview();
  releaseClipPreviews();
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
    error.value = actionError(cause, translate("读取剪辑计划失败"));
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

async function prepareClipPreviews() {
  const token = ++clipPreviewToken;
  releaseClipPreviews();
  const directory = props.directory;
  if (!directory) return;
  const assets = Object.values(projectAssets.value).filter(asset => asset.kind === "video" && isSafeProjectRelativePath(asset.path));
  if (!assets.length) return;
  const files = useWorkspaceFiles(directory);
  for (const asset of assets) {
    const preview = files.acquireUrl(asset.path, asset.mimeType || "video/mp4");
    clipPreviewReleases.push(preview.release);
    try {
      const url = await preview.url;
      if (token !== clipPreviewToken) return;
      clipPreviewUrls.value = { ...clipPreviewUrls.value, [asset.id]: url };
    } catch {
      // 素材缺失或读取失败时不影响编辑；主界面只显示文件名和明确的错误。
    }
  }
}

function releaseClipPreviews() {
  for (const release of clipPreviewReleases) release();
  clipPreviewReleases = [];
  clipPreviewUrls.value = {};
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
  return userFacingError(cause, fallback);
}

async function run(action: () => Promise<void>, fallback = translate("操作失败")) {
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
  return run(async () => { await approveEditPlan(props.directory!, current.id, current.revision); }, translate("批准剪辑计划失败"));
}

function startRender() {
  if (!plan.value || !props.directory) return;
  const current = plan.value;
  return run(async () => { await startEditRender(props.directory!, current.id); }, translate("启动成片生成失败"));
}

function cancelRender() {
  if (!plan.value?.renderJob || !props.directory) return;
  const jobId = plan.value.renderJob.renderJobId;
  return run(async () => { await cancelEditRender(props.directory!, jobId); }, translate("取消成片生成失败"));
}

function retryRender() {
  if (!plan.value?.renderJob || !props.directory) return;
  const jobId = plan.value.renderJob.renderJobId;
  return run(async () => { await retryEditRender(props.directory!, jobId); }, translate("重试成片生成失败"));
}

function startEdit() {
  if (!plan.value) return;
  draftTitle.value = plan.value.title;
  draftOutputPreset.value = `${plan.value.output.width}x${plan.value.output.height}`;
  draftFps.value = plan.value.output.fps;
  draftClips.value = plan.value.clips.map(clip => ({
    clipId: clip.clipId,
    assetId: clip.assetId,
    sourceStartSeconds: clip.sourceStartMs / 1000,
    sourceEndSeconds: clip.sourceEndMs / 1000,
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
    sourceStartSeconds: 0,
    sourceEndSeconds: (durationMs ? Math.min(durationMs, 1000) : 1000) / 1000,
    enabled: true,
  }];
  draftAddAssetId.value = "";
}

function clipDraftStartMs(clip: DraftClip) {
  return Math.round((clip.sourceStartSeconds ?? 0) * 1000);
}

function clipDraftEndMs(clip: DraftClip) {
  return Math.round((clip.sourceEndSeconds ?? 0) * 1000);
}

function clipDraftDurationMs(clip: DraftClip) {
  return Math.max(0, clipDraftEndMs(clip) - clipDraftStartMs(clip));
}

function assetDurationMs(assetId: string) {
  return plan.value?.approval?.inputs.find(item => item.assetId === assetId)?.durationMs;
}

function clipMaxSeconds(assetId: string) {
  const durationMs = assetDurationMs(assetId);
  return durationMs ? Math.max(0.001, durationMs / 1000) : undefined;
}

async function saveEdits() {
  if (!plan.value || !props.directory || savingEdit.value) return;
  const title = draftTitle.value.trim();
  if (!title) {
    error.value = translate("剪辑计划标题不能为空");
    return;
  }
  if (!draftClips.value.length) {
    error.value = translate("至少保留一个片段");
    return;
  }
  const clips: EditClipUpdate[] = [];
  for (const [index, clip] of draftClips.value.entries()) {
    if (!clip.assetId) {
      error.value = translate("第 {0} 段尚未选择素材", [index + 1]);
      return;
    }
    const startSeconds = clip.sourceStartSeconds;
    const endSeconds = clip.sourceEndSeconds;
    if (typeof startSeconds !== "number" || typeof endSeconds !== "number" || !Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds) {
      error.value = translate("第 {0} 段裁剪区间无效：开始时间须不小于 0，且小于结束时间。", [index + 1]);
      return;
    }
    const start = Math.round(startSeconds * 1000);
    const end = Math.round(endSeconds * 1000);
    if (end <= start) {
      error.value = translate("第 {0} 段裁剪区间无效：开始时间须不小于 0，且小于结束时间。", [index + 1]);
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
    error.value = actionError(cause, translate("保存剪辑计划修改失败"));
  } finally {
    savingEdit.value = false;
  }
}

async function saveOutput() {
  if (!props.directory || saving.value) return;
  const path = outputPath.value;
  const bytes = outputBytes;
  if (!path || outputStatus.value !== "ready" || !bytes) {
    outputError.value = translate("成片尚未通过文件完整性检查，当前不能保存。");
    return;
  }
  saving.value = true;
  error.value = "";
  outputError.value = "";
  try {
    const fileName = path.split("/").pop() || "eVideo-成片.mp4";
    await saveFile(new Blob([bytes], { type: "video/mp4" }), fileName);
  } catch (cause) {
    outputError.value = actionError(cause, translate("保存成片失败"));
  } finally {
    saving.value = false;
  }
}

async function revealOutput() {
  if (!props.directory) return;
  if (!outputPath.value || outputStatus.value !== "ready") {
    outputError.value = translate("成片尚未通过文件完整性检查，当前不能定位文件。");
    return;
  }
  outputError.value = "";
  try {
    await useWorkspaceFiles(props.directory).reveal(outputPath.value);
  } catch (cause) {
    outputError.value = actionError(cause, translate("定位成片失败"));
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
    error.value = actionError(cause, translate("导出项目失败"));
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
  const asset = assetFor(assetId);
  const file = asset?.path.split("/").pop() || "";
  const stem = file.replace(/\.[^.]+$/, "");
  if (!file || /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,})$/i.test(stem)) return translate("未知视频素材");
  return file;
}

function assetLabel(asset: ProjectAssetInfo) {
  const name = asset.path.split("/").pop() || asset.path;
  return asset.origin === "derived" ? translate("{0}（派生）", [name]) : name;
}

function assetOriginLabel(assetId: string) {
  const origin = assetFor(assetId)?.origin;
  return origin === "derived" ? translate("派生素材") : origin === "original" ? translate("原始素材") : "";
}

function formatTime(ms: number) {
  const total = Math.max(0, ms) / 1000;
  if (total < 60) return translate("{0} 秒", [String(Math.round(total * 100) / 100)]);
  const minutes = Math.floor(total / 60);
  const seconds = Math.round((total % 60) * 10) / 10;
  return translate("{0} 分 {1} 秒", [minutes, seconds]);
}

function formatDate(value: number) { return new Date(value).toLocaleString(); }

function outputPresetLabel(preset: { value?: string; width: number; height: number; label?: string }) {
  const labels: Record<string, string> = {
    "1920x1080": translate("1920×1080（横屏 16:9）"),
    "1280x720": translate("1280×720（横屏 16:9）"),
    "1080x1920": translate("1080×1920（竖屏 9:16）"),
    "720x1280": translate("720×1280（竖屏 9:16）"),
    "1080x1080": translate("1080×1080（方形 1:1）"),
  };
  const key = preset.value ?? `${preset.width}x${preset.height}`;
  return labels[key] ?? `${preset.width}×${preset.height}`;
}

type TagType = "success" | "warning" | "danger" | "info" | "primary";
function planTag(status: EditPlanView["status"]): TagType {
  if (status === "succeeded" || status === "approved") return "success";
  if (status === "failed" || status === "cancelled") return status === "cancelled" ? "info" : "danger";
  if (status === "rendering") return "primary";
  return "warning";
}
function planStatusLabel(status: EditPlanView["status"]) {
  return {
    draft: translate("草稿（待批准）"), pendingApproval: translate("待批准"), approved: translate("已批准"), rendering: translate("生成中"),
    succeeded: translate("已完成"), failed: translate("生成失败"), cancelled: translate("已取消"),
  }[status];
}
function jobTag(status: string): TagType {
  if (status === "succeeded") return "success";
  if (status === "failed" || status === "interrupted" || status === "cancelled") return status === "cancelled" ? "info" : "danger";
  if (status === "running" || status === "finalizing") return "primary";
  return "warning";
}
function jobStatusLabel(status: string) {
  return {
    queued: translate("排队中"), running: translate("生成中"), interrupted: translate("已中断（可重试）"), finalizing: translate("正在保存成片"),
    succeeded: translate("生成完成"), failed: translate("生成失败"), cancelled: translate("已取消"),
  }[status] ?? status;
}
function jobStatusHint(status: string) {
  return {
    queued: translate("排队中，等待开始生成成片…"),
    running: translate("正在生成成片…"),
    finalizing: translate("成片已生成，正在检查和保存…"),
    interrupted: translate("上次生成被中断，不会自动重跑；请确认后点击“重试生成”。"),
    failed: translate("成片生成失败，不会自动重跑；请查看原因后点击“重试生成”。"),
    cancelled: translate("成片生成已取消，不会自动继续。"),
    succeeded: translate("成片已生成。"),
  }[status] ?? status;
}
function errorHeadline(failure: { code: string; message: string }) {
  const messages: Record<string, string> = {
    EDIT_RENDER_TIMEOUT: translate("生成成片超时，已停止。可以重试。"),
    EDIT_RENDER_INTERRUPTED: translate("上次生成被意外中断，可以重试。"),
    EDIT_RENDER_CANCELLED: translate("成片生成已取消。"),
    EDIT_FFMPEG_CAPABILITY_MISSING: translate("当前环境缺少视频处理能力，无法生成成片。"),
    EDIT_FFMPEG_VERSION_UNSUPPORTED: translate("当前视频处理组件版本不受支持，无法生成成片。"),
    EDIT_FFMPEG_SOURCE_UNTRUSTED: translate("视频处理组件未通过安全校验，无法生成成片。"),
    EDIT_MEDIA_UNSUPPORTED: translate("有素材格式暂不支持，请更换素材后重试。"),
    EDIT_MEDIA_NOT_FOUND: translate("有素材文件不存在，请检查素材后重试。"),
    EDIT_MEDIA_NO_VIDEO: translate("有素材没有可用的视频画面，请更换素材后重试。"),
    EDIT_MEDIA_DURATION_INVALID: translate("有素材时长无效，请更换素材后重试。"),
    EDIT_PLAN_INPUT_CHANGED: translate("素材在批准后发生变化，请重新确认并批准。"),
    EDIT_PLAN_APPROVAL_INVALID: translate("计划内容与批准记录不一致，请重新确认并批准。"),
    EDIT_PLAN_CHANGED: translate("计划在生成前发生变化，请重新确认并批准。"),
    EDIT_OUTPUT_EXISTS: translate("输出位置已有不同内容，系统没有覆盖；请重试或联系支持。"),
    EDIT_OUTPUT_PUBLISH_FAILED: translate("成片保存失败，请检查磁盘空间和文件权限后重试。"),
    EDIT_PLAN_EMPTY: translate("没有参与成片的片段，请至少启用一个片段。"),
    EDIT_PLAN_RANGE_OUT_OF_BOUNDS: translate("裁剪区间超出素材时长，请调整后重试。"),
    EDIT_COMPILE_RANGE_INVALID: translate("裁剪区间无效，请调整后重试。"),
    EDIT_RENDER_STAGING_EXISTS: translate("上次生成留下的临时文件仍在，请重试或重新确认计划。"),
  };
  if (messages[failure.code]) return messages[failure.code]!;
  const firstLine = (failure.message.split(/\r?\n/)[0] ?? "").trim();
  return firstLine ? (firstLine.length > 220 ? `${firstLine.slice(0, 220)}…` : firstLine) : translate("生成成片失败，请重试。");
}

function seekClipThumb(event: Event, startMs: number) {
  const video = event.target as HTMLVideoElement;
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  video.currentTime = Math.min(Math.max(startMs / 1000, 0), Math.max(0, duration - 0.05));
}

async function openClipPreview(assetId: string, startMs: number, endMs: number) {
  const url = clipPreviewUrls.value[assetId];
  if (!url) return;
  clipPreviewState.value = {
    assetId,
    url,
    startMs: Math.max(0, startMs),
    endMs: Math.max(startMs + 1, endMs),
    name: assetName(assetId),
  };
  await nextTick();
  const video = clipPreviewVideo.value;
  if (video) {
    const duration = Number.isFinite(video.duration) ? video.duration : undefined;
    video.currentTime = Math.min(clipPreviewState.value.startMs / 1000, Math.max(0, (duration ?? clipPreviewState.value.endMs / 1000) - 0.05));
  }
}

function startClipPreviewPlayback() {
  const video = clipPreviewVideo.value;
  const state = clipPreviewState.value;
  if (!video || !state) return;
  const duration = Number.isFinite(video.duration) ? video.duration : undefined;
  video.currentTime = Math.min(state.startMs / 1000, Math.max(0, (duration ?? state.endMs / 1000) - 0.05));
  void video.play().catch(() => undefined);
}

function limitClipPreviewPlayback() {
  const video = clipPreviewVideo.value;
  const state = clipPreviewState.value;
  if (!video || !state) return;
  if (video.currentTime >= state.endMs / 1000) {
    video.pause();
    video.currentTime = state.startMs / 1000;
  }
}

function stopClipPreview() {
  const video = clipPreviewVideo.value;
  if (video) video.pause();
  clipPreviewState.value = undefined;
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
.planClips { display: grid; gap: 10px; margin: 10px 0 0; padding: 0; list-style: none; }
.planClip { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 8px; }
.clipOrder { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color-light); color: var(--el-text-color-secondary); font-size: 11px; }
.clipBody { display: grid; gap: 6px; min-width: 0; font-size: 12px; }
.clipTop { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.clipThumb { flex: none; width: 104px; height: 59px; object-fit: cover; border-radius: 6px; background: #000; }
.clipInfo { display: grid; gap: 4px; min-width: 0; flex: 1; }
.clipName { font-size: 13px; word-break: break-all; }
.clipRange { color: var(--el-text-color-regular); line-height: 1.6; }
.clipDisabled { opacity: 0.55; }
.editForm { display: grid; gap: 8px; margin-top: 8px; }
.editRow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.editField { display: grid; gap: 3px; color: var(--el-text-color-secondary); font-size: 11px; }
.clipPreview { margin-top: 10px; padding: 10px; border: 1px solid var(--el-border-color-lighter); border-radius: var(--ui-radius); background: var(--el-fill-color-lighter); }
.clipPreviewVideo { display: block; width: 100%; max-height: 280px; margin-top: 6px; border-radius: 6px; background: #000; }
.renderState { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--el-border-color); }
.renderHint { margin: 6px 0 0; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.6; }
.renderOutput { margin: 6px 0 0; color: var(--el-text-color-regular); font-size: 12px; }
.renderSuccess { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--el-border-color); display: grid; gap: 6px; }
.outputPlayer { width: 100%; overflow: hidden; border-radius: 6px; background: #000; }
.outputActions { display: flex; flex-wrap: wrap; gap: 8px; }
.outputActions .el-button { margin: 0; }
.planActions { justify-content: flex-end; margin-top: 12px; flex-wrap: wrap; }
.planActions .el-button { margin: 0; }
.planDiagnostics { margin-top: 12px; color: var(--el-text-color-secondary); font-size: 11px; }
.planDiagnostics summary { width: fit-content; cursor: pointer; }
.planDiagnostics dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 2px 8px; margin: 6px 0 0; }
.planDiagnostics dt { color: var(--el-text-color-secondary); }
.planDiagnostics dd { margin: 0; overflow-wrap: anywhere; }
.diagnosticError { margin: 8px 0 0; }
.diagnosticError pre { max-height: 160px; overflow: auto; margin: 4px 0 0; padding: 6px; border-radius: 4px; background: var(--el-fill-color-light); font-size: 10px; white-space: pre-wrap; word-break: break-all; }
.diagnosticClips { display: grid; gap: 4px; margin: 8px 0 0; padding-left: 18px; }
.diagnosticClips li { display: grid; gap: 2px; overflow-wrap: anywhere; }
@media (max-width: 560px) {
  .clipTop { flex-wrap: wrap; }
  .clipThumb { width: 100%; height: auto; aspect-ratio: 16 / 9; }
}
</style>
