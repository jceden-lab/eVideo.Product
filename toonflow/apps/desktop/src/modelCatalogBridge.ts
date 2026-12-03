import { join } from "node:path";
import { localModelCatalogDirectory } from "../../../packages/modelCatalog/catalog";
import { openModelCatalog } from "./modelCatalogStore";
import { openModelCredentialProtection } from "./modelCredential";
import { inspectLoopbackModels } from "./modelCatalogLoopback";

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
            if (result.error) reject(new Error(result.error)); else resolve(result.value);
          };
          const cancel = () => {
            finish({ error: '已取消' });
            if (send) dispatch(id, 'cancel');
          };
          const timer = setTimeout(() => { finish({ error: '本机模型设置响应超时。' }); if (send) dispatch(id, 'cancel'); }, 12000);
          pending.set(id, finish);
          signal?.addEventListener('abort', cancel, { once: true });
          try { dispatch(id, action, payload); } catch { finish({ error: '本机模型设置不可用。' }); }
        });
      } }) });
    }`;
}

export function registerModelCatalog(directory: string, origin: string, replyTo: (script: string) => void) {
  let store: ReturnType<typeof openModelCatalog> | undefined;
  let protection: ReturnType<typeof openModelCredentialProtection> | undefined;
  const active = new Map<string, AbortController>();
  let closed = false;
  function localStore() {
    protection ??= openModelCredentialProtection();
    return store ??= openModelCatalog(join(directory, localModelCatalogDirectory), protection);
  }
  async function handle(detail: { id?: unknown; action?: unknown; payload?: unknown }) {
    const { id, action, payload } = detail;
    if (closed || typeof id !== "string" || !/^[\da-f-]{36}$/i.test(id)) return;
    if (action === "cancel") { active.get(id)?.abort(); return; }
    if (active.has(id) || active.size >= 8) return;
    const controller = new AbortController();
    active.set(id, controller);
    function reply(result: { value?: unknown; error?: string }) {
      if (!closed && !controller.signal.aborted) replyTo(`if (window === window.top && location.origin === ${JSON.stringify(origin)} && !new URLSearchParams(location.search).has('remote') && !new URLSearchParams(location.search).has('host')) window.dispatchEvent(new CustomEvent('evideo:modelCatalogReply', {detail:${JSON.stringify({ id, ...result })}}));`);
    }
    try {
      if (action === "read") return reply({ value: localStore().read() });
      if (action === "save") return reply({ value: localStore().save(payload) });
      if (action === "discover" || action === "test") return reply({ value: await inspectLoopbackModels(action, payload, controller.signal) });
      reply({ error: "不支持此模型配置操作。" });
    } catch (error) {
      // Do not echo arbitrary exception messages (including their filesystem paths or input values).
      const message = error instanceof Error && /^[\u3400-\u9fff]/.test(error.message) ? error.message : "本机模型配置操作失败。";
      reply({ error: message });
    } finally { active.delete(id); }
  }
  return { handle, close() { closed = true; active.forEach(controller => controller.abort()); store?.close(); protection?.close(); } };
}
