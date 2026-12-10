<template>
  <transition name="editorSlide">
    <aside v-if="visible" class="sideEditor connectionEditor" aria-label="模型连接编辑">
      <header class="editorHead">
        <div><h4>{{ originalId ? "编辑模型连接" : "新增连接" }}</h4><p>配置连接身份、凭据和请求参数。</p></div>
        <el-button text circle :disabled="busy" aria-label="关闭连接编辑" @click="close"><icon-x :size="18" /></el-button>
      </header>

      <form :id="formId" class="editorBody" @submit.prevent="submit">
        <label>连接名称
          <el-input ref="nameInput" v-model="draft.name" maxlength="160" autocomplete="off" placeholder="例如：本机模拟 OpenAI" />
        </label>
        <label>协议类型
          <select v-model="draft.protocolId" :disabled="!!originalId" @change="protocolChanged">
            <option v-for="protocol in protocolOptions" :key="protocol.id" :value="protocol.id">
              {{ protocol.family }} · {{ protocol.displayName }}
            </option>
          </select>
          <small v-if="originalId">协议身份创建后不可切换；如需更换协议，请新建连接。</small>
        </label>
        <label>Endpoint
          <el-input
            v-if="draft.protocolId === 'kling-video'"
            :modelValue="draft.endpoint"
            readonly
            aria-label="Kling 固定 Endpoint">
            <template #suffix><icon-lock :size="15" /></template>
          </el-input>
          <el-input
            v-else
            v-model="draft.endpoint"
            maxlength="2048"
            placeholder="https://provider.example.test/v1"
            autocomplete="off"
            spellcheck="false" />
          <small v-if="draft.protocolId === 'kling-video'">固定使用 Kling 官方北京 Endpoint，页面不提供覆盖入口。</small>
          <small v-else-if="endpointPreview">有效地址：<code>{{ endpointPreview }}</code></small>
        </label>
        <small v-if="originalEndpoint && endpointChanged && keyAction === 'preserve'" class="fieldWarning">
          Endpoint 的有效语义发生变化，保存时会清除旧 Key。
        </small>

        <div class="fieldPair">
          <label>API Key
            <select v-model="keyAction" :disabled="!nativeCatalog">
              <option value="preserve">{{ credentialLabel }}</option>
              <option value="replace">设置新密钥</option>
              <option value="clear">清除密钥</option>
            </select>
          </label>
          <label v-if="keyAction === 'replace'">新 API Key
            <input v-model="secret" type="password" maxlength="4096" autocomplete="new-password" spellcheck="false" />
          </label>
        </div>
        <small class="securityHint"><icon-lock :size="14" />密钥不会进入模型配置快照，也不会在页面中重新显示。</small>

        <div class="editorActions">
          <el-button :disabled="busy || !!operation || !draft" @click="inspect('test')">测试连接</el-button>
          <el-button :disabled="busy || !!operation || !draft" @click="inspect('discover')">发现模型</el-button>
          <el-button v-if="operation" @click="resetOperation">取消检查</el-button>
        </div>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        <p v-if="error" class="formError" role="alert">{{ error }}</p>

        <details class="advanced">
          <summary>请求设置</summary>
          <div class="fieldPair">
            <label>超时（秒）<input v-model.number="draft.timeout" type="number" min="1" max="600" /></label>
            <label v-if="draft.protocolId !== 'kling-video'">重试次数<input v-model.number="draft.retries" type="number" min="0" max="5" /></label>
            <small v-else>Kling 不自动重试；不确定结果只查询原任务。</small>
          </div>
          <div v-if="draft.protocolId === 'anthropic-messages'" class="fieldPair">
            <label>Anthropic 版本<el-input v-model="draft.anthropicVersion" maxlength="32" /></label>
            <label>Anthropic Beta<el-input v-model="draft.anthropicBeta" maxlength="200" /></label>
          </div>
          <label v-else-if="draft.protocolId !== 'kling-video'">OpenAI 组织 ID<el-input v-model="draft.organization" maxlength="128" /></label>
          <div class="headerTitle">
            <b>自定义请求头</b>
            <el-button link :disabled="busy" @click="draft.headers.push({ name: '', value: '' })">
              <icon-plus :size="14" />添加
            </el-button>
          </div>
          <div v-for="(header, index) in draft.headers" :key="index" class="headerRow">
            <el-input v-model="header.name" aria-label="请求头名称" placeholder="名称" />
            <el-input v-model="header.value" aria-label="请求头值" placeholder="值（不含凭据）" />
            <el-button text circle :aria-label="`移除请求头 ${index + 1}`" @click="draft.headers.splice(index, 1)">
              <icon-trash :size="15" />
            </el-button>
          </div>
        </details>

        <div v-if="discoveredModels.length" class="discoveredModels">
          <b>选择要加入的模型</b>
          <label v-for="model in discoveredModels" :key="`${model.id}:${model.remoteModelId}`" class="discoveredModelOption">
            <input v-model="model.selected" type="checkbox" />
            <span><b>{{ model.displayName || model.remoteModelId }}</b><small>{{ model.remoteModelId }} · {{ model.capabilities.map(capability => capability.id).join(" / ") }}</small></span>
          </label>
          <small>仅所选模型会随连接保存加入；也可以先保存连接，再从连接行单独添加模型。</small>
        </div>
      </form>

      <footer class="editorFooter">
        <el-button :disabled="busy" @click="close">取消</el-button>
        <el-button class="primaryAction" type="primary" :disabled="busy" :loading="busy" nativeType="submit" :form="formId">
          保存连接
        </el-button>
      </footer>
    </aside>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId } from "vue";
