import { join } from "node:path";
import { localModelCatalogDirectory } from "../../../packages/modelCatalog/catalog";
import { CatalogV2Error } from "../../../packages/modelCatalog/catalogV2";
import { klingCatalogDefinitionToInput, type ModelEditorInput } from "../../../packages/modelCatalog/catalogOperations";
import { klingReadyCatalogModels } from "../../../packages/modelCatalog/klingCatalog";
import { happywanCatalogDefinitionToInput } from "../../../packages/modelCatalog/catalogOperations";
import { happywanCatalogModels } from "../../../packages/modelCatalog/happywanCatalog";
import { setLocalModelCatalogHost } from "../../../packages/modelCatalog/host";
import { openModelCatalog } from "./modelCatalogStore";
import { openModelCredentialProtection } from "./modelCredential";
import { ModelCatalogSecurityError, type ModelCatalogAclScope } from "./modelCatalogAcl";
import { testLocalMediaProvider } from "@toonflow/server/localModelProvider";
import { discoverLocalChatModels, testLocalChatProvider } from "@toonflow/server/localModelInspect";
import { seedSyntheticLoopbackCatalog, startSyntheticLoopbackServer } from "./syntheticLoopback";
import { modelExecutionBlockedCode, setModelExecutionMode } from "../../../packages/modelCatalog/controlledExecution";

export type LocalModelCatalogRegistration = {
  modelCatalogDataRoot: string;
  helperPath: string;
  scope: ModelCatalogAclScope;
  localAppDataRoot: string;
  userDataDirectoryName: string;
  legacyCatalogDirectory?: string;
};

export function modelCatalogPreload(origin: string, token: string) {
  return `
    if (window === window.top && location.origin === ${JSON.stringify(origin)} && !new URLSearchParams(location.search).has('remote') && !new URLSearchParams(location.search).has('host')) {
      const pending = new Map();
      window.addEventListener('evideo:modelCatalogReply', ({ detail }) => {
        if (detail && typeof detail.id === "string") pending.get(detail.id)?.(detail);
      });
      addEventListener('pagehide', () => {
        for (const reply of pending.values()) reply({ error: '页面已离开。' });
      }, { once: true });
      const send = typeof window.__electrobunSendToHost === 'function' && window.__electrobunSendToHost.bind(window);
      const dispatch = (id, action, payload) => {
        if (!send) throw new Error('本机模型设置不可用。');
        send({ type: 'evideoModelCatalog', token: ${JSON.stringify(token)}, id, action, payload });
      };
      Object.defineProperty(window, 'evideoModelCatalog', { value: Object.freeze({ request(action, payload, signal) {
        return new Promise((resolve, reject) => {
          if (signal?.aborted) { reject(new DOMException('已取消', 'AbortError')); return; }
          const id = crypto.randomUUID();
          const finish = (result) => {
            pending.delete(id);
            signal?.removeEventListener('abort', cancel);
            clearTimeout(timer);
            if (result.error) {
              const error = new Error(result.error);
              if (result.code) error.code = result.code;
              reject(error);
            } else resolve(result.value);
          };
          const cancel = () => {
            finish({ error: '已取消' });
            if (send) dispatch(id, 'cancel');
          };
          const configuredTimeout = payload && payload.connection && payload.connection.config
            && typeof payload.connection.config.timeout === "number" ? payload.connection.config.timeout : 60;
          const timeoutMs = action === 'test'
            ? Math.min(600000, Math.max(12000, configuredTimeout * 1000 + 5000))
            : 12000;
          const timer = setTimeout(() => { finish({ error: '本机模型设置响应超时。' }); if (send) dispatch(id, 'cancel'); }, timeoutMs);
          pending.set(id, finish);
          signal?.addEventListener('abort', cancel, { once: true });
          try { dispatch(id, action, payload); } catch { finish({ error: '本机模型设置不可用。' }); }
        });
      } }) });
    }`;
}

