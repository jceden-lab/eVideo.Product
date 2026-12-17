<template>
  <section class="klingTest" aria-labelledby="klingTestTitle">
    <header>
      <div>
        <h3 id="klingTestTitle">Kling Video 任务测试</h3>
        <p>真实请求只在确认后提交；任务记录和查询不包含 API Key。</p>
      </div>
      <el-tag v-if="record" :type="stateType(activeState)" effect="plain">{{ stateLabel(activeState) }}</el-tag>
    </header>

    <el-alert v-if="!models.length" title="请先保存一个带 API Key 的 Kling 模型连接。" type="info" :closable="false" showIcon />
    <el-alert v-if="!projectOptions.length" title="请先打开或新建一个本地项目，再运行视频测试。" type="warning" :closable="false" showIcon />
    <el-alert v-if="error" :title="error" type="error" :closable="false" showIcon />

    <div v-if="models.length && projectOptions.length" class="testGrid">
      <div class="controls">
        <div class="pair">
          <label>模型连接
            <select v-model="providerId" :disabled="busy">
              <option v-for="item in models" :key="optionKey(item)" :value="optionKey(item)">{{ item.connectionName }} · {{ item.modelLabel }} · {{ item.keyStatus === 'stored' ? '密钥已保护' : item.keyStatus === 'unavailable' ? '密钥需重设' : '未设置密钥' }}</option>
            </select>
          </label>
          <label>项目
            <select v-model="directory" :disabled="busy">
              <option v-for="project in projectOptions" :key="project.directory" :value="project.directory">{{ project.name }}</option>
            </select>
          </label>
        </div>
        <label>提示词
          <textarea v-model="prompt" rows="6" :maxlength="promptMaxLength" :disabled="busy" placeholder="描述画面、事件顺序和声音；图片参考会依次对应 @image_1、@image_2…"></textarea>
        </label>
        <small v-if="supportsReferenceImages || supportsReferenceVideos">参考图片会写入当前项目的 assets/klingInput；公开视频 URL 只提交给 Kling，不由本机下载。</small>

        <div class="referenceGrid">
          <div>
            <span>首帧</span>
            <el-button :icon="IconPhotoPlus" :disabled="busy" @click="firstFrameInput?.click()">选择</el-button>
            <small v-if="firstFrame">{{ firstFrame.name }}</small>
            <el-button v-if="firstFrame" text :icon="IconX" aria-label="移除首帧" :disabled="busy" @click="firstFrame = undefined" />
          </div>
          <div>
            <span>尾帧</span>
            <el-button :icon="IconPhotoPlus" :disabled="busy" @click="lastFrameInput?.click()">选择</el-button>
            <small v-if="lastFrame">{{ lastFrame.name }}</small>
            <el-button v-if="lastFrame" text :icon="IconX" aria-label="移除尾帧" :disabled="busy" @click="lastFrame = undefined" />
          </div>
          <div v-if="supportsReferenceImages">
            <span>参考图</span>
            <el-button :icon="IconPhotoPlus" :disabled="busy" @click="referenceInput?.click()">添加</el-button>
            <small>{{ imageCount }} / 10</small>
            <el-button v-if="references.length" text :icon="IconX" aria-label="清空参考图" :disabled="busy" @click="references = []" />
          </div>
        </div>
        <input ref="firstFrameInput" type="file" accept="image/png,image/jpeg" hidden @change="pickFirstFrame" />
        <input ref="lastFrameInput" type="file" accept="image/png,image/jpeg" hidden @change="pickLastFrame" />
        <input v-if="supportsReferenceImages" ref="referenceInput" type="file" accept="image/png,image/jpeg" multiple hidden @change="pickReferences" />

        <div class="pair">
          <label>分辨率
            <select v-model="resolution" :disabled="busy">
              <option v-for="value in resolutionOptions" :key="value" :value="value">{{ value }}</option>
            </select>
          </label>
          <label>时长（秒）
            <input v-model.number="duration" type="number" :min="durationMin" :max="durationMax" step="1" :disabled="busy" />
          </label>
          <label>画面比例
            <select v-model="ratio" :disabled="busy">
              <option v-for="value in ratioOptions" :key="value" :value="value">{{ value === "adaptive" ? "自适应" : value }}</option>
            </select>
          </label>
        </div>
        <div class="pair">
          <label v-if="supportsDynamicRange">动态范围
            <select v-model="dynamicRange" :disabled="busy">
              <option v-for="value in dynamicRangeOptions" :key="value" :value="value">{{ value.toUpperCase() }}</option>
            </select>
          </label>
          <label v-if="supportsAudio">声音
            <select v-model="audioMode" :disabled="busy">
              <option v-for="value in audioModeOptions" :key="value" :value="value">{{ audioModeLabel(value) }}</option>
            </select>
          </label>
          <label class="check"><input v-model="watermark" type="checkbox" :disabled="busy" />同时生成水印版本</label>
        </div>
        <label class="check">
          <input v-model="billingConfirmed" type="checkbox" :disabled="busy" />
          已在 Kling 控制台核对本次计费信息并接受可能产生的费用
        </label>
        <label v-if="supportsReferenceVideos">参考视频 URL（每行一个，最多 5 个）
          <textarea v-model="featureVideoUrls" rows="3" :disabled="busy" placeholder="https://..."></textarea>
        </label>
        <label v-if="supportsReferenceVideos">待编辑视频 URL
          <input v-model.trim="baseVideoUrl" :disabled="busy" placeholder="https://..." />
        </label>

        <div class="actions">
          <el-button type="primary" :icon="IconPlayerPlay" :loading="busy" :disabled="!canSubmit" @click="startTest">提交真实生成</el-button>
          <el-button v-if="record?.taskId" :icon="IconRefresh" :disabled="busy" @click="queryTask(true)">查询任务</el-button>
          <el-button v-if="record?.taskId && !busy" :icon="IconFolderPlus" :disabled="!resultPath" @click="saveToAssets">保存到素材库</el-button>
        </div>
      </div>

      <div class="result">
        <div v-if="!record" class="empty">尚未运行真实测试。</div>
        <template v-else>
          <dl>
            <div><dt>供应商</dt><dd>{{ providerName }}</dd></div>
            <div><dt>模型</dt><dd>{{ selectedModel?.modelLabel ?? "Kling Video" }}</dd></div>
            <div><dt>本地任务</dt><dd>{{ record.taskId }}</dd></div>
            <div v-if="status.providerTaskId"><dt>Kling 任务</dt><dd>{{ status.providerTaskId }}</dd></div>
            <div><dt>状态</dt><dd>{{ stateLabel(activeState) }}<small v-if="status.providerStatus"> · {{ status.providerStatus }}</small></dd></div>
            <div><dt>提交时间</dt><dd>{{ formatTime(record.submittedAt) }}</dd></div>
            <div><dt>耗时</dt><dd>{{ elapsedLabel }}</dd></div>
            <div><dt>提示词</dt><dd>{{ record.promptSummary }}</dd></div>
            <div><dt>参数</dt><dd>{{ record.parameterSummary }}</dd></div>
            <div v-if="status.usage"><dt>用量</dt><dd>{{ formatJson(status.usage) }}</dd></div>
            <div v-if="status.billing"><dt>费用</dt><dd>{{ formatJson(status.billing) }}</dd></div>
            <div v-else-if="activeState === 'succeeded'"><dt>费用</dt><dd>待核对：供应商未返回费用信息</dd></div>
          </dl>
          <el-alert v-if="failureMessage" :title="failureMessage" type="error" :closable="false" showIcon />
          <video v-if="previewUrl" class="previewVideo" :src="previewUrl" controls playsinline preload="metadata" />
          <p v-else-if="activeState === 'unknown'" role="status">供应商是否受理尚未确认。不得直接重新提交；请先查询任务。</p>
          <p v-else-if="activeState === 'reconciling' || activeState === 'submitted' || activeState === 'running'" role="status">任务正在 Kling 处理中，可关闭页面，稍后回到此处查询。</p>
          <p v-if="notice" role="status">{{ notice }}</p>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import axios from "axios";