import { IconLock, IconPlus, IconTrash, IconX } from "@tabler/icons-vue";
import {
  canonicalEffectiveEndpoint,
  emptyConnection,
  endpointSemanticallyEqual,
  inspectCatalog,
  nativeCatalog,
  newConnectionId,
  protocolOptions,
  type CatalogChange,
  type CatalogInspectConnection,
  type CatalogSnapshotV2,
  type Connection,
  type ConnectionEditorInput,
  type JsonValue,
  type Model,
  type ModelEditorInput,
  type ProtocolId,
} from "./catalogPreview";

type HeaderForm = { name: string; value: string };
type DiscoveredModel = ModelEditorInput & { selected: boolean };
type ConnectionForm = {
  id: string;
  name: string;
  protocolId: ProtocolId;
  endpoint: string;
  enabled: boolean;
  timeout: number;
  retries: number;
  organization: string;
  anthropicVersion: string;
  anthropicBeta: string;
  headers: HeaderForm[];
  keyStatus?: "stored" | "unavailable";
};
type TestPayload = { connectionId: string; result: { state: "testing" | "success" | "error"; message?: string; synthetic?: boolean } };

const { busy } = defineProps<{ busy: boolean }>();
const emit = defineEmits<{
  apply: [request: CatalogChange];
  reload: [];
  openChange: [open: boolean];
  testResult: [payload: TestPayload];
}>();
const visible = ref(false);
const draft = ref<ConnectionForm>(connectionForm("openai-completions"));
const originalId = ref("");
const originalEndpoint = ref("");
const revision = ref(0);
const models = ref<ModelEditorInput[]>([]);
const discoveredModels = ref<DiscoveredModel[]>([]);
const error = ref("");
const notice = ref("");
const secret = ref("");
const keyAction = ref<"preserve" | "replace" | "clear">("preserve");
const operation = shallowRef<AbortController>();
const nameInput = ref<{ focus?: () => void }>();
const formId = useId();