export function registerModelCatalog(
  options: LocalModelCatalogRegistration,
  origin: string,
  replyTo: (script: string) => void,
) {
  let store: ReturnType<typeof openModelCatalog> | undefined;
  // ACT: 合成回环只用于工程测试。正式构建默认不启动回环服务、不写入合成连接/模型/默认值；
  // 只有显式 EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1 的测试构建才启用。
  const syntheticTestModelsEnabled = typeof __EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS__ !== "undefined"
    && __EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS__;
  const syntheticLoopback = syntheticTestModelsEnabled ? startSyntheticLoopbackServer() : undefined;
  const active = new Map<string, AbortController>();
  let closed = false;
  function localStore() {
    if (!store) {
      // 受控内测宿主：真实能力按负责人确认清单执行；合成适配器仅工程测试能力。
      setModelExecutionMode("controlledBeta");
      store = openModelCatalog(
        join(options.modelCatalogDataRoot, localModelCatalogDirectory),
        () => openModelCredentialProtection(),
        {
          buildScope: "production",
          security: {
            helperPath: options.helperPath,
            scope: options.scope,
            userDataRoot: options.modelCatalogDataRoot,
            localAppDataRoot: options.localAppDataRoot,
            userDataDirectoryName: options.userDataDirectoryName,
            legacyCatalogDirectory: options.legacyCatalogDirectory,
          },
        },
      );
      if (syntheticLoopback) {
        try {
          seedSyntheticLoopbackCatalog(store, syntheticLoopback.origin);
        } catch (error) {
          store.close();
          store = undefined;
          throw error;
        }
      }
    }
    return store;
  }
  setLocalModelCatalogHost({
    read: () => localStore().read(),
    readSecret: connectionId => localStore().readSecret(connectionId),
  });
  try {
    localStore();
  } catch {
    // ACT: Host 保持已注册；首次读取会重试并让 API 返回明确加载失败，而不是伪装成空目录。
  }
  async function handle(detail: { id?: unknown; action?: unknown; payload?: unknown }) {
    const { id, action, payload } = detail;
    if (closed || typeof id !== "string" || !/^[\da-f-]{36}$/i.test(id)) return;
    if (action === "cancel") { active.get(id)?.abort(); return; }
    if (active.has(id) || active.size >= 8) return;
    const controller = new AbortController();
    active.set(id, controller);
    function reply(result: { value?: unknown; error?: string; code?: string }) {
      if (!closed && !controller.signal.aborted) replyTo(`if (window === window.top && location.origin === ${JSON.stringify(origin)} && !new URLSearchParams(location.search).has('remote') && !new URLSearchParams(location.search).has('host')) window.dispatchEvent(new CustomEvent('evideo:modelCatalogReply', {detail:${JSON.stringify({ id, ...result })}}));`);
    }
    try {
      if (action === "read") return reply({ value: localStore().read() });
      if (action === "save") return reply({ value: localStore().save(payload) });
      if (action === "discover" || action === "test") {
        localStore();
        const request = payload && typeof payload === "object" ? payload as { connection?: unknown; secret?: unknown } : {};
        const connection = request.connection && typeof request.connection === "object"
          ? request.connection as { id?: unknown; protocolId?: unknown; name?: unknown; endpoint?: unknown; config?: unknown }
          : {};
        if (connection.protocolId === "kling-video") {
          if (typeof connection.id !== "string") throw new Error("供应商配置无效。");
          if (action === "discover") return reply({ value: {
            source: "builtin",
            models: klingReadyCatalogModels().map(model => klingCatalogDefinitionToInput(model) satisfies ModelEditorInput),
          } });
          const secret = typeof request.secret === "string" && request.secret ? request.secret : localStore().readSecret(connection.id);
          if (!secret) throw new Error("请先设置 Kling API Key。");
          return reply({ value: {
            source: "real",
            ...await testLocalMediaProvider(
              "kling-video-omni",
              connection as Parameters<typeof testLocalMediaProvider>[1],
              secret,
              controller.signal,
            ),
          } });
        }
        if (connection.protocolId === "happywan-video") {
          if (typeof connection.id !== "string") throw new Error("供应商配置无效。");
          if (action === "discover") return reply({ value: {
            source: "builtin",
            models: happywanCatalogModels.map(model => happywanCatalogDefinitionToInput(model) satisfies ModelEditorInput),
          } });
          const secret = typeof request.secret === "string" && request.secret ? request.secret : localStore().readSecret(connection.id);
          if (!secret) throw new Error("请先设置 HappyWan API Key。");
          return reply({ value: {
            source: "real",
            ...await testLocalMediaProvider(
              "happywanVideo",
              connection as Parameters<typeof testLocalMediaProvider>[1],
              secret,
              controller.signal,
            ),
          } });
        }
        // OpenAI / Anthropic 三种对话协议：真实模型发现与真实连接测试（GET /models，不发送对话请求）。
        if (typeof connection.id !== "string") throw new Error("供应商配置无效。");
        const secret = typeof request.secret === "string" && request.secret ? request.secret : localStore().readSecret(connection.id);
        const inspectConnection = connection as Parameters<typeof testLocalChatProvider>[0];
        if (action === "discover") return reply({ value: {
          source: "real",
          ...await discoverLocalChatModels(inspectConnection, secret ?? "", controller.signal),
        } });
        return reply({ value: {
          source: "real",
          ...await testLocalChatProvider(inspectConnection, secret ?? "", controller.signal),
        } });
      }
      reply({ error: "不支持此模型配置操作。" });
    } catch (error) {
      // Do not echo arbitrary exception messages (including their filesystem paths or input values).
      const known = error instanceof CatalogV2Error;
      const security = error instanceof ModelCatalogSecurityError;
      const blocked = !!error && typeof error === "object" && "code" in error && error.code === modelExecutionBlockedCode;
      const message = known ? catalogErrorMessage(error.code)
        : security ? "模型配置目录安全检查失败，模型配置中心暂不可用。"
          : error instanceof Error && /^[\u3400-\u9fff]/.test(error.message) ? error.message : "本机模型配置操作失败。";
      // 只记录稳定的错误码，不记录路径、输入值或凭据；便于定位“安全检查失败”的具体原因。
      if (security) console.error(`[modelCatalog] 安全检查未通过：${error.code}`);
      else if (known) console.error(`[modelCatalog] 模型配置操作未通过：${error.code}`);
      reply({ error: message, ...(known || security ? { code: error.code } : blocked ? { code: modelExecutionBlockedCode } : {}) });
    } finally { active.delete(id); }
  }
  return { handle, close() {
    closed = true;
    active.forEach(controller => controller.abort());
    setLocalModelCatalogHost();
    store?.close();
    syntheticLoopback?.stop();
  } };
}