import { ElMessage, ElMessageBox } from "element-plus";
import { IconFolderPlus, IconPhotoPlus, IconPlayerPlay, IconRefresh, IconX } from "@tabler/icons-vue";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { useWorkspaceStore, type Project } from "@/stores/workspace";
import { klingVideoConstraints, type Connection, type Model } from "./catalogPreview";

type KlingState = "submitted" | "running" | "unknown" | "reconciling" | "interrupted" | "succeeded" | "failed" | "cancelled";
type TaskStatus = {
  taskId: string;
  state: KlingState;
  providerStatus?: string;
  providerTaskId?: string;
  providerRequestId?: string;
  queriedAt?: number;
  usage?: Record<string, unknown>;
  billing?: Record<string, unknown>[];
  result?: { code: number; data: { path: string; mimeType: string; mediaType: string }[] | null; message: string };
};
type TestRecord = {
  taskId: string;
  directory: string;
  providerId: string;
  modelId: string;
  submittedAt: number;
  promptSummary: string;
  parameterSummary: string;
};
type KlingCatalogModel = {
  connectionId: string;
  connectionName: string;
  modelId: string;
  modelLabel: string;
  keyStatus?: "stored" | "unavailable";
  connection: Connection;
  model: Model;
};

const props = defineProps<{ models: KlingCatalogModel[] }>();
const workspace = useWorkspaceStore();
const providerId = ref("");
const directory = ref("");
const prompt = ref("");
const resolution = ref("1080p");
const duration = ref(10);
const ratio = ref("adaptive");
const dynamicRange = ref("sdr");
const audioMode = ref("native");
const watermark = ref(false);
const billingConfirmed = ref(false);
const featureVideoUrls = ref("");
const baseVideoUrl = ref("");
const firstFrame = shallowRef<File>();
const lastFrame = shallowRef<File>();
const references = shallowRef<File[]>([]);
const firstFrameInput = ref<HTMLInputElement>();
const lastFrameInput = ref<HTMLInputElement>();
const referenceInput = ref<HTMLInputElement>();
const record = ref<TestRecord>();
const status = ref<TaskStatus>({ taskId: "", state: "interrupted" });
const busy = ref(false);
const error = ref("");
const notice = ref("");
const resultPath = ref("");
const previewUrl = ref("");
const controller = shallowRef<AbortController>();
const storageKey = "evideo.klingVideoTests.v1";