const endpointPreview = computed(() => {
  if (!draft.value?.endpoint) return "";
  try {
    return canonicalEffectiveEndpoint(draft.value.protocolId, draft.value.endpoint);
  } catch {
    return "";
  }
});
const endpointChanged = computed(() => !!draft.value && !!originalEndpoint.value
  && !endpointSemanticallyEqual(draft.value.protocolId, originalEndpoint.value, draft.value.endpoint));
const credentialLabel = computed(() => draft.value?.keyStatus === "unavailable"
  ? "密钥不可解锁，请替换或清除"
  : draft.value?.keyStatus === "stored" ? "保留已保护的密钥" : "未设置");

function headersFromConfig(config: Record<string, JsonValue>) {
  if (!Array.isArray(config.headers)) return [];
  return config.headers.flatMap(value => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const header = value as Record<string, JsonValue>;
    return typeof header.name === "string" && typeof header.value === "string"
      ? [{ name: header.name, value: header.value }]
      : [];
  });
}
function formFromConnection(connection: Connection, keyStatus?: "stored" | "unavailable"): ConnectionForm {
  return {
    id: connection.id,
    name: connection.name,
    protocolId: connection.protocolId,
    endpoint: connection.endpoint,
    enabled: connection.enabled,
    timeout: typeof connection.config.timeout === "number" ? connection.config.timeout : 60,
    retries: typeof connection.config.retries === "number" ? connection.config.retries : 0,
    organization: typeof connection.config.organization === "string" ? connection.config.organization : "",
    anthropicVersion: typeof connection.config.anthropicVersion === "string" ? connection.config.anthropicVersion : "2023-06-01",
    anthropicBeta: typeof connection.config.anthropicBeta === "string" ? connection.config.anthropicBeta : "",
    headers: headersFromConfig(connection.config),
    keyStatus,
  };
}
function connectionForm(protocolId: ProtocolId, name = ""): ConnectionForm {
  const defaults = emptyConnection(protocolId);
  return {
    id: newConnectionId(),
    name: name || defaults.name,
    protocolId,
    endpoint: defaults.endpoint,
    enabled: true,
    timeout: typeof defaults.config.timeout === "number" ? defaults.config.timeout : 60,
    retries: typeof defaults.config.retries === "number" ? defaults.config.retries : 0,
    organization: "",
    anthropicVersion: typeof defaults.config.anthropicVersion === "string" ? defaults.config.anthropicVersion : "2023-06-01",
    anthropicBeta: "",
    headers: [],
  };
}
function modelEditorInput(model: Model): ModelEditorInput {
  return {
    id: model.id,
    remoteModelId: model.remoteModelId,
    displayName: model.displayName,
    enabled: model.enabled,
    capabilities: JSON.parse(JSON.stringify(model.capabilities)),
    ...(model.limits ? { limits: JSON.parse(JSON.stringify(model.limits)) } : {}),
  };
}
function discoveredModelInput(model: DiscoveredModel): ModelEditorInput {
  return {
    id: model.id,
    remoteModelId: model.remoteModelId,
    displayName: model.displayName,
    enabled: model.enabled,
    capabilities: JSON.parse(JSON.stringify(model.capabilities)),
    ...(model.limits ? { limits: JSON.parse(JSON.stringify(model.limits)) } : {}),
  };
}
async function open(
  atRevision: number,
  connection?: Connection,
  connectionModels: Model[] = [],
  keyStatus?: "stored" | "unavailable",
) {
  resetOperation();
  revision.value = atRevision;
  originalId.value = connection?.id ?? "";
  originalEndpoint.value = connection?.endpoint ?? "";
  draft.value = connection ? formFromConnection(connection, keyStatus) : connectionForm("openai-completions");
  models.value = connectionModels.map(modelEditorInput);
  discoveredModels.value = [];
  error.value = "";
  notice.value = "";
  secret.value = "";
  keyAction.value = "preserve";
  visible.value = true;
  emit("openChange", true);
  await nextTick();
  nameInput.value?.focus?.();
}
function reopen(snapshot: CatalogSnapshotV2) {
  const connection = snapshot.catalog.connections.find(item => item.id === originalId.value);
  if (!connection) return open(snapshot.revision);
  void open(
    snapshot.revision,
    connection,
    snapshot.catalog.models.filter(model => model.connectionId === connection.id),
    snapshot.credentialStatus[connection.id],
  );
}
function close() {
  resetOperation();
  visible.value = false;
  secret.value = "";
  emit("openChange", false);
}
function resetOperation() {
  operation.value?.abort();
  operation.value = undefined;
}
function protocolChanged() {
  if (!draft.value || originalId.value) return;
  const next = connectionForm(draft.value.protocolId, draft.value.name);
  next.id = draft.value.id;
  draft.value = next;
  models.value = [];
  discoveredModels.value = [];
}
function configFromForm(value: ConnectionForm): Record<string, JsonValue> {
  const config: Record<string, JsonValue> = {
    timeout: value.timeout,
    retries: value.protocolId === "kling-video" ? 0 : value.retries,
    headers: value.headers.map(header => ({ name: header.name, value: header.value })),
  };
  if (value.protocolId === "anthropic-messages") {
    config.anthropicVersion = value.anthropicVersion;
    config.anthropicBeta = value.anthropicBeta;
  } else if (value.protocolId !== "kling-video") {
    config.organization = value.organization;
  }
  return config;
}
function inspectConnection(value: ConnectionForm): CatalogInspectConnection {
  return {
    id: value.id,
    name: value.name,
    protocolId: value.protocolId,
    endpoint: value.endpoint,
    config: configFromForm(value),
  };
}
async function inspect(action: "discover" | "test") {
  if (!draft.value || operation.value) return;
  const owner = operation.value = new AbortController();
  error.value = "";
  notice.value = action === "test" ? "正在测试连接…" : "正在发现模型…";
  if (action === "test") {
    emit("testResult", { connectionId: draft.value.id, result: { state: "testing" } });
  }
  try {
    const result = await inspectCatalog(
      action,
      inspectConnection(draft.value),
      keyAction.value === "replace" ? secret.value : undefined,
      owner.signal,
    );
    if (owner.signal.aborted || !draft.value) return;
    if (result.models) {
      const existing = new Set([...models.value, ...discoveredModels.value].map(model => `${model.id}:${model.remoteModelId}`));
      const additions = result.models.filter(model => !existing.has(`${model.id}:${model.remoteModelId}`));
      discoveredModels.value.push(...additions.map(model => ({ ...model, selected: true })));
      const sourceLabel = result.source === "synthetic" ? "本机模拟发现"
        : result.source === "builtin" ? "内置目录读取" : "发现";
      notice.value = additions.length ? `${sourceLabel}到 ${additions.length} 个模型，请选择后保存连接。` : "没有新的模型。";
    } else {
      notice.value = result.message || result.output || "连接检查完成。";
    }
    if (action === "test") {
      emit("testResult", {
        connectionId: draft.value.id,
        result: {
          state: result.success === false ? "error" : "success",
          message: notice.value,
          synthetic: result.source === "synthetic",
        },
      });
    }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "连接检查失败。";
    if (!owner.signal.aborted) {
      error.value = message;
      if (action === "test" && draft.value) {
        emit("testResult", { connectionId: draft.value.id, result: { state: "error", message } });
      }
    }
  } finally {
    if (operation.value === owner) operation.value = undefined;
  }
}
function submit() {
  if (!draft.value || busy) return;
  try {
    if (!draft.value.name.trim()) throw new Error("请填写连接名称。");
    if (!draft.value.endpoint.trim()) throw new Error("请填写 Endpoint。");
    if (keyAction.value === "replace" && !secret.value.trim()) throw new Error("请输入新的 API Key。");
    const connection: ConnectionEditorInput = {
      name: draft.value.name,
      protocolId: draft.value.protocolId,
      endpoint: draft.value.endpoint,
      enabled: draft.value.enabled,
      config: configFromForm(draft.value),
    };
    error.value = "";
    emit("apply", {
      kind: "connection",
      revision: revision.value,
      connectionId: draft.value.id,
      connection,
      models: [...models.value, ...discoveredModels.value.filter(model => model.selected).map(discoveredModelInput)],
      credentialAction: keyAction.value,
      ...(keyAction.value === "replace" ? { secret: secret.value } : {}),
    });
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "模型连接配置无效。";
  }
}
function showError(message: string) {
  error.value = message;
}

