import { createApp, watch, type App } from "vue";
import { createPinia } from "pinia";
import { createPersistedState } from "pinia-plugin-persistedstate";
import type { UserSession } from "@toonflow/multi-tenant-user-web/types";
import { actualPlatform } from "@/lib/platform";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { pluginServerKey } from "@toonflow/plugin-server/vue";
import { createPluginServerHost } from "@/lib/pluginServer";

export async function createCreationApp(session: UserSession): Promise<App<Element>> {
  // ACT: 创作端的模块会注册设备轮询和 MCP 等能力；确认身份后才加载，登录页不接触全局设置。
  const [
    { default: appRoot }, { default: router }, { loadSettings, settingsStorage, devicePreferenceStorage, multiTenantEnabled }, { registerLanguage },
    { registerAnonymousData }, { registerDownloads }, { registerDesktopProtocol }, { registerDesktopAutoUpdate },
  ] = await Promise.all([
    import("@/App.vue"), import("@/router"), import("@/stores/settings"), import("@/lib/i18n"),
    import("@/lib/anonymousData"), import("@/lib/saveFile"), import("@/lib/desktopProtocol"), import("@/stores/desktopUpdate"),
  ]);
  await loadSettings();
  // M5 D-02：导览状态与首页文件夹记忆改用设备级持久化（settings.stores），跨进程重启后仍可读取；
  // 公开网页端保持原有 localStorage 行为，不把界面状态写入服务端账号设置。
  const { registerDevicePreferenceStorage, createDevicePreferenceStorage, browserLocalStorage } = await import("@/lib/devicePreferenceStorage");
  registerDevicePreferenceStorage(session.publicWeb ? null : createDevicePreferenceStorage(devicePreferenceStorage, browserLocalStorage()));
  const app = createApp(appRoot);
  const pluginServer = createPluginServerHost();
  app.provide(pluginServerKey, pluginServer.createServer);
  app.onUnmount(pluginServer.dispose);
  app.onUnmount(registerLanguage());
  app.use(createPinia().use(createPersistedState({ storage: settingsStorage })));
  app.use(router);
  await router.isReady();
  if (!windowsInternalAlpha && session.user?.role !== "user") app.onUnmount(registerAnonymousData());
  app.onUnmount(registerDownloads());
  if (!session.publicWeb) app.onUnmount(watch(multiTenantEnabled, enabled => { if (enabled) window.location.reload(); }));
  if (!windowsInternalAlpha && actualPlatform.isLocalDesktop && !session.publicWeb) {
    app.onUnmount(registerDesktopProtocol());
    app.onUnmount(registerDesktopAutoUpdate());
  }
  return app;
}