function catalogErrorMessage(code: CatalogV2Error["code"]) {
  const messages: Partial<Record<CatalogV2Error["code"], string>> = {
    INVALID_CATALOG: "模型配置格式无效。",
    INVALID_ENDPOINT: "供应商地址无效。",
    PROTOCOL_IMMUTABLE: "已有连接的协议不能修改，请新建连接。",
    CONNECTION_NOT_FOUND: "供应商连接不存在。",
    MODEL_NOT_FOUND: "模型不存在。",
    DUPLICATE_MODEL: "模型 ID 重复。",
    DUPLICATE_REMOTE_MODEL: "同一连接内的远端模型 ID 重复。",
    INVALID_DEFAULT_REFERENCE: "默认模型不可执行或能力不匹配。",
    DEFAULT_REFERENCE_CONFLICT: "此变更会影响默认模型，请确认后重试。",
    REVISION_CONFLICT: "模型配置已被修改，请重新读取。",
    CREDENTIAL_MATERIAL_FORBIDDEN: "凭据不能写入模型配置。",
    INVALID_CREDENTIAL_ACTION: "API Key 操作无效。",
    ARCHIVED_FOR_NEW_TASK: "归档的连接不能启动新任务。",
    ADAPTER_UNAVAILABLE: "没有匹配的静态适配器。",
  };
  return messages[code] ?? "模型配置校验失败。";
}