onBeforeUnmount(resetOperation);
defineExpose({ open, reopen, close, showError });
</script>

<!--
<template>
  <transition name="editorSlide">
    <aside v-if="visible" class="sideEditor connectionEditor" aria-label="模型连接编辑">
      <header class="editorHead">
        <div><h4>{{ originalId ? "编辑模型连接" : "新增连接" }}</h4><p>配置连接身份、凭据和请求参数。</p></div>
        <el-button text circle :disabled="busy" aria-label="关闭连接编辑" @click="close"><icon-x :size="18" /></el-button>
      </header>

      <form :id="formId" class="editorBody" @submit.prevent="submit">
        <label>连接名称
          <el-input ref="nameInput" v-model="draft.name" maxlength="160" autocomplete="off" placeholder="例如：本机模拟 OpenAI" />
        </label>
        <label>协议类型
          <select v-model="draft.protocolId" :disabled="!!originalId" @change="protocolChanged">
            <option v-for="protocol in protocolOptions" :key="protocol.id" :value="protocol.id">
              {{ protocol.family }} · {{ protocol.displayName }}
            </option>
          </select>
          <small v-if="originalId">协议身份创建后不可切换；如需更换协议，请新建连接。</small>
        </label>
        <label>Endpoint
          <el-input v-if="draft.protocolId === 'kling-video'" :modelValue="draft.endpoint" readonly aria-label="Kling 固定 Endpoint">
            <template #suffix><icon-lock :size="15" /></template>
          </el-input>
          <el-input v-else v-model="draft.endpoint" maxlength="2048" placeholder="https://provider.example.test/v1" autocomplete="off" spellcheck="false" />
          <small v-if="draft.protocolId === 'kling-video'">固定使用 Kling 官方北京 Endpoint，页面不提供覆盖入口。</small>
          <small v-else-if="endpointPreview">有效地址：<code>{{ endpointPreview }}</code></small>
        </label>
        <small v-if="originalEndpoint && endpointChanged && keyAction === 'preserve'" class="fieldWarning">
          Endpoint 的有效语义发生变化，保存时会清除旧 Key。
        </small>

        <div class="fieldPair">
          <label>API Key
            <select v-model="keyAction" :disabled="!nativeCatalog">
              <option value="preserve">{{ credentialLabel }}</option>
              <option value="replace">设置新密钥</option>
              <option value="clear">清除密钥</option>
            </select>
          </label>
          <label v-if="keyAction === 'replace'">新 API Key
            <input v-model="secret" type="password" maxlength="4096" autocomplete="new-password" spellcheck="false" />
          </label>
        </div>
        <small class="securityHint"><icon-lock :size="14" />密钥不会进入模型配置快照，也不会在页面中重新显示。</small>

        <div class="editorActions">
          <el-button :disabled="busy || !!operation || !draft" @click="inspect('test')">测试连接</el-button>
          <el-button :disabled="busy || !!operation || !draft" @click="inspect('discover')">发现模型</el-button>
          <el-button v-if="operation" @click="resetOperation">取消检查</el-button>
        </div>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        <p v-if="error" class="formError" role="alert">{{ error }}</p>

        <details class="advanced">
          <summary>请求设置</summary>
          <div class="fieldPair">
            <label>超时（秒）<input v-model.number="draft.timeout" type="number" min="1" max="600" /></label>
            <label v-if="draft.protocolId !== 'kling-video'">重试次数<input v-model.number="draft.retries" type="number" min="0" max="5" /></label>
            <small v-else>Kling 不自动重试；不确定结果只查询原任务。</small>
          </div>
          <div v-if="draft.protocolId === 'anthropic-messages'" class="fieldPair">
            <label>Anthropic 版本<el-input v-model="draft.anthropicVersion" maxlength="32" /></label>
            <label>Anthropic Beta<el-input v-model="draft.anthropicBeta" maxlength="200" /></label>
          </div>
          <label v-else-if="draft.protocolId !== 'kling-video'">OpenAI 组织 ID<el-input v-model="draft.organization" maxlength="128" /></label>
          <div class="headerTitle">
            <b>自定义请求头</b>
            <el-button link :disabled="busy" @click="draft.headers.push({ name: '', value: '' })"><icon-plus :size="14" />添加</el-button>
          </div>
          <div v-for="(header, index) in draft.headers" :key="index" class="headerRow">
            <el-input v-model="header.name" aria-label="请求头名称" placeholder="名称" />
            <el-input v-model="header.value" aria-label="请求头值" placeholder="值（不含凭据）" />
            <el-button text circle :aria-label="`移除请求头 ${index + 1}`" @click="draft.headers.splice(index, 1)">
              <icon-trash :size="15" />
            </el-button>
          </div>
        </details>

        <div v-if="discoveredModels.length" class="discoveredModels">
          <b>待加入模型</b>
          <span v-for="model in discoveredModels" :key="`${model.id}:${model.remoteModelId}`">{{ model.displayName || model.remoteModelId }}</span>
          <small>保存连接后同步加入模型目录。</small>
        </div>
      </form>

      <footer class="editorFooter">
        <el-button :disabled="busy" @click="close">取消</el-button>
        <el-button class="primaryAction" type="primary" :disabled="busy" :loading="busy" nativeType="submit" :form="formId">保存连接</el-button>
      </footer>
    </aside>
  </transition>