const projectOptions = computed<Project[]>(() => {
  const values = workspace.project ? [workspace.project, ...workspace.projectList] : workspace.projectList;
  return [...new Map(values.map(project => [project.directory, project])).values()];
});
const selectedModel = computed(() => props.models.find(item => optionKey(item) === providerId.value));
const selectedVideoConstraints = computed(() => {
  const capability = selectedModel.value?.model.capabilities.find(item => item.id === "video");
  return capability?.profile ? klingVideoConstraints(capability.profile.id) : undefined;
});
const resolutionOptions = computed(() => [...(selectedVideoConstraints.value?.resolutions ?? ["720p", "1080p", "4k"])]);
const ratioOptions = computed(() => [...(selectedVideoConstraints.value?.aspectRatios ?? ["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"])]);
const dynamicRangeOptions = computed(() => [...(selectedVideoConstraints.value?.dynamicRanges ?? ["sdr"])]);
const audioModeOptions = computed(() => [...(selectedVideoConstraints.value?.audioModes ?? ["native", "original"])]);
const durationMin = computed(() => selectedVideoConstraints.value?.durations[0] ?? 3);
const durationMax = computed(() => selectedVideoConstraints.value?.durations.at(-1) ?? 30);
const supportsAudio = computed(() => audioModeOptions.value.length > 0);
const supportsDynamicRange = computed(() => dynamicRangeOptions.value.length > 0);
const supportsReferenceImages = computed(() => selectedVideoConstraints.value?.supportsReferenceImages !== false);
const supportsReferenceVideos = computed(() => selectedVideoConstraints.value?.supportsReferenceVideos !== false);
const promptMaxLength = computed(() => selectedVideoConstraints.value?.promptMaxEnglish ?? 26000);
const providerName = computed(() => props.models.find(item => item.connectionId === record.value?.providerId)?.connectionName ?? "Kling AI");
const activeState = computed(() => status.value.state);
const imageCount = computed(() => (firstFrame.value ? 1 : 0) + (lastFrame.value ? 1 : 0) + references.value.length);
const failureMessage = computed(() => status.value.result && status.value.result.code !== 200 ? status.value.result.message : "");
const canSubmit = computed(() => !!prompt.value.trim() && !busy.value && !controller.value
  && billingConfirmed.value
  && selectedModel.value?.keyStatus === "stored"
  && (!record.value || !["submitted", "running", "unknown", "reconciling", "interrupted"].includes(activeState.value)));
