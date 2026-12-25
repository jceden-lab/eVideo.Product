import type { LicenseController } from "./licenseController";
import type { LicenseSnapshot } from "./licenseProtocol";

/**
 * Desktop 主进程 <-> WebView 的授权桥（仅注入本机主窗口顶层页面）。
 * 与 modelCatalogBridge 相同的 host-message 通道；页面只能读取脱敏快照并发起登录/退出/验证请求，
 * 无法自行设置授权状态（状态只存在于主进程内存）。
 */

export function licensePreload(origin: string, token: string): string {
  return `
    if (window === window.top && location.origin === ${JSON.stringify(origin)}
      && !new URLSearchParams(location.search).has('remote') && !new URLSearchParams(location.search).has('host')) {
      const pending = new Map();
      window.addEventListener('evideo:licenseReply', ({ detail }) => {
        if (detail && typeof detail.id === 'string') pending.get(detail.id)?.(detail);
      });
      addEventListener('pagehide', () => {
        for (const reply of pending.values()) reply({ error: '页面已离开。' });
      }, { once: true });
      const send = typeof window.__electrobunSendToHost === 'function' && window.__electrobunSendToHost.bind(window);
      const dispatch = (id, action, payload) => {
        if (!send) throw new Error('本机授权服务不可用。');
        send({ type: 'evideoLicense', token: ${JSON.stringify(token)}, id, action, payload });
      };
      Object.defineProperty(window, 'evideoLicense', { value: Object.freeze({ request(action, payload) {
        return new Promise((resolve, reject) => {
          const id = crypto.randomUUID();
          const timeoutMs = action === 'login' ? 30000 : 15000;
          const finish = (result) => {
            pending.delete(id);
            clearTimeout(timer);
            if (result.error) reject(new Error(result.error));
            else resolve(result.value);
          };
          const timer = setTimeout(() => { finish({ error: '授权服务响应超时，请稍后重试。' }); }, timeoutMs);
          pending.set(id, finish);
          try { dispatch(id, action, payload); } catch { finish({ error: '本机授权服务不可用。' }); }
        });
      } }) });
    }`;
}

export interface LicenseBridge {
  handle(detail: { id?: unknown; action?: unknown; payload?: unknown }): Promise<void>;
  publish(snapshot: LicenseSnapshot): void;
  close(): void;
}

export function createLicenseBridge(options: {
  controller: LicenseController;
  origin: string;
  replyTo: (script: string) => void;
}): LicenseBridge {
  const { controller, origin, replyTo } = options;
  const active = new Set<string>();
  let closed = false;
  const guard = `window === window.top && location.origin === ${JSON.stringify(origin)} && !new URLSearchParams(location.search).has('remote') && !new URLSearchParams(location.search).has('host')`;

  async function handle(detail: { id?: unknown; action?: unknown; payload?: unknown }): Promise<void> {
    const { id, action, payload } = detail;
    if (closed || typeof id !== "string" || !/^[\da-f-]{36}$/iu.test(id)) return;
    if (active.has(id) || active.size >= 8) return;
    active.add(id);
    function reply(result: { value?: unknown; error?: string }) {
      if (closed) return;
      replyTo(`if (${guard}) window.dispatchEvent(new CustomEvent('evideo:licenseReply', {detail:${JSON.stringify({ id, ...result })}}));`);
    }
    try {
      if (action === "state") return reply({ value: controller.snapshot() });
      if (action === "login") {
        const body = payload && typeof payload === "object" ? payload as { userName?: unknown; password?: unknown } : {};
        if (typeof body.userName !== "string" || typeof body.password !== "string") throw new Error("请输入账号和密码。");
        return reply({ value: await controller.login(body.userName, body.password) });
      }
      if (action === "logout") return reply({ value: await controller.logout() });
      if (action === "verify") return reply({ value: await controller.verifyNow() });
      if (action === "resetCredentials") return reply({ value: await controller.resetCredentials() });
      if (action === "devices") return reply({ value: await controller.listDevices() });
      if (action === "revokeDevice") {
        const body = payload && typeof payload === "object" ? payload as { deviceId?: unknown } : {};
        if (typeof body.deviceId !== "string" || !body.deviceId) throw new Error("设备无效。");
        return reply({ value: await controller.revokeDevice(body.deviceId) });
      }
      reply({ error: "不支持此授权操作。" });
    } catch (error) {
      const message = error instanceof Error && /^[\u3400-\u9fff]/u.test(error.message) ? error.message : "授权操作失败。";
      reply({ error: message });
    } finally {
      active.delete(id);
    }
  }

  return {
    handle,
    publish(snapshot) {
      if (closed) return;
      replyTo(`if (${guard}) window.dispatchEvent(new CustomEvent('evideo:licenseState', { detail: ${JSON.stringify(snapshot)} }));`);
    },
    close() {
      closed = true;
      active.clear();
    },
  };
}
