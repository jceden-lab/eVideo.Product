import { accentSchemes, type AccentScheme } from "@/lib/accentSchemes";
import axios from "axios";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { normalizeLocale } from "@toonflow/i18n";
import { translate } from "@toonflow/i18n/vue";
import { computed, nextTick, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { getNodeModelKey, invalidateNodeModels, readNodeModels, subscribeNodeModels } from "@toonflow/nodes-scaffold/nodeAi";
import { canvasShortcutFields, defaultCanvasShortcuts, getShortcutBindings, isShortcutAllowed, normalizeShortcut, type CanvasShortcuts } from "@/lib/canvasShortcuts";
import { normalizeNodeMenu, type StoredNodeMenuItem } from "@toonflow/server/nodeMenu";
import { nodeToolPermissionsSchema } from "@toonflow/tool-canvas/runtime";
import type { ReasoningEfforts, ThinkingLevel } from "@toonflow/server/modelReasoning";
import type { ProviderSources } from "@toonflow/server/channel";
import type { ChatCatalogItemV2, ChatCatalogResponseV2, ChatCatalogState } from "../../../../packages/modelCatalog/chat";
import http from "@/lib/http";
import { createStoreBucketStorage } from "@/lib/devicePreferenceStorage";
import { currentUser, publicWeb } from "@/stores/multiTenant";
import "element-plus/es/components/message/style/css";

// Window-only receipt: never written back into application or project settings.
export const settingsSaveIssue = ref<"conflict" | "failed" | null>(null);
export const settings = ref<Record<string, unknown>>({});
export const agentNodeToolPermissions = computed(() => nodeToolPermissionsSchema.parse(settings.value.agentNodeTools ?? {}));
// ACT: 页面在 loadSettings 完成后才挂载，加载标记仅保留在设置初始化与自动保存内部。
let settingsReady = false;
let saveQueue = Promise.resolve();
let applyingSettings = false;
let multiTenantVersion = 0;
let settingsRevision: number | undefined;

export const multiTenantEnabled = computed(() => settings.value.multiTenantEnabled === true);

export function applyMultiTenantEnabled(enabled: boolean) {
  multiTenantVersion++;
  if (settings.value.multiTenantEnabled === enabled) return;
  const previous = applyingSettings;
  applyingSettings = true;
  try { settings.value = { ...settings.value, multiTenantEnabled: enabled }; }
  finally { applyingSettings = previous; }
}

export const settingsStorage = {
  getItem(key: string) {
    const stores = settings.value.stores as Record<string, unknown> | undefined;
    if (stores && Object.hasOwn(stores, key)) return JSON.stringify(stores[key]);
    if (publicWeb.value) return null;
    // ACT: 只迁移当前来源可读取的旧缓存，保留原值；不同端口的 localStorage 不能互读。
    const value = localStorage.getItem(key);
    if (value !== null) settingsStorage.setItem(key, value);
    return value;
  },
  setItem(key: string, value: string) {
    settings.value.stores = { ...(settings.value.stores as Record<string, unknown> | undefined), [key]: JSON.parse(value) };
  },
};

function settingsStores() {
  const stores = settings.value.stores;
  return stores && typeof stores === "object" && !Array.isArray(stores) ? stores as Record<string, unknown> : {};
}

/**
 * EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE（D-02）：设备级界面状态存储。
 *
 * 直接复用既有 `settings.stores` 桶（服务端数据目录下的 settings.json，随设置自动保存），
 * 与项目列表、文档布局等界面状态同一机制：同一台设备 / 同一个数据目录下跨进程稳定，
 * 不依赖每次启动都不同的 `http://127.0.0.1:<随机端口>` origin，也不写项目文件。
 */
export const devicePreferenceStorage = createStoreBucketStorage(
  () => settingsStores(),
  next => { settings.value.stores = next; },
);

type UiDefaults = {
  appearancePresetVersion: number;
  theme: "studio" | "light" | "dark" | "system";
  language: string;
  primaryColor: string;
  backgroundMode: "neutral" | "theme" | "custom";
  backgroundTint: string | null;
  colorScheme: AccentScheme;
  edenGuide: boolean;
  showHomeMascot: boolean;
  fontScale: number;
  mobileScale: number;
  radius: number;
  startupAnimation: boolean;
};

export const defaultUiSettings: UiDefaults = {
  appearancePresetVersion: 2,
  theme: "studio",
  language: "system",
  primaryColor: "#D60010",
  backgroundMode: "neutral",
  backgroundTint: null,
  colorScheme: "default",
  edenGuide: false,
  showHomeMascot: true,
  fontScale: 100,
  mobileScale: 75,
  radius: 8,
  startupAnimation: true,
};
export const defaultWorkbenchUiSettings: UiDefaults = {
  ...defaultUiSettings,
  theme: "light",
  primaryColor: "#ffffff",
  backgroundMode: "theme",
  backgroundTint: null,
  colorScheme: "custom",
};
const hexColor = /^#[\da-f]{6}$/i;
type BackgroundSettings = { colorScheme: AccentScheme; backgroundMode: "neutral" | "theme" | "custom"; backgroundTint: string | null };

export const uiSettings = computed(() => {
  const raw = settings.value.ui;
  const ui = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const neutralDefault = windowsInternalAlpha && !publicWeb.value;
  const defaults = neutralDefault ? defaultWorkbenchUiSettings : defaultUiSettings;
  const backgroundTint = typeof ui.backgroundTint === "string" && hexColor.test(ui.backgroundTint)
    ? ui.backgroundTint : defaults.backgroundTint;
  const backgroundMode = ui.backgroundMode === 'custom' && backgroundTint ? 'custom'
    : ui.backgroundMode === 'theme' ? 'theme'
      : ui.backgroundMode === 'neutral' ? 'neutral' : defaults.backgroundMode;
  return {
    backgroundMode,
    colorScheme: ui.colorScheme === "custom" ? "custom" as const : accentSchemes.find(item => item.id === ui.colorScheme)?.id
      ?? (typeof ui.primaryColor === "string" && hexColor.test(ui.primaryColor) ? "custom" as const : defaults.colorScheme),
    backgroundTint,
    language: normalizeLocale(ui.language) ?? "system" as const,
    theme: ui.theme === "light" || ui.theme === "dark" || ui.theme === "system" ? ui.theme : defaults.theme,
    primaryColor: typeof ui.primaryColor === "string" && hexColor.test(ui.primaryColor) ? ui.primaryColor : defaults.primaryColor,
    fontScale: typeof ui.fontScale === "number" && Number.isFinite(ui.fontScale) ? Math.min(125, Math.max(85, ui.fontScale)) : defaults.fontScale,
    mobileScale: typeof ui.mobileScale === "number" && Number.isFinite(ui.mobileScale) ? Math.min(100, Math.max(50, ui.mobileScale)) : defaults.mobileScale,
    radius: typeof ui.radius === "number" && Number.isFinite(ui.radius) ? Math.min(16, Math.max(0, ui.radius)) : defaults.radius,
    startupAnimation: ui.startupAnimation !== false,
    edenGuide: ui.edenGuide === true,
    showHomeMascot: ui.showHomeMascot !== false,
  };
});

export function updateUiSettings(patch: Partial<typeof defaultUiSettings & BackgroundSettings>) {
  const current = settings.value.ui;
  settings.value = { ...settings.value, ui: { ...(current && typeof current === "object" && !Array.isArray(current) ? current : {}), ...patch } };
}

export const generalSettings = computed(() => {
  const raw = settings.value.general;
  const general = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const shortcuts = general.canvasShortcuts && typeof general.canvasShortcuts === "object" && !Array.isArray(general.canvasShortcuts)
    ? general.canvasShortcuts as Record<string, unknown> : {};
  const savedBindings = new Map(canvasShortcutFields.flatMap(field => {
    const value = shortcuts[field.id];
    const binding = typeof value === "string" ? normalizeShortcut(value) : undefined;
    return binding !== undefined && isShortcutAllowed(field, binding) ? [[field.id, binding] as const] : [];
  }));
  return {
    nodeMenu: normalizeNodeMenu(general.nodeMenu),
    agentNotificationsEnabled: general.agentNotificationsEnabled !== false,
    assetFoldersExpanded: general.assetFoldersExpanded === true,
    canvasCompositingEnabled: general.canvasCompositingEnabled === true,
    canvasEdgeAnimationEnabled: general.canvasEdgeAnimationEnabled !== false,
    canvasEdgeColorMode: general.canvasEdgeColorMode === "none" || general.canvasEdgeColorMode === "custom" ? general.canvasEdgeColorMode : "theme",
    canvasEdgeColor: typeof general.canvasEdgeColor === "string" && /^#[\da-f]{6}$/i.test(general.canvasEdgeColor) ? general.canvasEdgeColor : defaultUiSettings.primaryColor,
    canvasShortcuts: Object.fromEntries(canvasShortcutFields.map(field => {
      if (savedBindings.has(field.id)) return [field.id, savedBindings.get(field.id)];
      const binding = defaultCanvasShortcuts[field.id];
      const conflicts = canvasShortcutFields.some(other => other.gesture === field.gesture
        && getShortcutBindings(savedBindings.get(other.id) ?? "").some(value => getShortcutBindings(binding).includes(value)));
      return [field.id, conflicts ? "" : binding];
    })) as CanvasShortcuts,
  };
});

export function updateGeneralSettings(patch: Omit<Partial<typeof generalSettings.value>, "nodeMenu"> & { nodeMenu?: StoredNodeMenuItem[] }) {
  const current = settings.value.general;
  settings.value = { ...settings.value, general: { ...(current && typeof current === "object" && !Array.isArray(current) ? current : {}), ...patch } };
}

export const privacySettings = computed(() => {
  const raw = settings.value.privacy;
  const privacy = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  return {
    dataCollectionEnabled: privacy.dataCollectionEnabled !== false,
    anonymousId: typeof privacy.anonymousId === "string" ? privacy.anonymousId : "",
  };
});

export type CustomProviderModel = { id: string; label: string; contextWindow?: number; maxOutputTokens?: number; reasoningEfforts?: ReasoningEfforts };
export type CustomProvider = { id: string; label: string; icon?: string; version?: string; apiUrl: string; apiKey: string; headers?: Record<string, string>; protocol: string; models: CustomProviderModel[] };
export const toonflowAccountToken = computed(() => {
  const account = settings.value.toonflowAccount as { token?: unknown } | null | undefined;
  return typeof account?.token === "string" ? account.token.trim() : "";
});
export const customProviders = computed<CustomProvider[]>(() => {
  const providers = Array.isArray(settings.value.customProviders) ? [...settings.value.customProviders] : [];
  const accountProvider = settings.value.toonflowProvider as CustomProvider | null | undefined;
  if (toonflowAccountToken.value && (accountProvider?.id === "Toonflow" || accountProvider?.id === "toonflow")) providers.unshift(accountProvider);
  return providers.filter((item): item is CustomProvider => !!item && typeof item.id === "string" && typeof item.label === "string" && Array.isArray(item.models)
    && item.models.every((model: CustomProviderModel) => !!model && typeof model.id === "string" && typeof model.label === "string"));
});

export const toonflowProviderLoading = ref(false);
export const toonflowProviderError = ref("");
let providerRequest: AbortController | undefined;

export async function refreshToonflowProvider() {
  providerRequest?.abort();
  toonflowProviderError.value = "";
  toonflowProviderLoading.value = false;
  const token = toonflowAccountToken.value;
  if (multiTenantEnabled.value || !token) { providerRequest = undefined; return; }
  const request = new AbortController();
  providerRequest = request;
  toonflowProviderLoading.value = true;
  try {
    const sources = await http<ProviderSources>({
      method: "GET", url: "/api/channel/provider/getSource", signal: request.signal,
      headers: { Authorization: `Bearer ${token}` },
    });
    request.signal.throwIfAborted();
    const { data } = await axios.post<{ code: number; data: { provider: CustomProvider }; message?: string }>(
      "/api/providers/account/install", { sources, token },
      { signal: request.signal, headers: { "x-toonflow-workspace": "1", Authorization: `Bearer ${token}` }, timeout: 45000 },
    );
    if (data.code !== 200 || data.data?.provider?.id !== "Toonflow") throw new Error(data.message || "安装账号供应商失败");
    await saveSettings(() => request.signal.aborted || multiTenantEnabled.value || toonflowAccountToken.value !== token
      ? undefined : { toonflowProvider: data.data.provider }, request.signal);
  } catch (error) {
    if (!request.signal.aborted && !multiTenantEnabled.value && toonflowAccountToken.value === token) {
      toonflowProviderError.value = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message || "安装账号供应商失败，请刷新重试"
        : error instanceof Error ? error.message : "安装账号供应商失败，请刷新重试";
    }
  } finally {
    if (providerRequest === request) { providerRequest = undefined; toonflowProviderLoading.value = false; }
  }
}

type ResolvedAiModel = {
  providerId: string;
  providerLabel: string;
  modelId: string;
  routeId?: string;
  label: string;
  protocol?: "openai-completions" | "openai-responses" | "anthropic-messages";
  contextWindow: number;
  maxOutputTokens?: number;
  reasoningLevels: ThinkingLevel[];
  connectionId?: string;
  remoteModelId?: string;
  reference?: { connectionId: string; modelId: string };
  credentialStatus?: "stored" | "missing" | "unavailable";
  isDefault?: boolean;
  executionKind?: "real" | "synthetic";
};
const availableModels = ref<ResolvedAiModel[]>([]);
export const modelChoices = computed(() => availableModels.value.map(model => ({ ...model, value: getNodeModelKey(model) })));
export const chatCatalog = ref<ChatCatalogResponseV2 | null>(null);
export const chatCatalogLoading = ref(false);
export const chatCatalogError = ref("");
let chatCatalogRequest = 0;

export const chatCatalogLabel = computed(() => {
  if (chatCatalogLoading.value) return translate("正在读取模型…");
  if (chatCatalogError.value) return translate("模型列表读取失败");
  if (!chatCatalog.value || chatCatalog.value.state === "not_initialized") return translate("模型配置尚未初始化");
  if (chatCatalog.value.state === "empty") return translate("尚未配置对话模型");
  if (chatCatalog.value.state === "credentials_missing") return translate("模型凭据缺失");
  if (chatCatalog.value.defaultStatus === "invalid") return translate("默认模型已失效");
  return translate("选择模型");
});

function applyModelReasoning(models: ResolvedAiModel[]) {
  availableModels.value = models;
}

export async function refreshModelChoices(fresh = false, signal?: AbortSignal) {
  const version = multiTenantVersion;
  if (windowsInternalAlpha) {
    const request = ++chatCatalogRequest;
    chatCatalogLoading.value = true;
    chatCatalogError.value = "";
    try {
      const timeout = AbortSignal.timeout(15000);
      const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
      const { data, headers } = await axios.get<{ code: number; data: ChatCatalogItemV2[]; message?: string }>("/api/ai/models", {
        headers: { "x-toonflow-workspace": "1" },
        signal: requestSignal,
      });
      requestSignal.throwIfAborted();
      if (data.code !== 200 || !Array.isArray(data.data)) throw new Error(data.message || "读取模型目录失败");
      if (version !== multiTenantVersion || request !== chatCatalogRequest) return;
      const defaultStatus = headers["x-toonflow-chat-default-status"];
      // 内置本机合成对话只保留为工程测试能力，不作为正式创作入口的候选模型。
      const realModels = data.data.filter(model => model.executionKind !== "synthetic");
      chatCatalog.value = {
        state: (realModels.length ? headers["x-toonflow-chat-catalog-state"] ?? "ready" : "empty") as ChatCatalogState,
        revision: Number(headers["x-toonflow-chat-catalog-revision"] ?? 0),
        models: realModels,
        defaultChat: realModels.find(model => model.isDefault)?.reference ?? null,
        defaultStatus: defaultStatus === "valid" || defaultStatus === "invalid" ? defaultStatus : "none",
      };
      applyModelReasoning(realModels.map(model => ({
        providerId: model.providerId,
        providerLabel: model.providerLabel,
        modelId: model.modelId,
        label: model.label,
        protocol: model.protocol,
        contextWindow: model.contextWindow,
        maxOutputTokens: model.maxOutputTokens,
        reasoningLevels: [],
        connectionId: model.connectionId,
        remoteModelId: model.remoteModelId,
        reference: model.reference,
        credentialStatus: model.credentialStatus,
        isDefault: model.isDefault,
        executionKind: model.executionKind,
      })));
    } catch (error) {
      if (request !== chatCatalogRequest || signal?.aborted) return;
      chatCatalog.value = null;
      chatCatalogError.value = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message || "模型列表读取失败"
        : error instanceof Error ? error.message : "模型列表读取失败";
      applyModelReasoning([]);
    } finally {
      if (request === chatCatalogRequest) chatCatalogLoading.value = false;
    }
    return;
  }
  const models = await readNodeModels<ResolvedAiModel>("language", signal, fresh);
  if (version === multiTenantVersion) applyModelReasoning(models);
}

subscribeNodeModels(type => {
  if (type !== "language" || !settingsReady) return;
  void refreshModelChoices().catch(error => { ElMessage.error(error instanceof Error ? error.message : "读取模型推理等级失败"); });
});

function migrateLegacyAppearance(data: Record<string, unknown>) {
  if (!windowsInternalAlpha || publicWeb.value || data.ui === undefined) return { data, changed: false };
  const raw = data.ui;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { data, changed: false };
  const ui = raw as Record<string, unknown>;
  if (ui.appearancePresetVersion === defaultWorkbenchUiSettings.appearancePresetVersion) return { data, changed: false };
  const untouchedLegacyDefaults = (ui.theme ?? "studio") === "studio"
    && String(ui.primaryColor ?? defaultUiSettings.primaryColor).toLowerCase() === defaultUiSettings.primaryColor.toLowerCase()
    && (ui.backgroundMode ?? "neutral") === "neutral"
    && (ui.backgroundTint ?? null) === null
    && (ui.colorScheme ?? "default") === "default"
    && (ui.fontScale ?? defaultUiSettings.fontScale) === defaultUiSettings.fontScale
    && (ui.radius ?? defaultUiSettings.radius) === defaultUiSettings.radius;
  if (!untouchedLegacyDefaults) return { data, changed: false };
  return {
    data: {
      ...data,
      ui: {
        ...ui,
        appearancePresetVersion: defaultWorkbenchUiSettings.appearancePresetVersion,
        theme: defaultWorkbenchUiSettings.theme,
        primaryColor: defaultWorkbenchUiSettings.primaryColor,
        backgroundMode: defaultWorkbenchUiSettings.backgroundMode,
        backgroundTint: defaultWorkbenchUiSettings.backgroundTint,
        colorScheme: defaultWorkbenchUiSettings.colorScheme,
        fontScale: defaultWorkbenchUiSettings.fontScale,
        radius: defaultWorkbenchUiSettings.radius,
      },
    },
    changed: true,
  };
}

export async function loadSettings() {
  if (settingsReady) return;
  const { data, headers } = await axios.get("/api/settings/get", { headers: { "Cache-Control": "no-cache", "x-toonflow-workspace": "1" } });
  if (settingsReady) return;
  if (data.code !== 200 || !data.data || typeof data.data !== "object" || Array.isArray(data.data)) {
    throw new Error("读取设置失败");
  }
  const migrated = migrateLegacyAppearance(data.data);
  settings.value = migrated.data;
  settingsRevision = headers["x-toonflow-settings-revision"] === undefined ? undefined : Number(headers["x-toonflow-settings-revision"]);
  await refreshModelChoices();
  // 等初始化引发的监听执行完，再允许自动保存。
  await nextTick();
  settingsReady = true;
  if (migrated.changed) void saveSettings().catch(() => { settingsSaveIssue.value = "failed"; });
  void refreshToonflowProvider();
}

export function saveSettings(update?: (current: Record<string, unknown>) => Record<string, unknown> | undefined, signal?: AbortSignal) {
  // ACT: 队列内读取最新配置再计算变更，确认成功后发布；仅协调当前页面的保存。
  const saving = saveQueue.then(async () => {
    signal?.throwIfAborted();
    const patch = update?.(settings.value);
    if (update && !patch) return false;
    const requestedSettings = { ...settings.value, ...patch };
    const requestedMultiTenantVersion = multiTenantVersion;
    const providerFields = ["customProviders", "mediaProviderConfigs", "toonflowProvider"] as const;
    const requestedProviders = providerFields.map(field => JSON.stringify(requestedSettings[field]));
    const requestedNodeMenu = JSON.stringify(((patch?.general ?? settings.value.general) as { nodeMenu?: unknown } | undefined)?.nodeMenu);
    const { data, headers } = await axios.put<{ code: number; data: { customProviders?: CustomProvider[]; mediaProviderConfigs?: Record<string, unknown>; toonflowProvider?: CustomProvider | null; nodeMenu?: StoredNodeMenuItem[] | null; aiModels?: ResolvedAiModel[]; multiTenantEnabled?: boolean } | null }>(
      "/api/settings/save", { settings: requestedSettings, ...(settingsRevision === undefined ? {} : { expectedRevision: settingsRevision }) }, { signal, headers: { "x-toonflow-workspace": "1" } },
    );
    signal?.throwIfAborted();
    if (data.code !== 200) throw new Error("保存设置失败");
    if (headers["x-toonflow-settings-revision"] !== undefined) settingsRevision = Number(headers["x-toonflow-settings-revision"]);
    if (typeof data.data?.multiTenantEnabled === "boolean" && requestedMultiTenantVersion === multiTenantVersion) {
      applyMultiTenantEnabled(data.data.multiTenantEnabled);
    }
    const savedPatch = { ...patch };
    delete savedPatch.multiTenantEnabled;
    providerFields.forEach((field, index) => {
      const value = data.data?.[field];
      const current = JSON.stringify(settings.value[field]);
      const changed = Object.hasOwn(savedPatch, field);
      if (value !== undefined && (changed || current === requestedProviders[index])
        && JSON.stringify(changed ? savedPatch[field] : settings.value[field]) !== JSON.stringify(value)) savedPatch[field] = value;
    });
    if (Object.keys(savedPatch).length) {
      applyingSettings = true;
      try { settings.value = { ...settings.value, ...savedPatch }; }
      finally { applyingSettings = false; }
    }
    if (data.data && Object.hasOwn(data.data, "nodeMenu")
      && requestedNodeMenu === JSON.stringify((settings.value.general as { nodeMenu?: unknown } | undefined)?.nodeMenu)
      && requestedNodeMenu !== JSON.stringify(data.data.nodeMenu ?? undefined)) {
      applyingSettings = true;
      try {
        const general = { ...(settings.value.general as Record<string, unknown> | undefined) };
        if (data.data.nodeMenu?.length) general.nodeMenu = data.data.nodeMenu;
        else delete general.nodeMenu;
        settings.value = { ...settings.value, general };
      } finally { applyingSettings = false; }
    }
    const accountChanged = Object.hasOwn(savedPatch, "toonflowProvider") || Object.hasOwn(savedPatch, "toonflowAccount");
    if (accountChanged || Object.hasOwn(savedPatch, "customProviders")) invalidateNodeModels("language");
    if (accountChanged) invalidateNodeModels("media");
    if (accountChanged || Object.hasOwn(savedPatch, "mediaProviderConfigs")) {
      window.dispatchEvent(new Event("toonflow:provider-config-changed"));
    }
    settingsSaveIssue.value = null;
    return true;
  });
  saveQueue = saving.then(() => {}, () => {});
  return saving;
}

watch(settings, () => {
  if (!settingsReady || applyingSettings) return;
  void saveSettings().catch(error => {
    const conflict = axios.isAxiosError(error) && error.response?.status === 409;
    settingsSaveIssue.value = conflict ? "conflict" : "failed";
    ElMessage.error(conflict ? "设置已更新，请重新读取后保存" : "设置保存失败，请稍后重试");
  });
}, { deep: true, flush: "sync" });

watch([() => settings.value.toonflowAccount, multiTenantEnabled], () => {
  if (settingsReady) void refreshToonflowProvider();
}, { flush: "sync" });