</template>
-->

<style scoped lang="scss">
.sideEditor {
  position: absolute;
  z-index: 12;
  top: 42px;
  right: 0;
  bottom: auto;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: min(390px, 100%);
  height: calc(72vh - 170px);
  min-height: 420px;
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
.editorBody code { overflow-wrap: anywhere; }
.fieldPair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 10px; }
.fieldWarning { color: var(--el-color-warning-dark-2) !important; }
.securityHint { display: flex; align-items: center; gap: 5px; }
.editorActions { display: flex; gap: 7px; flex-wrap: wrap;
  :deep(.el-button) { margin-left: 0; }
}
.notice, .formError { padding: 9px 10px; border-radius: 7px; font-size: 11px; line-height: 1.5; }
.notice { background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); }
.formError { border: 1px solid var(--el-color-danger-light-7); background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.advanced { padding: 10px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px;
  summary { cursor: pointer; color: var(--el-text-color-primary); font-size: 12px; }
  > :not(summary) { margin-top: 10px; }
}
.headerTitle, .headerRow { display: flex; align-items: center; gap: 6px; }
.headerTitle { justify-content: space-between; }
.headerRow { :deep(.el-input) { min-width: 0; } }
.discoveredModels { display: grid; gap: 6px; padding: 10px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px;
  b { font-size: 12px; }
}
.discoveredModelOption { display: flex !important; grid-template-columns: auto minmax(0, 1fr); align-items: flex-start; gap: 8px !important; padding: 7px; border-radius: 5px; background: var(--el-fill-color-light);
  input { width: auto; height: auto; margin-top: 2px; }
  > span { display: grid; gap: 2px; }
  b { font-size: 11px; font-weight: 500; }
}
.editorFooter { justify-content: flex-end; border-top: 1px solid var(--el-border-color-lighter);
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
