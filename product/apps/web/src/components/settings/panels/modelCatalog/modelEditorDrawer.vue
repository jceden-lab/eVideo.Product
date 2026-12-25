<template>
  <transition name="editorSlide">
    <aside v-if="visible && draft" class="sideEditor modelEditor" aria-label="模型编辑">
      <header class="editorHead">
        <div><h4>{{ originalKey ? "编辑模型" : "新增模型" }}</h4><p>配置模型身份、能力与可用参数。</p></div>
        <el-button text circle :disabled="busy" aria-label="关闭模型编辑" @click="close"><icon-x :size="18" /></el-button>
      </header>

      <form :id="formId" class="editorBody" @submit.prevent="submit">
        <label>模型连接
          <select v-model="draft.connectionId" :disabled="!!originalKey" @change="connectionChanged">
            <option v-for="connection in availableConnections" :key="connection.id" :value="connection.id">
              {{ connection.name }} · {{ getProtocolDescriptor(connection.protocolId).displayName }}
            </option>
          </select>
          <small v-if="originalKey">已有模型不能直接迁移到其他连接。</small>
        </label>
        <section v-if="isKlingConnection" class="klingCatalogSection" aria-labelledby="klingCatalogTitle">
          <header>
            <b id="klingCatalogTitle">Kling 内置模型</b>
            <small>仅“可用”模型会进入模型目录。</small>
          </header>
          <div class="capabilityTabs" role="tablist" aria-label="Kling 模型能力">
            <button v-for="capability in klingCapabilityOptions" :key="capability" type="button"
              :class="{ active: klingCapabilityFilter === capability }" :aria-selected="klingCapabilityFilter === capability"
              role="tab" @click="klingCapabilityFilter = capability">
              {{ capability === "image" ? "Image" : "Video" }}
            </button>
          </div>
          <select aria-label="选择 Kling 内置模型" :value="selectedKlingModelKey" @change="applyKlingCatalogModel">
            <option value="">请选择官方模型</option>
            <option
              v-for="model in klingModelEntries"
              :key="model.key"
              :value="model.key"
              :disabled="model.status !== 'ready'">
              {{ model.displayName }} · {{ model.modelId }} · {{ model.status === "ready" ? "可用" : "目录登记，尚未适配" }}
            </option>
          </select>
          <small v-if="selectedKlingModel">{{ selectedKlingModel.displayName }} · {{ selectedKlingModel.modelId }}</small>
          <small v-if="originalKey">编辑现有模型时选择内置模型，会同步更新本地和远端 Model ID 以及 Profile。</small>
        </section>
        <section v-if="isHappywanConnection" class="klingCatalogSection" aria-labelledby="happywanCatalogTitle">
          <header>
            <b id="happywanCatalogTitle">HappyWan 内置模型</b>
            <small>HappyWan 使用 OpenAI Videos 协议，仅提供下列两个视频模型。</small>
          </header>
          <select aria-label="选择 HappyWan 内置模型" :value="selectedHappywanModelKey" @change="applyHappywanCatalogModel">
            <option value="">请选择 HappyWan 模型</option>
            <option v-for="model in happywanModelEntries" :key="model.key" :value="model.key">
              {{ model.displayName }} · {{ model.remoteModelId }}
            </option>
          </select>
          <small v-if="originalKey">编辑现有模型时选择内置模型，会同步更新本地和远端 Model ID 以及 Profile。</small>
        </section>
        <label>模型名称
          <el-input ref="nameInput" v-model="draft.displayName" maxlength="160" placeholder="例如：GPT 文本模型" />
        </label>
        <label>本地 Model ID
          <el-input v-model.trim="draft.id" maxlength="160" :readonly="!!originalKey && !isKlingConnection && !isHappywanConnection" autocomplete="off" spellcheck="false" placeholder="本地唯一 ID" />
        </label>
        <label>远端 Model ID
          <el-input v-model.trim="draft.remoteModelId" maxlength="256" autocomplete="off" spellcheck="false" placeholder="供应商请求使用的 ID" @input="syncNewModelId" />
        </label>
        <small v-if="isKlingConnection">手工修改模型身份前请确认 Profile 与远端 Model ID 对应；优先使用上方 Kling 内置模型选择。</small>
        <div class="summaryBox">
          <b>模型说明</b>
          <span>{{ modelSummary }}</span>
        </div>
        <label class="switchRow">
          <span>启用状态<small>停用后不能用于新任务，已有引用不会改写。</small></span>
          <el-switch v-model="draft.enabled" />
        </label>

        <section class="capabilitySection" aria-labelledby="capabilityTitle">
          <header><b id="capabilityTitle">能力选择</b><small>至少选择一项；不同能力显示不同参数。</small></header>
          <label v-for="capability in allowedCapabilities" :key="capability.id" class="capabilityOption">
            <input
              type="checkbox"
              :checked="hasCapability(capability.id)"
              :disabled="isKlingConnection || isHappywanConnection"
              @change="toggleCapability(capability.id, $event)" />
            <span><b>{{ capabilityLabel(capability.id) }}</b><small>{{ capabilityDescription(capability.id) }}</small></span>
          </label>
        </section>

        <section v-if="selectedCapabilities.length" class="settingsSection" aria-label="能力参数">
          <div v-for="capability in selectedCapabilities" :key="capability.id" class="capabilitySettings">
            <header>
              <b>{{ capabilityLabel(capability.id) }}参数</b>
              <small>{{ capability.profile ? `Profile: ${profileLabel(capability.profile.id)}` : "不持久化额外参数" }}</small>
            </header>
            <template v-if="isKlingVideoCapability(capability)">
              <div class="settingRow">
                <span>默认时长</span>
                <div class="chips">
                  <button v-for="seconds in videoQuickDurations(capability)" :key="seconds" type="button" :class="{ active: settingValue(capability, 'durationSeconds') === seconds }" @click="setSetting(capability, 'durationSeconds', seconds)">{{ seconds }} 秒</button>
                  <input
                    type="number"
                    :min="videoDurationOptions(capability)[0]"
                    :max="videoDurationOptions(capability).at(-1)"
                    aria-label="自定义默认时长"
                    :value="settingValue(capability, 'durationSeconds')"
                    @change="setNumberSetting(capability, 'durationSeconds', $event)" />
                </div>
              </div>
              <div class="settingRow"><span>默认分辨率</span><div class="chips">
                <button v-for="value in videoResolutionOptions(capability)" :key="value" type="button" :class="{ active: settingValue(capability, 'resolution') === value }" @click="setSetting(capability, 'resolution', value)">{{ value }}</button>
              </div></div>
              <div class="settingRow"><span>画面比例</span><div class="chips">
                <button v-for="value in videoAspectRatioOptions(capability)" :key="value" type="button" :class="{ active: settingValue(capability, 'aspectRatio') === value }" @click="setSetting(capability, 'aspectRatio', value)">{{ value }}</button>
              </div></div>
              <div v-if="videoAudioOptions(capability).length" class="settingRow"><span>声音</span><div class="chips">
                <button v-for="value in videoAudioOptions(capability)" :key="value" type="button" :class="{ active: settingValue(capability, 'audioMode') === value }" @click="setSetting(capability, 'audioMode', value)">{{ value === "native" ? "音画同出" : value === "original" ? "保留原声" : "关闭声音" }}</button>
              </div></div>
              <div v-if="videoSupportsDynamicRange(capability)" class="settingRow"><span>动态范围</span><div class="chips">
                <button v-for="value in ['sdr', 'hdr']" :key="value" type="button" :class="{ active: settingValue(capability, 'dynamicRange') === value }" @click="setSetting(capability, 'dynamicRange', value)">{{ value.toUpperCase() }}</button>
                <label class="inlineCheck"><input type="checkbox" :checked="settingValue(capability, 'watermark') === true" @change="setBooleanSetting(capability, 'watermark', $event)" />水印版本</label>
              </div></div>
              <div v-if="videoSupportsMultiShot(capability)" class="settingRow"><span>多镜头</span><div class="chips">
                <label class="inlineCheck"><input type="checkbox" :checked="settingValue(capability, 'multiShot') !== false" @change="setBooleanSetting(capability, 'multiShot', $event)" />允许模型生成多镜头</label>
                <label class="inlineCheck"><input type="checkbox" :checked="settingValue(capability, 'watermark') === true" @change="setBooleanSetting(capability, 'watermark', $event)" />同时生成水印版本</label>
              </div></div>
              <div v-else-if="!videoSupportsDynamicRange(capability)" class="settingRow"><span>水印</span><div class="chips">
                <label class="inlineCheck"><input type="checkbox" :checked="settingValue(capability, 'watermark') === true" @change="setBooleanSetting(capability, 'watermark', $event)" />同时生成水印版本</label>
              </div></div>
              <small>Kling 的默认参数只用于新任务预填，实际任务仍以提交时确认为准。</small>
            </template>
            <template v-else-if="capability.profile?.id === 'loopbackVideo'">
              <div class="settingRow"><span>默认时长</span><div class="chips">
                <button v-for="seconds in [4, 6]" :key="seconds" type="button" :class="{ active: settingValue(capability, 'durationSeconds') === seconds }" @click="setSetting(capability, 'durationSeconds', seconds)">{{ seconds }} 秒</button>
              </div></div>
              <div class="settingRow"><span>分辨率</span><div class="chips">
                <button v-for="value in ['720p', '1080p']" :key="value" type="button" :class="{ active: settingValue(capability, 'resolution') === value }" @click="setSetting(capability, 'resolution', value)">{{ value }}</button>
              </div></div>
              <div class="settingRow"><span>运动幅度</span><div class="chips">
                <button v-for="value in ['normal', 'gentle']" :key="value" type="button" :class="{ active: settingValue(capability, 'motion') === value }" @click="setSetting(capability, 'motion', value)">{{ value === "normal" ? "适中" : "轻微" }}</button>
              </div></div>
            </template>
            <template v-else-if="isKlingImageProfile(capability.profile?.id) || capability.profile?.id === 'loopbackImage'">
              <div class="settingRow"><span>图像尺寸</span><div class="chips">
                <button v-for="value in imageSizeOptions(capability)" :key="value" type="button" :class="{ active: subsetIncludes(capability, 'imageSizes', value) }" @click="toggleSubset(capability, 'imageSizes', value)">{{ value }}</button>
              </div></div>
              <div class="settingRow"><span>图像比例</span><div class="chips">
                <button v-for="value in imageRatioOptions(capability)" :key="value" type="button" :class="{ active: subsetIncludes(capability, 'imageRatios', value) }" @click="toggleSubset(capability, 'imageRatios', value)">{{ value }}</button>
              </div></div>
              <div class="settingRow"><span>默认尺寸</span><div class="chips">
                <button v-for="value in imageSizeOptions(capability)" :key="value" type="button" :class="{ active: settingValue(capability, 'defaultImageSize') === value }" @click="setSetting(capability, 'defaultImageSize', value)">{{ value }}</button>
              </div></div>
              <div class="settingRow"><span>默认比例</span><div class="chips">
                <button v-for="value in imageRatioOptions(capability)" :key="value" type="button" :class="{ active: settingValue(capability, 'defaultImageRatio') === value }" @click="setSetting(capability, 'defaultImageRatio', value)">{{ value }}</button>
              </div></div>
            </template>
            <small v-else>该能力当前不持久化额外参数。</small>
          </div>
        </section>

        <div v-if="primaryConnection && ['openai-completions', 'openai-responses', 'anthropic-messages'].includes(primaryConnection.protocolId)" class="limitSection">
          <b>文本限制</b>
          <div class="fieldPair">
            <label>上下文上限<input v-model.number="draft.limits!.contextWindow" type="number" min="1" max="100000000" /></label>
            <label>输出上限<input v-model.number="draft.limits!.maxOutput" type="number" min="1" max="100000000" /></label>
          </div>
          <label class="inlineCheck"><input v-model="draft.limits!.reasoning" type="checkbox" />启用推理能力标记</label>
        </div>

        <p v-if="error" class="formError" role="alert">{{ error }}</p>
      </form>

      <footer class="editorFooter">
        <el-button :disabled="busy" @click="close">取消</el-button>
        <el-button class="primaryAction" type="primary" :disabled="busy" :loading="busy" nativeType="submit" :form="formId">保存模型</el-button>
      </footer>
    </aside>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { IconX } from "@tabler/icons-vue";