const elapsedLabel = computed(() => {
  if (!record.value) return "";
  const end = status.value.queriedAt ?? Date.now();
  return `${Math.max(0, Math.round((end - record.value.submittedAt) / 1000))} 秒`;
});
function audioModeLabel(value: "native" | "off" | "original") {
  return value === "native" ? "音画同出" : value === "original" ? "保留参考视频原声" : "关闭声音";
}

function stateLabel(state: KlingState) {
  return ({
    submitted: "已提交", running: "运行中", unknown: "待核对", reconciling: "核对中",
    interrupted: "已中断", succeeded: "已完成", failed: "失败", cancelled: "已取消",
  } as Record<KlingState, string>)[state];
}
function stateType(state: KlingState) {
  return state === "succeeded" ? "success" : state === "failed" ? "danger" : state === "unknown" || state === "interrupted" ? "warning" : "info";
}
function optionKey(item: KlingCatalogModel) {
  return `${item.connectionId}:${item.modelId}`;
}
function formatTime(value: number) {
  return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "medium" }).format(value);
}
function formatJson(value: unknown) {
  return JSON.stringify(value).slice(0, 1200);
}
function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!/^image\/(?:png|jpeg)$/.test(file.type) || file.size > 30 * 1024 * 1024) {
    error.value = "Kling 参考图片仅支持 PNG/JPG，单张不能超过 30 MB。";
    return;
  }
  error.value = "";
  return file;
}
function pickFirstFrame(event: Event) { firstFrame.value = chooseFile(event); }
function pickLastFrame(event: Event) { lastFrame.value = chooseFile(event); }
function pickReferences(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = "";
  if (files.some(file => !/^image\/(?:png|jpeg)$/.test(file.type) || file.size > 30 * 1024 * 1024) || references.value.length + files.length > 10) {
    error.value = "参考图最多 10 张，仅支持 PNG/JPG 且单张不超过 30 MB。";
    return;
  }
  error.value = "";
  references.value = [...references.value, ...files];
}
function readRecord() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null") as TestRecord | null;
    if (value && typeof value.taskId === "string" && typeof value.directory === "string") record.value = value;
  } catch {}
}
function writeRecord(value: TestRecord) {
  record.value = value;
  try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch {}
}
async function writeReference(files: ReturnType<typeof useWorkspaceFiles>, file: File, name: string) {
  const path = `assets/klingInput/${name}-${crypto.randomUUID()}.${file.type === "image/png" ? "png" : "jpg"}`;
  await files.write(path, await file.arrayBuffer(), true);
  return { path, mimeType: file.type };
}
async function apiBody(response: Response) {
  const body = await response.json().catch(() => ({ message: `请求失败（HTTP ${response.status}）` })) as { code?: number; message?: string; data?: unknown };
  if (!response.ok || body.code !== 200) throw new Error(body.message || `请求失败（HTTP ${response.status}）`);
  return body.data;
}
async function pollLoop(taskId: string, resumeTask: boolean) {
  const owner = controller.value = new AbortController();
  try {
    while (!owner.signal.aborted) {
      const response = await fetch("/api/ai/media/tasks/status", {
        method: "POST", signal: owner.signal,
        headers: { "Content-Type": "application/json", "x-toonflow-workspace": "1" },
        body: JSON.stringify({ directory: record.value!.directory, taskIds: [taskId], resume: resumeTask }),
      });
      const data = await apiBody(response) as TaskStatus[];
      const next = data.find(item => item.taskId === taskId);
      if (!next) throw new Error("任务状态响应不完整。");
      status.value = next;
      resumeTask = false;
      if (next.state === "succeeded") {
        resultPath.value = next.result?.data?.[0]?.path ?? "";
        await loadPreview();
        return;
      }
      if (["failed", "unknown", "interrupted", "cancelled"].includes(next.state)) return;
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  } catch (cause) {
    if (!owner.signal.aborted) error.value = cause instanceof Error ? cause.message : "任务查询失败。";
  } finally {
    if (controller.value === owner) {
      controller.value = undefined;
      busy.value = false;
    }
  }
}
async function startTest() {
  if (!canSubmit.value) return;
  let selected: KlingCatalogModel | undefined;
  let featureUrls: string[] = [];
  try {
    if (!prompt.value.trim()) throw new Error("请输入测试提示词。");
    selected = props.models.find(item => optionKey(item) === providerId.value);
    if (!selected || selected.keyStatus !== "stored") throw new Error("请先保存 Kling API Key。");
    if (!directory.value) throw new Error("请先选择当前本地项目。");
    const constraints = selectedVideoConstraints.value;
    if (!constraints || !constraints.durations.includes(duration.value)) throw new Error("Kling 时长不在当前模型支持范围内。");
    if (!(constraints.resolutions as readonly string[]).includes(resolution.value)) throw new Error("Kling 分辨率不在当前模型支持范围内。");
    if (!(constraints.aspectRatios as readonly string[]).includes(ratio.value)) throw new Error("Kling 画面比例不在当前模型支持范围内。");
    if (supportsAudio.value && !(constraints.audioModes as readonly string[]).includes(audioMode.value)) throw new Error("Kling 声音模式不可用。");
    if (!supportsReferenceImages.value && references.value.length) throw new Error("当前 Kling 模型不支持参考图片。");
    if (supportsReferenceImages.value && imageCount.value > 10) throw new Error("Kling 首帧、尾帧和参考图片合计不能超过 10 张。");
    featureUrls = supportsReferenceVideos.value
      ? featureVideoUrls.value.split(/\r?\n/).map(item => item.trim()).filter(Boolean)
      : [];
    if (supportsReferenceVideos.value && featureUrls.length > 5) throw new Error("Kling 参考视频最多 5 段。");
    if (supportsReferenceVideos.value && audioMode.value === "original" && !baseVideoUrl.value.trim() && !featureUrls.length) {
      throw new Error("保留参考视频原声时，必须提供待编辑视频或至少一段参考视频。");
    }
    if (supportsDynamicRange.value && !(constraints.dynamicRanges as readonly string[]).includes(dynamicRange.value)) throw new Error("当前 Kling 模型不支持所选动态范围。");
    if (supportsDynamicRange.value && dynamicRange.value === "hdr" && resolution.value === "720p") throw new Error("Kling HDR 仅支持 1080p 或 4K。");
    if (!billingConfirmed.value) throw new Error("请先在 Kling 控制台核对计费信息并勾选费用确认。");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "请检查测试参数。";
    return;
  }
  try {
    await ElMessageBox.confirm(
      `将向 Kling 提交一个 ${duration.value} 秒、${resolution.value} 的真实视频生成任务。应用不提供实时报价，计费以负责人已在 Kling 控制台核对的信息为准；只查询不会重新提交。`,
      "确认真实生成",
      { type: "warning", confirmButtonText: "确认提交", cancelButtonText: "取消" },
    );
  } catch { return; }
  busy.value = true;
  error.value = ""; notice.value = "正在写入隔离参考素材并提交任务…"; resultPath.value = "";
  revokePreview();
  try {
    const files = useWorkspaceFiles(directory.value);
    const first = firstFrame.value ? await writeReference(files, firstFrame.value, "first") : undefined;
    const last = lastFrame.value ? await writeReference(files, lastFrame.value, "last") : undefined;
    const images = [];
    for (const [index, file] of references.value.entries()) images.push(await writeReference(files, file, `reference-${index + 1}`));
    const taskId = crypto.randomUUID();
    const other: Record<string, unknown> = { aspectRatio: ratio.value, watermark: watermark.value };
    if (supportsDynamicRange.value) other.dynamicRange = dynamicRange.value;
    if (supportsAudio.value) other.audioMode = audioMode.value;
    if (supportsReferenceVideos.value) {
      other.featureVideoUrls = featureUrls;
      if (baseVideoUrl.value) other.baseVideoUrl = baseVideoUrl.value;
    }
    const parameters = { resolution: resolution.value, duration: duration.value, ...(ratio.value === "adaptive" ? {} : { ratio: ratio.value }), other };
    const parameterSummary = [
      resolution.value, `${duration.value}s`, ratio.value,
      ...(supportsDynamicRange.value ? [dynamicRange.value] : []),
      ...(supportsAudio.value ? [audioMode.value] : []),
    ].join(" · ");
    writeRecord({
      taskId, directory: directory.value, providerId: selected.connectionId, modelId: selected.modelId,
      submittedAt: Date.now(), promptSummary: prompt.value.trim().slice(0, 160),
      parameterSummary,
    });
    const response = await fetch("/api/ai/media/generate", {
      method: "POST", headers: { "Content-Type": "application/json", "x-toonflow-workspace": "1" },
      body: JSON.stringify({
        directory: directory.value, mediaType: "video", taskId, providerId: selected.connectionId, modelId: selected.modelId,
        prompt: prompt.value.trim(), ...parameters, ...(first ? { firstFrame: first } : {}), ...(last ? { lastFrame: last } : {}),
        ...(images.length ? { images } : {}),
      }),
    });
    await apiBody(response);
    billingConfirmed.value = false;
    notice.value = "任务已提交；页面只轮询状态，不会自动重新生成。";
    await pollLoop(taskId, false);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "Kling 测试提交失败。";
    busy.value = false;
  }
}
async function queryTask(resumeTask = false) {
  if (!record.value || busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = resumeTask ? "正在向 Kling 核对原任务，不会重新提交…" : "正在查询任务…";
  await pollLoop(record.value.taskId, resumeTask);
}
async function loadPreview() {
  if (!record.value || !resultPath.value) return;
  const bytes = await useWorkspaceFiles(record.value.directory).read(resultPath.value);
  revokePreview();
  previewUrl.value = URL.createObjectURL(new Blob([bytes], { type: resultPath.value.endsWith(".webm") ? "video/webm" : "video/mp4" }));
}
function revokePreview() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = "";
}
async function saveToAssets() {
  if (!record.value || !resultPath.value) return;
  busy.value = true;
  try {
    const bytes = await useWorkspaceFiles(record.value.directory).read(resultPath.value);
    const extension = resultPath.value.split(".").pop() || "mp4";
    const path = `kling/kling-${record.value.taskId}.${extension}`;
    await axios.put("/api/assets/save", bytes, { params: { path }, headers: { "Content-Type": "application/octet-stream" } });
    ElMessage.success("已保存到素材库");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "保存到素材库失败。";
  } finally { busy.value = false; }
}

watch(() => props.models, models => {
  if (!models.some(item => optionKey(item) === providerId.value)) providerId.value = models[0] ? optionKey(models[0]) : "";
}, { immediate: true });
watch(selectedVideoConstraints, constraints => {
  if (!constraints) return;
  if (constraints.supportsReferenceImages === false) references.value = [];
  if (constraints.supportsReferenceVideos === false) {
    featureVideoUrls.value = "";
    baseVideoUrl.value = "";
  }
  if (!(constraints.resolutions as readonly string[]).includes(resolution.value)) resolution.value = constraints.defaultResolution;
  if (!constraints.durations.includes(duration.value)) duration.value = constraints.defaultDuration;
  if (!(constraints.aspectRatios as readonly string[]).includes(ratio.value)) ratio.value = constraints.defaultAspectRatio;
  if (constraints.audioModes.length && !(constraints.audioModes as readonly string[]).includes(audioMode.value)) audioMode.value = constraints.defaultAudio;
  if (constraints.dynamicRanges.length && !(constraints.dynamicRanges as readonly string[]).includes(dynamicRange.value)) dynamicRange.value = "sdr";
}, { immediate: true });
watch(projectOptions, projects => {
  if (!projects.some(item => item.directory === directory.value)) directory.value = workspace.project?.directory ?? projects[0]?.directory ?? "";
}, { immediate: true });
onMounted(async () => {
  readRecord();
  if (!record.value) return;
  providerId.value = `${record.value.providerId}:${record.value.modelId}`;
  directory.value = record.value.directory;
  try {
    const data = await fetch("/api/ai/media/tasks/status", {
      method: "POST", headers: { "Content-Type": "application/json", "x-toonflow-workspace": "1" },
      body: JSON.stringify({ directory: record.value.directory, taskIds: [record.value.taskId] }),
    }).then(apiBody) as TaskStatus[];
    const current = data.find(item => item.taskId === record.value!.taskId);
    if (!current) return;
    status.value = current;
    if (current.state === "succeeded") {
      resultPath.value = current.result?.data?.[0]?.path ?? "";
      await loadPreview();
    } else if (["submitted", "running"].includes(current.state)) {
      busy.value = true;
      void pollLoop(current.taskId, true);
    }
  } catch {}
});
onBeforeUnmount(() => {
  controller.value?.abort();
  revokePreview();
});
</script>

<style scoped lang="scss">
.klingTest {
  display: grid;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  h3 { margin: 0; font-size: 1rem; }
  p, small { margin: 0; color: var(--el-text-color-secondary); font-size: .75rem; overflow-wrap: anywhere; }
  .testGrid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, .9fr); gap: 18px; }
  .controls, .result { display: grid; align-content: start; gap: 10px; min-width: 0; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 8px; }
  label { display: grid; gap: 5px; min-width: 0; }
  label.check { display: flex; align-items: center; align-self: end; min-height: 34px; }
  select, input, textarea { box-sizing: border-box; width: 100%; min-width: 0; padding: 7px; border: 1px solid var(--workbenchControlBorder, var(--el-border-color)); border-radius: 6px; background: var(--el-bg-color); color: inherit; font: inherit; }
  textarea { resize: vertical; }
  .referenceGrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 8px;
    > div { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; padding: 7px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; span { flex: 1; } }
  }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; :deep(.el-button) { margin: 0; } }
  .result { padding-left: 18px; border-left: 1px solid var(--el-border-color-lighter); }
  .empty { padding: 24px; border-radius: 6px; background: var(--el-fill-color-light); text-align: center; color: var(--el-text-color-secondary); }
  dl { display: grid; gap: 7px; margin: 0; div { display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: 8px; } dt { color: var(--el-text-color-secondary); font-size: .75rem; } dd { min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: .8rem; } }
  .previewVideo { width: 100%; max-height: 320px; border-radius: 6px; background: #000; object-fit: contain; }
  @media (max-width: 760px) {
    .testGrid { grid-template-columns: minmax(0, 1fr); }
    .result { padding-left: 0; padding-top: 12px; border-left: 0; border-top: 1px solid var(--el-border-color-lighter); }
  }
}
</style>
