import { createApp, h, nextTick, ref, type App } from "vue";
import { ElButton, ElResult } from "element-plus";
import { isRtlLocale } from "@toonflow/i18n";
import "@/assets/main.scss";
import "element-plus/es/components/message-box/style/css";
import "element-plus/es/components/button/style/css";
import "element-plus/es/components/result/style/css";
import "element-plus/theme-chalk/dark/css-vars.css";

import { initializeMultiTenant } from "@/bootstrap/multiTenant";
import { createCreationApp } from "@/bootstrap/creation";
import { ensureCherryIconFont } from "@/lib/cherryIconFont";
import { actualPlatform } from "@/lib/platform";
import { getMissingBrowserFeatures } from "@/lib/browserCapabilities";
import { publicWeb } from "@/stores/multiTenant";
import { detectLocale, locale, setLocale, translate } from "@toonflow/i18n/vue";
import { assertServerProductIdentity, productDisplayName } from "@/lib/productIdentity";
import { initializeLicense } from "@/stores/license";
import { setModelExecutionMode } from "../../../packages/modelCatalog/controlledExecution";

ensureCherryIconFont();
// 与桌面宿主保持同一执行模式判定：存在本机模型目录桥时，宿主按受控内测模式解析适配器
// （本机合成适配器可用）。渲染进程同步该判定，只用于「设置 → 默认模型」的候选项展示，
// 不参与任何服务端执行闸门；真实图片/视频请求仍由服务端在请求前拒绝。
if ((window as Window & { evideoModelCatalog?: unknown }).evideoModelCatalog) setModelExecutionMode("controlledBeta");
setLocale(detectLocale(navigator.languages));
document.title = productDisplayName();
document.documentElement.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.lang = locale.value;
document.documentElement.dir = isRtlLocale(locale.value) ? "rtl" : "ltr";
let app: App<Element> | undefined;
const requiresWebView2Update = actualPlatform.isDesktop && actualPlatform.isWindows
  && [Map.groupBy, URL.canParse, Promise.withResolvers].some(method => typeof method !== "function");
const requiresMobileWebViewUpdate = actualPlatform.isMobile && getMissingBrowserFeatures().length > 0;
let isMounted = false;

async function notifyDesktopReady(failed = false) {
  if (!actualPlatform.isDesktop || publicWeb.value) return;
  const response = await fetch("/api/desktop/ready", {
    method: "POST",
    headers: { "x-toonflow-desktop": "1", "Content-Type": "application/json", "Accept-Language": locale.value },
    body: JSON.stringify({ failed }),
  });
  if (!response.ok) throw new Error((await response.json()).message || `通知桌面就绪失败（${response.status}）`);
}

// ACT: 已安装客户端的自动更新不经过 NSIS；启动时阻止缺少所需 API 的旧 WebView2 进入业务页面。
async function initialize() {
  if (requiresWebView2Update) throw new Error("当前 Microsoft Edge WebView2 Runtime 版本过旧。请联系管理员修复或更新 WebView2，完成后退出并重新打开应用。");
  if (requiresMobileWebViewUpdate) throw new Error("当前移动端浏览器内核缺少所需能力。请更新应用和系统浏览器内核，完成后退出并重新打开应用。");
  await assertServerProductIdentity();
  await initializeLicense();
  const { session, app: tenantApp } = await initializeMultiTenant();
  app = tenantApp ?? await createCreationApp(session);
  app.mount("#app");
  isMounted = true;
  if (!actualPlatform.isDesktop || session.publicWeb) return;
  await nextTick();
  // ACT: 隐藏的 WebView 不依赖 requestAnimationFrame；等待首页挂载和页面资源就绪。
  if (document.readyState !== "complete") {
    await new Promise<void>((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
  }
  await notifyDesktopReady();
}

void initialize().catch(async (error) => {
  console.error("页面初始化失败：", error);
  if (isMounted) app?.unmount();
  const disconnecting = ref(false);
  const recoveryError = ref("");
  async function disconnectRemote() {
    if (disconnecting.value) return;
    disconnecting.value = true;
    recoveryError.value = "";
    try {
      const response = await fetch("/api/connection/disconnect", { method: "POST", headers: { "x-toonflow-workspace": "1" } });
      if (!response.ok) throw new Error((await response.json()).message || "切回本机失败，请重试");
      if ((await response.json()).restart === "mobile") window.location.href = "toonflow://restart";
    } catch (cause) {
      recoveryError.value = cause instanceof Error ? cause.message : "切回本机失败，请重试";
      disconnecting.value = false;
    }
  }
  createApp({
    render: () => h(ElResult, {
      icon: "error",
      title: requiresWebView2Update ? translate("需要更新 WebView2") : requiresMobileWebViewUpdate ? "需要更新系统浏览器内核" : translate("启动失败"),
      subTitle: error instanceof Error ? error.message : translate("无法加载应用，请重试。"),
    }, {
      extra: () => [h(ElButton, {
        type: "primary",
        disabled: disconnecting.value,
        onClick: () => requiresWebView2Update
          ? window.open("https://developer.microsoft.com/microsoft-edge/webview2/#download", "_blank")
          : window.location.reload(),
      }, () => requiresWebView2Update ? translate("前往微软官网更新") : translate("重试")),
      actualPlatform.isRemoteConnection ? h(ElButton, { loading: disconnecting.value, onClick: disconnectRemote }, () => translate("断开并独立运行")) : null,
      recoveryError.value ? h("p", { role: "alert" }, recoveryError.value) : null],
    }),
  }).mount("#app");
  await nextTick();
  // ACT: 错误页也要结束启动动画，但不能消费尚未注册监听的安装请求。
  await notifyDesktopReady(true).catch((error) => console.error("显示启动错误页失败：", error));
});