import {
  capabilityOptions,
  getProtocolDescriptor,
  isKlingImageProfile,
  isKlingVideoProfile,
  happywanCatalogDefinitionToInput,
  happywanCatalogModels,
  klingCatalogDefinitionToInput,
  klingCatalogModels,
  klingImageConstraints,
  klingVideoConstraints,
  newEmptyModel,
  profileForCapability,
  stableModelId,
  type CapabilityId,
  type Connection,
  type JsonValue,
  type KlingCatalogModel,
  type Model,
  type ModelCapability,
  type ModelEditorInput,
} from "./catalogPreview";

type DraftModel = ModelEditorInput & { connectionId: string };

const props = defineProps<{
  busy: boolean;
  connections: Connection[];
  models: Model[];
}>();
const emit = defineEmits<{
  apply: [payload: { connectionId: string; originalId?: string; model: ModelEditorInput }];
  openChange: [open: boolean];
}>();

const visible = ref(false);
const draft = ref<DraftModel>();
const originalKey = ref("");
const originalModelId = ref("");
const selectedKlingModelKey = ref("");
const selectedHappywanModelKey = ref("");
const klingCapabilityFilter = ref<"image" | "video">("video");
const error = ref("");
const nameInput = ref<{ focus?: () => void }>();
const formId = useId();

