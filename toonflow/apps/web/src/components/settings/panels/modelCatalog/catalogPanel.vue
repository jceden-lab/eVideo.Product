<template>
  <div ref="scrollRoot" class="modelCatalog" :class="{ editorOpen: sideEditorOpen }">
    <nav class="modelTabs" role="tablist" aria-label="模型配置页面">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id">
        {{ tab.label }}
      </button>
    </nav>

    <p v-if="error" class="catalogError" role="alert">
      <span>{{ error }}</span>
      <el-button link type="primary" :disabled="busy" @click="load">重新读取</el-button>
    </p>

    <div v-if="!ready" class="loadingState" aria-live="polite">正在读取本机模型配置…</div>

    <div v-else class="tabSurface">
      <p class="hintBar scopeNotice" role="note">当前支持：对话、识图（需在模型中启用“识图”能力）、Kling 图片与视频、HappyWan 视频。转写与音频生成暂未支持。</p>
      <section v-if="activeTab === 'connections'" class="tabPanel" role="tabpanel">
        <header class="panelHead">
          <div>
            <h4>模型连接</h4>
            <p>管理 AI 服务连接，并为每个连接配置可用模型。</p>
          </div>
          <el-button class="primaryAction" :disabled="busy || catalogReadOnly" @click="openConnection()">
            <icon-plus :size="15" />新增连接
          </el-button>
        </header>

        <el-table
          :data="activeConnections"
          rowKey="id"
          class="modelTable connectionTable"
          emptyText="尚未添加模型连接"
          :aria-label="'模型连接列表'">
          <el-table-column label="连接名称" min-width="148">
            <template #default="{ row }">
              <div class="nameCell">
                <span class="nameMark">{{ row.name.slice(0, 1) }}</span>
                <span><b :title="row.name">{{ row.name }}</b><small>{{ modelsFor(row).length }} 个模型</small></span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="协议类型" width="104">
            <template #default="{ row }">
              <span class="protocolName" :title="protocolDescriptor(row).displayName">{{ protocolDescriptor(row).displayName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="Endpoint" min-width="108">
            <template #default="{ row }"><code class="endpoint" :title="row.endpoint">{{ row.endpoint }}</code></template>
          </el-table-column>
          <el-table-column label="状态" width="86">
            <template #default="{ row }">
              <span class="stateBadge" :class="connectionState(row).tone">{{ connectionState(row).label }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="262" align="right">
            <template #default="{ row }">
              <div class="rowActions">
                <el-button link :disabled="busy || !row.enabled" @click="testConnection(row)">测试连接</el-button>
                <el-button link :disabled="busy || catalogReadOnly" @click="openConnection(row)">编辑</el-button>
                <el-button v-if="row.protocolId === 'kling-video' || row.protocolId === 'happywan-video'" link :disabled="busy || catalogReadOnly || !row.enabled" @click="openModelForConnection(row)">添加模型</el-button>
                <el-button link :disabled="busy || catalogReadOnly" @click="archiveConnection(row)">归档</el-button>
                <el-button v-if="klingModels.some(item => item.connectionId === row.id)" link :disabled="busy || catalogReadOnly || !row.enabled" @click="openKlingTests(row)">
                  任务测试
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </section>

      <section v-else-if="activeTab === 'catalog'" class="tabPanel" role="tabpanel">
        <header class="panelHead">
          <div>
            <h4>模型目录</h4>
            <p>管理已配置连接中的 AI 模型，查看能力并维护参数。</p>
          </div>
          <el-button class="primaryAction" :disabled="busy || catalogReadOnly || !activeConnections.length" @click="openModel()">
            <icon-plus :size="15" />新增模型
          </el-button>
        </header>

        <div class="statsStrip" aria-label="模型统计">
          <span>模型总数 <b>{{ activeModels.length }}</b></span>
          <span>已启用 <b>{{ activeModels.filter(model => model.enabled).length }}</b></span>
          <span>支持视频生成 <b>{{ activeModels.filter(model => hasCapability(model, 'video')).length }}</b></span>
          <span>支持图像生成 <b>{{ activeModels.filter(model => hasCapability(model, 'image')).length }}</b></span>
        </div>

        <div class="filterBar">
          <el-input v-model="modelQuery" clearable placeholder="搜索模型名称或 Model ID" aria-label="搜索模型">
            <template #prefix><icon-search :size="15" /></template>
          </el-input>
          <el-select v-model="connectionFilter" aria-label="筛选连接">
            <el-option label="全部连接" value="all" />
            <el-option v-for="connection in activeConnections" :key="connection.id" :label="connection.name" :value="connection.id" />
          </el-select>
          <el-select v-model="capabilityFilter" aria-label="筛选能力">
            <el-option label="全部能力" value="all" />
            <el-option v-for="capability in capabilityOptions" :key="capability.id" :label="capabilityLabel(capability.id)" :value="capability.id" />
          </el-select>
          <el-select v-model="statusFilter" aria-label="筛选状态">
            <el-option label="全部状态" value="all" />
            <el-option label="已启用" value="enabled" />
            <el-option label="已停用" value="disabled" />
          </el-select>
        </div>

        <el-table
          :data="filteredModels"
          :rowKey="modelRowKey"
          class="modelTable catalogTable"
          :emptyText="activeModels.length ? '没有符合筛选条件的模型' : '尚未添加模型'"
          aria-label="模型目录列表">
          <el-table-column label="模型名称" min-width="156">
            <template #default="{ row }">
              <div class="nameCell">
                <span class="nameMark modelMark"><icon-cube :size="16" /></span>
                <span><b :title="row.displayName || row.id">{{ row.displayName || row.id }}</b><small>{{ row.id }}</small></span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="remoteModelId" label="Model ID" min-width="104" showOverflowTooltip />
          <el-table-column label="所属连接" min-width="94">
            <template #default="{ row }">{{ modelConnection(row)?.name ?? "连接不存在" }}</template>
          </el-table-column>
          <el-table-column label="能力" width="168">
            <template #default="{ row }">
              <div class="capabilities">
                <span
                  v-for="capability in row.capabilities"
                  :key="capability.id"
                  :class="{ synthetic: capabilityExecutionKind(row, capability) === 'synthetic' }">
                  {{ capabilityLabel(capability.id) }}<template v-if="capabilityExecutionKind(row, capability) === 'synthetic'"> · 本机合成（仅测试）</template>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="92">
            <template #default="{ row }">
              <div class="stateCell">
                <el-switch
                  :modelValue="row.enabled"
                  inlinePrompt
                  :disabled="busy || catalogReadOnly"
                  @change="value => toggleModel(row, value === true)" />
                <small class="switchLabel">{{ row.enabled ? "启用" : "停用" }}</small>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="96" align="right">
            <template #default="{ row }">
              <div class="rowActions">
                <el-button link :disabled="busy || catalogReadOnly" @click="openModel(row)">编辑</el-button>
                <el-button link :disabled="busy || catalogReadOnly" @click="archiveModel(row)">归档</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </section>

      <section v-else class="tabPanel" role="tabpanel">
        <header class="panelHead">
          <div>
            <h4>默认模型</h4>
            <p>为不同 AI 创作任务指定默认模型；未配置的类型不会自动替换。</p>
          </div>
        </header>

        <p class="hintBar">默认模型仅从已启用、支持对应能力且当前版本可实际执行的模型中选择。</p>

        <div class="defaultList">
          <div v-for="role in choices" :key="role.id" class="defaultRow">
            <div class="roleIdentity">
              <span class="roleIcon"><component :is="role.icon" :size="19" /></span>
              <span><b>{{ role.title }}</b><small>{{ role.description }}</small></span>
            </div>
            <div class="rolePicker">
              <select
                :value="defaultDraft[role.id] ?? ''"
                :disabled="busy || catalogReadOnly"
                :aria-label="`${role.title}默认模型`"
                @change="updateDefaultDraft(role.id, $event)">
                <option value="">未配置</option>
                <option v-for="option in role.options" :key="option.key" :value="option.key">
                  {{ option.modelName }} · {{ option.connectionName }}{{ option.executionKind === "synthetic" ? " · 本机合成（仅测试）" : "" }}
                </option>
              </select>
              <small v-if="draftOption(role)">
                所属连接：{{ draftOption(role)?.connectionName }}
              </small>
              <small v-else-if="!role.options.length">没有可执行的匹配模型，请先启用支持该能力的模型。</small>
              <small v-else>当前未配置默认模型。</small>
            </div>
          </div>
        </div>

        <footer class="defaultFooter">
          <small>默认模型修改后对后续新任务生效，已创建任务不受影响。</small>
          <div>
            <el-button :disabled="busy || !defaultsDirty" @click="resetDefaultDraft">取消</el-button>
            <el-button class="primaryAction" :disabled="busy || catalogReadOnly || !defaultsDirty" :loading="busy" @click="saveDefaults">
              保存设置
            </el-button>
          </div>
        </footer>
      </section>
    </div>

    <providerDrawer
      ref="connectionDrawer"
      :busy="busy"
      @openChange="sideEditorOpen = $event"
      @apply="change($event, 'connection')"
      @reload="loadDraftRevision"
      @testResult="updateConnectionTest" />
    <modelEditorDrawer
      ref="editorDrawer"
      :busy="busy"
      :connections="activeConnections"
      :models="activeModels"
      @openChange="sideEditorOpen = $event"
      @apply="saveModel" />

    <el-dialog v-model="klingDialogVisible" title="Kling Video 任务测试" width="min(1120px, calc(100vw - 64px))" appendToBody>
      <klingTestPanel :models="klingDialogModels" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  IconCube,
  IconMessage,
  IconMovie,
  IconPhoto,
  IconPhotoPlus,
  IconPlus,
  IconSearch,
} from "@tabler/icons-vue";
import providerDrawer from "./providerDrawer.vue";
import modelEditorDrawer from "./modelEditorDrawer.vue";
import klingTestPanel from "./klingTestPanel.vue";
import {
  capabilityOptions,
  catalogChangeImpact,
  defaultCandidates,
  getProtocolDescriptor,
  inspectCatalog,
  isKlingVideoProfile,
  nativeCatalog,
  readCatalog,
  resolveAdapter,
  saveCatalog,
  type CapabilityId,
  type CatalogChange,
  type CatalogSnapshotV2,
  type Connection,
  type Model,
  type ModelCapability,
  type ModelEditorInput,
  type SelectableCapabilityId,
} from "./catalogPreview";

type CatalogTab = "connections" | "catalog" | "defaults";
type TestState = { state: "testing" | "success" | "error"; message?: string; synthetic?: boolean };

const tabs = computed<{ id: CatalogTab; label: string }[]>(() => [
  { id: "connections", label: translate("模型连接") },
  { id: "catalog", label: translate("模型目录") },
  { id: "defaults", label: translate("默认模型") },
]);

const rolePresentation = computed(() => ({
  chat: { title: "Chat", description: translate("用于对话、文本理解和指令响应。"), icon: IconMessage },
  vision: { title: "Vision", description: translate("用于图像理解、识别和视觉问答。"), icon: IconPhoto },
  image: { title: "Image", description: translate("用于 AI 图像生成和参考图创作。"), icon: IconPhotoPlus },
  video: { title: "Video", description: translate("用于 AI 视频生成和素材编辑。"), icon: IconMovie },
}) satisfies Record<SelectableCapabilityId, { title: string; description: string; icon: unknown }>);

const connectionDrawer = ref<InstanceType<typeof providerDrawer>>();
const editorDrawer = ref<InstanceType<typeof modelEditorDrawer>>();
const scrollRoot = ref<HTMLElement>();
const activeTab = ref<CatalogTab>("connections");
const catalog = ref<CatalogSnapshotV2>({
  revision: 0,
  schemaVersion: 2,
  writeEpoch: 1,
  catalog: { connections: [], models: [], defaults: {} },
  credentialRefs: {},
  credentialStatus: {},
  compatibility: { catalogReadOnly: false, unavailable: [] },
  buildScope: "test",
});
const busy = ref(false);
const ready = ref(false);
const error = ref("");
const sideEditorOpen = ref(false);
const modelQuery = ref("");
const connectionFilter = ref("all");
const capabilityFilter = ref<CapabilityId | "all">("all");
const statusFilter = ref<"all" | "enabled" | "disabled">("all");
const defaultDraft = ref<Partial<Record<CapabilityId, string>>>({});
const connectionTests = ref<Record<string, TestState>>({});
const klingDialogVisible = ref(false);
const klingDialogConnectionId = ref("");

const activeConnections = computed(() => catalog.value.catalog.connections.filter(connection => connection.archivedAt == null));
const activeModels = computed(() => catalog.value.catalog.models.filter(model => model.archivedAt == null));
const catalogReadOnly = computed(() => catalog.value.compatibility.catalogReadOnly);
const choices = computed(() => capabilityOptions.map(role => {
  const selected = catalog.value.catalog.defaults[role.id];
  return {
    ...role,
    ...rolePresentation.value[role.id],
    selected: selected ? JSON.stringify([selected.connectionId, selected.modelId]) : "",
    options: defaultCandidates(catalog.value.catalog, role.id, catalog.value.buildScope).filter(option =>
      option.executionKind === "synthetic"
      || !option.credentialRequired
      || catalog.value.credentialStatus[option.reference.connectionId] === "stored"),
  };
}));
const defaultsDirty = computed(() => choices.value.some(role => (defaultDraft.value[role.id] ?? "") !== role.selected));
const filteredModels = computed(() => {
  const query = modelQuery.value.trim().toLowerCase();
  return activeModels.value.filter(model => {
    const connection = modelConnection(model);
    const matchesQuery = !query || [model.displayName, model.id, model.remoteModelId, connection?.name]
      .some(value => value?.toLowerCase().includes(query));
    const matchesConnection = connectionFilter.value === "all" || model.connectionId === connectionFilter.value;
    const matchesCapability = capabilityFilter.value === "all" || model.capabilities.some(capability => capability.id === capabilityFilter.value);
    const matchesStatus = statusFilter.value === "all" || statusFilter.value === (model.enabled ? "enabled" : "disabled");
    return matchesQuery && matchesConnection && matchesCapability && matchesStatus;
  });
});
const klingModels = computed(() => activeConnections.value.flatMap(connection => {
  if (connection.protocolId !== "kling-video") return [];
  return activeModels.value
    .filter(model => model.connectionId === connection.id && model.enabled
      && model.capabilities.some(capability => capability.id === "video"
        && isKlingVideoProfile(capability.profile?.id)))
    .map(model => ({
      connectionId: connection.id,
      connectionName: connection.name,
      modelId: model.id,
      modelLabel: model.displayName || model.id,
      keyStatus: catalog.value.credentialStatus[connection.id],
      connection,
      model,
    }));
}));
const klingDialogModels = computed(() => klingModels.value.filter(item => item.connectionId === klingDialogConnectionId.value));

function capabilityLabel(id: CapabilityId) {
  return {
    chat: translate("对话"), vision: translate("识图"), image: translate("生图"),
    video: translate("生视频"), transcription: translate("转写"),
  }[id] ?? id;
}
function hasCapability(value: unknown, id: CapabilityId) {
  return (value as Model).capabilities.some(capability => capability.id === id);
}
// 能力徽标区分真实适配器与仅用于工程测试的本机合成适配器，避免把合成能力当作真实能力展示。
function capabilityExecutionKind(value: unknown, capability: ModelCapability) {
  const connection = modelConnection(value);
  if (!connection) return "unavailable";
  const resolution = resolveAdapter({
    protocolId: connection.protocolId,
    capabilityId: capability.id,
    profile: capability.profile,
    buildScope: catalog.value.buildScope,
  });
  return resolution.status === "resolved" ? resolution.adapter.executionKind : "unavailable";
}
function modelConnection(value: unknown) {
  return catalog.value.catalog.connections.find(connection => connection.id === (value as Model).connectionId);
}
function modelRowKey(model: Model) {
  return `${model.connectionId}:${model.id}`;
}
function modelsFor(value: unknown) {
  return activeModels.value.filter(model => model.connectionId === (value as Connection).id);
}
function protocolDescriptor(value: unknown) {
  return getProtocolDescriptor((value as Connection).protocolId);
}
function connectionState(value: unknown) {
  const connection = value as Connection;
  const test = connectionTests.value[connection.id];
  if (!connection.enabled) return { label: translate("已停用"), tone: "muted" };
  if (test?.state === "testing") return { label: translate("测试中"), tone: "pending" };
  if (test?.state === "success") {
    if (!test.synthetic) return { label: translate("可用"), tone: "success" };
    return nativeCatalog ? { label: translate("配置通过"), tone: "success" } : { label: translate("未验证"), tone: "muted" };
  }
  if (test?.state === "error") return { label: translate("测试失败"), tone: "danger" };
  if (catalog.value.credentialStatus[connection.id] === "unavailable") return { label: translate("凭据异常"), tone: "danger" };
  if (getProtocolDescriptor(connection.protocolId).credentialRequired && !catalog.value.credentialStatus[connection.id]) {
    return { label: translate("待配置"), tone: "muted" };
  }
  return { label: translate("未测试"), tone: "muted" };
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
function modelsForChange(connection: Connection, override?: (model: Model) => ModelEditorInput) {
  return modelsFor(connection).map(model => override ? override(model) : modelEditorInput(model));
}
function connectionChange(connection: Connection, models: ModelEditorInput[]): CatalogChange {
  return {
    kind: "connection",
    revision: catalog.value.revision,
    connectionId: connection.id,
    connection: {
      name: connection.name,
      protocolId: connection.protocolId,
      endpoint: connection.endpoint,
      enabled: connection.enabled,
      config: JSON.parse(JSON.stringify(connection.config)),
    },
    models,
    credentialAction: "preserve",
  };
}
function previewKeys() {
  return Object.fromEntries(Object.keys(catalog.value.credentialRefs).map(id => [id, "stored"])) as Record<string, string>;
}
function syncDefaultDraft() {
  defaultDraft.value = Object.fromEntries(choices.value.map(role => [role.id, role.selected])) as Partial<Record<CapabilityId, string>>;
}
function draftOption(role: typeof choices.value[number]) {
  return role.options.find(option => option.key === (defaultDraft.value[role.id] ?? ""));
}
async function confirmImpact(request: CatalogChange, title: string) {
  const impact = catalogChangeImpact(catalog.value.catalog, request, previewKeys(), catalog.value.buildScope);
  if (!impact.affectedDefaults.length) return request;
  const labels = impact.affectedDefaults.map(id => capabilityLabel(id));
  await ElMessageBox.confirm(
    `以下默认项会变为“未配置”：${labels.join("、")}。不会自动选择替代模型，已有项目引用也不会被改写。`,
    title,
    { confirmButtonText: "确认", cancelButtonText: "取消", type: "warning" },
  );
  return { ...request, confirmDefaultClear: true } as CatalogChange;
}
// 模型配置失败时附带稳定的错误码，便于支持与排查（不含路径、输入值或凭据）。
function catalogErrorText(cause: unknown, fallback: string) {
  if (!(cause instanceof Error)) return fallback;
  const code = (cause as Error & { code?: unknown }).code;
  return typeof code === "string" && code ? `${cause.message}（${code}）` : cause.message;
}
async function load() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    catalog.value = await readCatalog();
    ready.value = true;
    syncDefaultDraft();
  } catch (cause) {
    error.value = catalogErrorText(cause, "读取模型配置失败。");
  } finally {
    busy.value = false;
  }
}
async function loadDraftRevision() {
  await load();
  if (!error.value) connectionDrawer.value?.reopen(catalog.value);
  else connectionDrawer.value?.showError(error.value);
}
onMounted(load);

async function change(request: CatalogChange, editing: "connection" | "model" | false = false): Promise<boolean> {
  if (busy.value) return false;
  busy.value = true;
  error.value = "";
  try {
    const confirmed = await confirmImpact(request, request.kind === "default" ? "修改默认模型？" : "保存模型配置？");
    catalog.value = await saveCatalog(confirmed);
    // 连接一旦被修改（名称、Endpoint、凭据动作等），旧的连接测试结论不再代表当前配置，必须失效。
    if (request.kind === "connection" || request.kind === "archiveConnection") {
      connectionTests.value = Object.fromEntries(
        Object.entries(connectionTests.value).filter(([id]) => id !== request.connectionId),
      );
    }
    if (editing === "connection") connectionDrawer.value?.close();
    if (editing === "model") editorDrawer.value?.close();
    if (!editing) syncDefaultDraft();
    return true;
  } catch (cause) {
    const message = catalogErrorText(cause, "保存模型配置失败。");
    if (editing === "connection") connectionDrawer.value?.showError(message);
    else if (editing === "model") editorDrawer.value?.showError(message);
    else if (!/cancel|cancel/i.test(String(cause))) error.value = message;
    return false;
  } finally {
    busy.value = false;
  }
}
function openConnection(value?: unknown) {
  const connection = value as Connection | undefined;
  revealDrawer();
  connectionDrawer.value?.open(
    catalog.value.revision,
    connection,
    connection ? modelsFor(connection) : [],
    connection ? catalog.value.credentialStatus[connection.id] : undefined,
  );
}
function openModel(value?: unknown) {
  const model = value as Model | undefined;
  revealDrawer();
  if (model) editorDrawer.value?.openModel(model);
  else editorDrawer.value?.openNew();
}
function openModelForConnection(value: unknown) {
  revealDrawer();
  editorDrawer.value?.openNew((value as Connection).id);
}
// 抽屉相对模型配置面板顶部定位；先回到面板顶部，避免从列表下方打开时抽屉上半部被滚出可视区。
function revealDrawer() {
  scrollRoot.value?.scrollIntoView({ block: "start" });
}
async function saveModel(payload: { connectionId: string; originalId?: string; model: ModelEditorInput }) {
  const connection = activeConnections.value.find(item => item.id === payload.connectionId);
  if (!connection) {
    editorDrawer.value?.showError("模型所属连接不存在。");
    return;
  }
  const targetId = payload.originalId ?? payload.model.id;
  let replaced = false;
  const models = modelsForChange(connection, model => {
    if (model.id !== targetId) return model;
    replaced = true;
    return payload.model;
  });
  if (payload.originalId && !replaced) {
    editorDrawer.value?.showError("原模型已不存在，请关闭编辑并重新读取模型配置。");
    return;
  }
  if (!replaced) models.push(payload.model);
  await change(connectionChange(connection, models), "model");
}
async function testConnection(value: unknown) {
  const connection = value as Connection;
  connectionTests.value = { ...connectionTests.value, [connection.id]: { state: "testing" } };
  try {
    const result = await inspectCatalog("test", {
      id: connection.id,
      name: connection.name,
      protocolId: connection.protocolId,
      endpoint: connection.endpoint,
      config: connection.config,
    }, undefined, new AbortController().signal);
    if (result.success === false) throw new Error(result.message || "连接测试失败。");
    const synthetic = result.source === "synthetic";
    const message = synthetic
      ? nativeCatalog ? "配置检查通过，未连接真实服务。" : "当前为配置预览，尚未验证真实连接。"
      : result.message || result.output;
    connectionTests.value = {
      ...connectionTests.value,
      [connection.id]: { state: "success", message, synthetic },
    };
    ElMessage.success(synthetic
      ? nativeCatalog ? "配置检查通过，未连接真实服务" : "当前为配置预览，尚未验证真实连接"
      : "连接测试通过");
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "连接测试失败。";
    connectionTests.value = { ...connectionTests.value, [connection.id]: { state: "error", message } };
    ElMessage.error(message);
  }
}
function updateConnectionTest(payload: { connectionId: string; result: TestState }) {
  connectionTests.value = { ...connectionTests.value, [payload.connectionId]: payload.result };
}
function archiveConnection(value: unknown) {
  const connection = value as Connection;
  void ElMessageBox.confirm(
    `归档“${connection.name}”后将停用该连接，已有项目引用不会被删除。`,
    "归档模型连接",
    { confirmButtonText: "归档", cancelButtonText: "取消", type: "warning" },
  ).then(() => change({
    kind: "archiveConnection",
    revision: catalog.value.revision,
    connectionId: connection.id,
  })).catch(() => undefined);
}
async function toggleModel(value: unknown, enabled: boolean) {
  const model = value as Model;
  const connection = modelConnection(model);
  if (!connection) return;
  const models = modelsForChange(connection, item => item.id === model.id ? { ...modelEditorInput(item), enabled } : modelEditorInput(item));
  await change(connectionChange(connection, models));
}
function archiveModel(value: unknown) {
  const model = value as Model;
  void ElMessageBox.confirm(
    `归档“${model.displayName || model.id}”后将停用该模型，已有任务与默认引用不会被改写。`,
    "归档模型",
    { confirmButtonText: "归档", cancelButtonText: "取消", type: "warning" },
  ).then(() => change({
    kind: "archiveModel",
    revision: catalog.value.revision,
    connectionId: model.connectionId,
    modelId: model.id,
  })).catch(() => undefined);
}
function updateDefaultDraft(capabilityId: CapabilityId, event: Event) {
  const select = event.target as HTMLSelectElement;
  defaultDraft.value = { ...defaultDraft.value, [capabilityId]: select.value };
}
function resetDefaultDraft() {
  syncDefaultDraft();
}
async function saveDefaults() {
  if (busy.value || !defaultsDirty.value) return;
  busy.value = true;
  error.value = "";
  try {
    const pending = choices.value.filter(role => (defaultDraft.value[role.id] ?? "") !== role.selected);
    for (const role of pending) {
      const model = role.options.find(option => option.key === (defaultDraft.value[role.id] ?? ""))?.reference ?? null;
      catalog.value = await saveCatalog({
        kind: "default",
        revision: catalog.value.revision,
        capabilityId: role.id,
        model,
      });
    }
    syncDefaultDraft();
    ElMessage.success("默认模型设置已保存");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "保存默认模型失败。";
    syncDefaultDraft();
  } finally {
    busy.value = false;
  }
}
function openKlingTests(value: unknown) {
  const connection = value as Connection;
  klingDialogConnectionId.value = connection.id;
  klingDialogVisible.value = true;
}
</script>

<style scoped lang="scss">
.modelCatalog {
  position: relative;
  min-height: 0;
  color: var(--el-text-color-primary);

  h4, p { margin: 0; }
  small { color: var(--el-text-color-secondary); }

  .modelTabs {
    display: flex;
    align-items: center;
    gap: 34px;
    min-height: 42px;
    margin-bottom: 18px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    button {
      align-self: stretch;
      padding: 0 2px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--el-text-color-regular);
      font: inherit;
      cursor: pointer;

      &.active { border-bottom-color: var(--el-text-color-primary); color: var(--el-text-color-primary); font-weight: 650; }
      &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 3px; }
    }
  }

  .catalogError {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    margin-bottom: 14px;
    border: 1px solid var(--el-color-danger-light-7);
    border-radius: 8px;
    background: var(--el-color-danger-light-9);
    color: var(--el-color-danger);
    font-size: .85rem;
  }
  .loadingState { padding: 56px 0; color: var(--el-text-color-secondary); text-align: center; }
  .tabPanel { display: grid; align-content: start; gap: 15px; min-width: 0; }
  .panelHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
    h4 { font-size: 20px; font-weight: 700; letter-spacing: 0; }
    p { margin-top: 5px; color: var(--el-text-color-secondary); font-size: 13px; }
  }
  .primaryAction {
    --el-button-bg-color: var(--el-text-color-primary);
    --el-button-border-color: var(--el-text-color-primary);
    --el-button-text-color: var(--el-bg-color);
    --el-button-hover-bg-color: var(--el-text-color-regular);
    --el-button-hover-border-color: var(--el-text-color-regular);
    --el-button-hover-text-color: var(--el-bg-color);
    min-width: 104px;
    border-radius: 8px;
  }
  .statsStrip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    padding: 2px 0 12px;
    border-bottom: 1px solid var(--el-border-color-lighter);
    color: var(--el-text-color-regular);
    font-size: 12px;

    span { display: flex; align-items: baseline; gap: 8px; white-space: nowrap; }
    b { color: var(--el-text-color-primary); font-size: 18px; }
  }
  .filterBar {
    display: grid;
    grid-template-columns: minmax(190px, 1.5fr) repeat(3, minmax(110px, .72fr));
    gap: 10px;
    :deep(.el-input__wrapper), :deep(.el-select__wrapper) { min-height: 38px; border-radius: 7px; box-shadow: 0 0 0 1px var(--el-border-color) inset; }
  }
  .modelTable {
    --el-table-border-color: var(--el-border-color-lighter);
    --el-table-header-bg-color: var(--el-fill-color-lighter);
    --el-table-row-hover-bg-color: var(--el-fill-color-lighter);
    border-top: 1px solid var(--el-border-color-lighter);
    font-size: 12px;
    :deep(th.el-table__cell) { height: 38px; color: var(--el-text-color-secondary); font-weight: 500; }
    :deep(td.el-table__cell) { padding: 11px 0; }
  }
  .nameCell { display: flex; align-items: center; gap: 10px; min-width: 0;
    > span:last-child { display: grid; min-width: 0; }
    b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 600; }
    small { margin-top: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }
  }
  .nameMark { display: grid; place-items: center; flex: 0 0 30px; height: 30px; border: 1px solid var(--el-border-color); border-radius: 7px; background: var(--el-bg-color); font-weight: 650; }
  .modelMark { color: var(--el-text-color-regular); }
  .protocolName { display: block; color: var(--el-text-color-regular); font-size: 12px; line-height: 1.4; }
  .endpoint { display: block; overflow: hidden; color: var(--el-text-color-regular); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
  .stateBadge { display: inline-flex; align-items: center; min-height: 22px; padding: 0 8px; border: 1px solid var(--el-border-color); border-radius: 999px; color: var(--el-text-color-regular); font-size: 11px; white-space: nowrap;
    &.success { border-color: var(--el-color-success-light-5); color: var(--el-color-success-dark-2); }
    &.danger { border-color: var(--el-color-danger-light-5); color: var(--el-color-danger); }
    &.pending { border-color: var(--el-color-warning-light-5); color: var(--el-color-warning-dark-2); }
    &.muted { color: var(--el-text-color-secondary); }
  }
  .rowActions { display: flex; justify-content: flex-end; gap: 2px; flex-wrap: wrap;
    :deep(.el-button) { margin-left: 0; padding: 4px 3px; font-size: 12px; }
  }
  .connectionTable .rowActions { flex-wrap: nowrap; gap: 1px; white-space: nowrap; }
  .capabilities { display: flex; gap: 5px; flex-wrap: wrap;
    span { padding: 3px 7px; border-radius: 5px; background: var(--el-fill-color-light); font-size: 10px; white-space: nowrap;
      &.synthetic { background: var(--el-fill-color); color: var(--el-text-color-secondary); border: 1px dashed var(--el-border-color); }
    }
  }
  .stateCell { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
  .switchLabel { font-size: 11px; }
  .hintBar { padding: 11px 13px; border: 1px solid var(--el-border-color-lighter); border-radius: 7px; background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); font-size: 12px; }
  .defaultList { border-top: 1px solid var(--el-border-color-lighter); }
  .defaultRow { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 1.08fr); gap: 28px; align-items: center; min-height: 89px; padding: 14px 8px; border-bottom: 1px solid var(--el-border-color-lighter); }
  .roleIdentity { display: flex; align-items: flex-start; gap: 12px; min-width: 0;
    > span:last-child { display: grid; gap: 5px; }
    b { font-size: 14px; font-weight: 650; }
    small { font-size: 11px; line-height: 1.5; }
  }
  .roleIcon { display: grid; place-items: center; flex: 0 0 34px; height: 34px; color: var(--el-text-color-regular); }
  .rolePicker { display: grid; gap: 5px; min-width: 0;
    select { box-sizing: border-box; width: 100%; min-width: 0; height: 36px; padding: 0 10px; border: 1px solid var(--el-border-color); border-radius: 7px; background: var(--el-bg-color); color: var(--el-text-color-primary); font: inherit; }
    small { font-size: 10px; }
  }
  .defaultFooter { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 16px;
    > div { display: flex; gap: 8px; }
    small { max-width: 440px; line-height: 1.5; }
  }
  @media (max-width: 900px) {
    .filterBar { grid-template-columns: minmax(180px, 1fr) repeat(2, minmax(105px, .7fr)); }
    .filterBar :deep(.el-select:last-child) { grid-column: 2 / span 2; }
    .statsStrip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .defaultRow { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  }
  @media (max-width: 640px) {
    .modelTabs { gap: 20px; }
    .panelHead, .defaultFooter { align-items: stretch; flex-direction: column; }
    .filterBar { grid-template-columns: minmax(0, 1fr); }
    .filterBar :deep(.el-select:last-child) { grid-column: auto; }
  }
}
</style>