const availableConnections = computed(() => props.connections);
const primaryConnection = computed(() =>
  availableConnections.value.find(connection => connection.id === draft.value?.connectionId));
const isKlingConnection = computed(() => primaryConnection.value?.protocolId === "kling-video");
const isHappywanConnection = computed(() => primaryConnection.value?.protocolId === "happywan-video");
const happywanModelEntries = computed(() => happywanCatalogModels.filter(model =>
  !existingModelIds.value.has(model.localModelId) || model.key === selectedHappywanModelKey.value));
const existingModelIds = computed(() => new Set(props.models
  .filter(model => model.connectionId === draft.value?.connectionId)
  .map(model => model.id)));
const selectedKlingModel = computed<KlingCatalogModel | undefined>(() =>
  klingCatalogModels.find(model => model.key === selectedKlingModelKey.value));
const existingKlingModelIds = computed(() => {
  const ids = new Set(props.models
    .filter(model => model.connectionId === draft.value?.connectionId)
    .map(model => model.id));
  if (!originalKey.value && props.models.some(model => model.connectionId === draft.value?.connectionId
    && model.remoteModelId === "kling-video-omni-4.0"
    && model.capabilities.some(capability => capability.id === "video"))) {
    ids.add("kling-video-4.0");
  }
  return ids;
});
const klingModelEntries = computed(() => klingCatalogModels.filter(model =>
  model.capabilityId === klingCapabilityFilter.value
  && (!existingKlingModelIds.value.has(model.localModelId) || model.key === selectedKlingModelKey.value)));
// 只展示协议声明且面向用户开放的能力子集：非 Kling / HappyWan 协议的 image/video 只有内部合成适配器，不作为可选能力。
const allowedCapabilities = computed(() => {
  const descriptor = primaryConnection.value ? getProtocolDescriptor(primaryConnection.value.protocolId) : undefined;
  const selectable = descriptor?.selectableCapabilities ?? descriptor?.capabilities ?? [];
  return capabilityOptions.filter(capability => selectable.includes(capability.id));
});
const selectedCapabilities = computed(() => draft.value?.capabilities ?? []);
const modelSummary = computed(() => {
  const connection = primaryConnection.value;
  if (!connection) return translate("请选择模型连接。");
  const labels = draft.value?.capabilities.map(capability => capabilityLabel(capability.id)) ?? [];
  return `${connection.name} · ${getProtocolDescriptor(connection.protocolId).displayName}${labels.length ? ` · ${labels.join(" / ")}` : ""}`;
});

function resetDraft(connection: Connection, model?: Model) {
  const base = model ? {
    id: model.id,
    remoteModelId: model.remoteModelId,
    displayName: model.displayName,
    enabled: model.enabled,
    capabilities: JSON.parse(JSON.stringify(model.capabilities)) as ModelCapability[],
    ...(model.limits ? { limits: JSON.parse(JSON.stringify(model.limits)) } : {}),
  } : newEmptyModel(connection);
  draft.value = {
    ...base,
    connectionId: connection.id,
    limits: { ...(base.limits ?? {}) },
  };
  if (connection.protocolId === "kling-video" && model) {
    selectedKlingModelKey.value = klingCatalogModels.find(item => item.localModelId === model.id)?.key ?? "";
    klingCapabilityFilter.value = model.capabilities.some(capability => capability.id === "image") ? "image" : "video";
  } else {
    selectedKlingModelKey.value = "";
    klingCapabilityFilter.value = "video";
  }
  selectedHappywanModelKey.value = connection.protocolId === "happywan-video" && model
    ? happywanCatalogModels.find(item => item.localModelId === model.id)?.key ?? ""
    : "";
}
async function openNew(preferredConnectionId?: string) {
  const connection = availableConnections.value.find(item => item.id === preferredConnectionId)
    ?? availableConnections.value[0];
  if (!connection) return;
  originalKey.value = "";
  originalModelId.value = "";
  error.value = "";
  resetDraft(connection);
  visible.value = true;
  emit("openChange", true);
  await nextTick();
  nameInput.value?.focus?.();
}
async function openModel(model: Model) {
  const connection = availableConnections.value.find(item => item.id === model.connectionId);
  if (!connection) return;
  originalKey.value = `${model.connectionId}:${model.id}`;
  originalModelId.value = model.id;
  error.value = "";
  resetDraft(connection, model);
  visible.value = true;
  emit("openChange", true);
  await nextTick();
  nameInput.value?.focus?.();
}
function close() {
  visible.value = false;
  emit("openChange", false);
}
function connectionChanged() {
  if (!draft.value) return;
  const connection = primaryConnection.value;
  if (!connection) return;
  draft.value = {
    ...newEmptyModel(connection),
    connectionId: connection.id,
    limits: {},
  };
  selectedKlingModelKey.value = "";
  selectedHappywanModelKey.value = "";
  klingCapabilityFilter.value = "video";
}
function applyHappywanCatalogModel(event: Event) {
  const key = (event.target as HTMLSelectElement).value;
  selectedHappywanModelKey.value = key;
  const definition = happywanCatalogModels.find(model => model.key === key);
  if (!definition || !primaryConnection.value) return;
  draft.value = {
    ...happywanCatalogDefinitionToInput(definition),
    connectionId: primaryConnection.value.id,
    limits: {},
  };
}
function applyKlingCatalogModel(event: Event) {
  const key = (event.target as HTMLSelectElement).value;
  selectedKlingModelKey.value = key;
  const definition = klingCatalogModels.find(model => model.key === key);
  if (!definition || definition.status !== "ready" || !primaryConnection.value) return;
  draft.value = {
    ...klingCatalogDefinitionToInput(definition),
    connectionId: primaryConnection.value.id,
    limits: {},
  };
}
function capabilityLabel(id: CapabilityId) {
  return {
    chat: translate("对话"), vision: translate("识图"), image: translate("生图"),
    video: translate("生视频"), transcription: translate("转写"),
  }[id] ?? id;
}
function capabilityDescription(id: CapabilityId) {
  return ({
    chat: translate("支持对话和文本生成。"),
    vision: translate("支持图像理解与视觉问答。"),
    image: translate("支持图像生成与参考图编辑。"),
    video: translate("支持视频生成和动态内容创作。"),
    transcription: translate("支持音频转写与语言识别。"),
  } as Record<CapabilityId, string>)[id];
}
function profileLabel(id: string) {
  if (id === "happywan" || id === "happywan-prime") return id === "happywan" ? "HappyWan" : "HappyWan Prime";
  if (id === "loopbackImage") return translate("本机图片参数");
  if (id === "loopbackVideo") return translate("本机视频参数");
  return id;
}
const klingCapabilityOptions = ["image", "video"] as const;
function imageSizeOptions(capability: ModelCapability) {
  const constraints = capability.profile ? klingImageConstraints(capability.profile.id) : undefined;
  return constraints?.resolutions ?? ["1K", "2K"];
}
function imageRatioOptions(capability: ModelCapability) {
  const constraints = capability.profile ? klingImageConstraints(capability.profile.id) : undefined;
  return constraints?.aspectRatios ?? ["1:1", "16:9", "9:16"];
}
function videoConstraints(capability: ModelCapability) {
  return capability.profile ? klingVideoConstraints(capability.profile.id) : undefined;
}
function isKlingVideoCapability(capability: ModelCapability) {
  return isKlingVideoProfile(capability.profile?.id);
}
function videoDurationOptions(capability: ModelCapability) {
  return [...(videoConstraints(capability)?.durations ?? Array.from({ length: 28 }, (_value, index) => index + 3))];
}
function videoQuickDurations(capability: ModelCapability) {
  const durations = videoDurationOptions(capability);
  return [5, 10, 15].filter(value => durations.includes(value));
}
function videoResolutionOptions(capability: ModelCapability) {
  return [...(videoConstraints(capability)?.resolutions ?? ["720p", "1080p", "4k"])];
}
function videoAspectRatioOptions(capability: ModelCapability) {
  return [...(videoConstraints(capability)?.aspectRatios ?? ["adaptive", "21:9", "16:9", "9:16", "1:1", "4:3", "3:4"])];
}
function videoAudioOptions(capability: ModelCapability) {
  return [...(videoConstraints(capability)?.audioModes ?? ["native", "original"])];
}
function videoSupportsDynamicRange(capability: ModelCapability) {
  return (videoConstraints(capability)?.dynamicRanges as readonly string[] | undefined)?.includes("hdr") === true;
}
function videoSupportsMultiShot(capability: ModelCapability) {
  return videoConstraints(capability)?.supportsMultiShot === true;
}
function hasCapability(id: CapabilityId) {
  return draft.value?.capabilities.some(capability => capability.id === id) ?? false;
}
function toggleCapability(id: CapabilityId, event: Event) {
  if (!draft.value || !primaryConnection.value) return;
  const checked = (event.target as HTMLInputElement).checked;
  const existing = draft.value.capabilities.find(capability => capability.id === id);
  if (checked && !existing) {
    draft.value.capabilities.push({ id, profile: profileForCapability(primaryConnection.value.protocolId, id) });
  } else if (!checked && existing) {
    draft.value.capabilities.splice(draft.value.capabilities.indexOf(existing), 1);
  }
}
function ensureSettings(capability: ModelCapability) {
  if (!capability.settings) capability.settings = { version: 1, values: {} };
  return capability.settings;
}
function settingValue(capability: ModelCapability, key: string) {
  return capability.settings?.values[key];
}
function setSetting(capability: ModelCapability, key: string, value: JsonValue | undefined) {
  const settings = ensureSettings(capability);
  if (value === undefined || value === "") delete settings.values[key];
  else settings.values[key] = value;
  if (!Object.keys(settings.values).length) delete capability.settings;
}
function setNumberSetting(capability: ModelCapability, key: string, event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  setSetting(capability, key, Number.isFinite(value) && value > 0 ? value : undefined);
}
function setBooleanSetting(capability: ModelCapability, key: string, event: Event) {
  setSetting(capability, key, (event.target as HTMLInputElement).checked);
}
function subsetValues(capability: ModelCapability, key: string) {
  const value = capability.settings?.values[key];
  return Array.isArray(value) ? value.filter(item => typeof item === "string") as string[] : [];
}
function subsetIncludes(capability: ModelCapability, key: string, value: string) {
  return subsetValues(capability, key).includes(value);
}
function toggleSubset(capability: ModelCapability, key: string, value: string) {
  const values = subsetValues(capability, key);
  const next = values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  setSetting(capability, key, next.length ? next : undefined);
}
function syncNewModelId() {
  if (!draft.value || originalKey.value) return;
  if (!draft.value.id.trim()) draft.value.id = stableModelId(draft.value.remoteModelId);
}
function submit() {
  if (!draft.value || props.busy) return;
  try {
    if (!draft.value.connectionId) throw new Error("请选择模型连接。");
    if (isKlingConnection.value && !originalKey.value && !selectedKlingModelKey.value) {
      throw new Error("请选择 Kling 内置模型。");
    }
    if (isHappywanConnection.value && !originalKey.value && !selectedHappywanModelKey.value) {
      throw new Error("请选择 HappyWan 内置模型。");
    }
    if (!draft.value.id.trim()) throw new Error("请填写本地 Model ID。");
    if (!draft.value.remoteModelId.trim()) throw new Error("请填写远端 Model ID。");
    if (!draft.value.capabilities.length) throw new Error("至少选择一项模型能力。");
    const contextWindow = draft.value.limits?.contextWindow;
    const maxOutput = draft.value.limits?.maxOutput;
    if (typeof contextWindow === "number" && typeof maxOutput === "number" && maxOutput > contextWindow) {
      throw new Error("输出上限不能大于上下文上限。");
    }
    const klingVideo = draft.value.capabilities.find(capability => isKlingVideoProfile(capability.profile?.id));
    if (klingVideo?.settings?.values.dynamicRange === "hdr" && klingVideo.settings.values.resolution === "720p") {
      throw new Error("Kling HDR 不能与 720p 同时配置。");
    }
    error.value = "";
    const { connectionId: selectedConnectionId, ...model } = draft.value;
    emit("apply", {
      connectionId: selectedConnectionId,
      originalId: originalModelId.value || undefined,
      model: {
        ...model,
        limits: Object.fromEntries(Object.entries(model.limits ?? {}).filter(([, value]) => value !== undefined && value !== null)),
      } as ModelEditorInput,
    });
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : translate("模型配置无效。");
  }
}
function showError(message: string) {
  error.value = message;
}

defineExpose({ openNew, openModel, close, showError });
</script>

<style scoped lang="scss">
.sideEditor {
  position: absolute;
  z-index: 13;
  top: 42px;
  right: 0;
  bottom: auto;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: min(390px, 100%);
  height: calc(72vh - 118px);
  max-height: 760px;
  min-height: 0;
  border-left: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
  box-shadow: -14px 0 30px rgb(0 0 0 / 6%);
}
.editorHead, .editorFooter { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 16px 18px; background: var(--el-bg-color); }
.editorHead { border-bottom: 1px solid var(--el-border-color-lighter);
  h4, p { margin: 0; }
  h4 { font-size: 16px; font-weight: 700; }
  p { margin-top: 4px; color: var(--el-text-color-secondary); font-size: 11px; }
}
.editorBody { display: grid; align-content: start; gap: 13px; min-height: 0; padding: 16px 18px 24px; overflow-y: auto; overscroll-behavior: contain; }
.editorBody label { display: grid; gap: 6px; color: var(--el-text-color-regular); font-size: 12px; }
.editorBody input, .editorBody select, .editorBody textarea {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 36px;
  padding: 0 9px;
  border: 1px solid var(--el-border-color);
  border-radius: 7px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font: inherit;
}
.editorBody small { color: var(--el-text-color-secondary); font-size: 10px; line-height: 1.5; }
.summaryBox { display: grid; gap: 4px; padding: 10px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-fill-color-lighter);
  b { font-size: 12px; }
  span { color: var(--el-text-color-secondary); font-size: 10px; line-height: 1.5; }
}
.switchRow { display: flex !important; align-items: center; justify-content: space-between; gap: 10px;
  > span { display: grid; gap: 3px; }
}
.klingCatalogSection { display: grid; gap: 9px; padding: 11px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-fill-color-lighter);
  > header { display: grid; gap: 3px; }
  b { font-size: 12px; }
  select { margin-top: 2px; }
}
.capabilityTabs { display: flex; gap: 6px;
  button { min-height: 27px; padding: 0 10px; border: 1px solid var(--el-border-color); border-radius: 5px; background: var(--el-bg-color); color: var(--el-text-color-regular); font: inherit; font-size: 10px; cursor: pointer; }
  button.active { border-color: var(--el-text-color-primary); background: var(--el-text-color-primary); color: var(--el-bg-color); }
}
.capabilitySection, .settingsSection, .limitSection { display: grid; gap: 9px; padding-top: 11px; border-top: 1px solid var(--el-border-color-lighter);
  > header { display: flex; justify-content: space-between; gap: 8px; }
  header b, > b { font-size: 12px; }
}
.capabilityOption { display: flex !important; grid-template-columns: auto minmax(0, 1fr); align-items: flex-start; gap: 8px !important; }
.capabilityOption input { width: auto; height: auto; margin-top: 3px; }
.capabilityOption > span { display: grid; gap: 3px; }
.capabilityOption b { font-size: 12px; font-weight: 500; }
.capabilitySettings { display: grid; gap: 8px; padding: 10px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px;
  header { display: flex; justify-content: space-between; gap: 8px; }
  b { font-size: 12px; }
}
.settingRow { display: grid; grid-template-columns: 82px minmax(0, 1fr); gap: 8px; align-items: center; color: var(--el-text-color-regular); font-size: 11px; }
.chips { display: flex; align-items: center; gap: 5px; flex-wrap: wrap;
  button { min-height: 26px; padding: 0 8px; border: 1px solid var(--el-border-color); border-radius: 5px; background: var(--el-bg-color); color: var(--el-text-color-regular); font: inherit; font-size: 10px; cursor: pointer; }
  button.active { border-color: var(--el-text-color-primary); background: var(--el-text-color-primary); color: var(--el-bg-color); }
  input[type=number] { width: 68px; height: 26px; }
}
.inlineCheck { display: flex !important; align-items: center; gap: 5px !important; white-space: nowrap; }
.inlineCheck input { width: auto; height: auto; }
.fieldPair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr)); gap: 10px; }
.formError { padding: 9px 10px; border: 1px solid var(--el-color-danger-light-7); border-radius: 7px; background: var(--el-color-danger-light-9); color: var(--el-color-danger); font-size: 11px; line-height: 1.5; }
.editorFooter { align-items: center; justify-content: flex-end; border-top: 1px solid var(--el-border-color-lighter);
  :deep(.el-button) { margin-left: 0; }
}
.primaryAction {
  --el-button-bg-color: var(--el-text-color-primary);
  --el-button-border-color: var(--el-text-color-primary);
  --el-button-text-color: var(--el-bg-color);
  --el-button-hover-bg-color: var(--el-text-color-regular);
  --el-button-hover-border-color: var(--el-text-color-regular);
  --el-button-hover-text-color: var(--el-bg-color);
  min-width: 94px;
  border-radius: 7px;
}
.editorSlide-enter-active, .editorSlide-leave-active { transition: transform .16s ease, opacity .16s ease; }
.editorSlide-enter-from, .editorSlide-leave-to { transform: translateX(18px); opacity: 0; }
@media (max-width: 760px) {
  .sideEditor { top: 0; width: 100%; height: calc(72vh - 38px); box-shadow: none; }
}
</style>
