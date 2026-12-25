import { setLocaleFallback, t, translateMessage } from "@toonflow/server/i18n";
import { setRuntimeHost } from "@toonflow/server/platform";
import { detectLocale, normalizeLocale } from "@toonflow/i18n";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { hostname } from "node:os";
import { existsSync, writeAtomicSync } from "@toonflow/file";
import { file } from "@toonflow/file/bun";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { dlopen, ptr } from "bun:ffi";
import type { DesktopRuntime, PluginInstallRequest } from "@toonflow/server/desktop";
import { showNativeSplash } from "@toonflow/startup";
import Electrobun, { ApplicationMenu, BrowserWindow, PATHS, Screen, Utils, Updater } from "electrobun/main";
import { parseInstallUrl } from "./protocol";
import saveFile, { selectSaveFile } from "./saveFile";
import createLinuxDebUpdater from "./update/linuxDebUpdater";
import { windowsInternalAlpha } from "../../../packages/assets/productBrand";
import { createProductIdentity, getProductProfile, type ProductIdentity } from "../../../packages/assets/productProfile";
import { verifyPackagedProductIdentity } from "./productIdentity";
import { resolveWindowsProductPaths } from "./productPaths";
import { acquireSingleInstance, type SingleInstanceLease } from "./singleInstance";
import { setModelExecutionMode } from "../../../packages/modelCatalog/controlledExecution";
import type createWindowsUpdater from "./update/windowsUpdater";
import showWindowsNotification from "./windowsNotification";
import registerWindowAppearance from "./windowAppearance";
import registerWindowCaption from "./windowCaption";
import { modelCatalogPreload, registerModelCatalog } from "./modelCatalogBridge";
import { initializeUserProfile, userProfilePreload } from "./userProfileService";
import { licensePreload, createLicenseBridge } from "./license/licenseBridge";
import { desktopLicenseServiceConfigPolicy, resolveLicenseServiceConfig } from "./license/licenseConfig";
import { createLicenseController, type LicenseController } from "./license/licenseController";
import { createLicenseCredentialStore, createWindowsDpapiProtector, type LicenseCredentialProtector } from "./license/licenseCredentialStore";
import type { LicenseSnapshot } from "./license/licenseProtocol";

const execFileAsync = promisify(execFile);
const isWindows = process.platform === "win32";
let displayName = "eVideo";
let desktopInstanceLease: SingleInstanceLease | null | undefined;
const pendingInstalls: PluginInstallRequest[] = [];
let deliverInstall: ((request: PluginInstallRequest) => void) | undefined;
function openUrl(url: string) {
  const request = parseInstallUrl(url);
  if (deliverInstall) deliverInstall(request);
  else if (!pendingInstalls.some(item => item.type === request.type && item.url === request.url)) {
    if (pendingInstalls.length >= 20) throw new Error(t`待确认的安装请求过多，请稍后重试`);
    pendingInstalls.push(request);
  }
}
// 冷启动的 macOS URL 可能先于窗口就绪到达，先接收再等待页面挂载。
if (!isWindows) Electrobun.events.on("open-url", event => {
  try { openUrl(event.data.url); }
  catch (error) {
    void Utils.showMessageBox({ type: "error", title: t`安装链接无效`, message: translateMessage(error instanceof Error ? error.message : "无法打开安装链接") });
  }
});

// ACT: 原生运行时准备窗口收到的安装链接，在主进程接管后交回同一安装队列。
const pendingUrlData = process.env.TOONFLOW_PENDING_URLS;
delete process.env.TOONFLOW_PENDING_URLS;
if (process.platform === "darwin" && pendingUrlData) {
  try {
    if (pendingUrlData.length > 65536) throw new Error("待处理安装链接过长");
    const urls: unknown = JSON.parse(pendingUrlData);
    if (!Array.isArray(urls) || urls.length > 20 || urls.some(url => typeof url !== "string")) throw new Error("待处理安装链接格式无效");
    for (const url of urls) openUrl(url);
  } catch (error) {
    console.error("接收首次启动安装链接失败：", error);
  }
}

async function restoreInstallRegistration(installDirectory: string) {
  const uninstaller = resolve(installDirectory, "UninstallNSIS.exe");
  if (isWindows && existsSync(uninstaller)) {
    try {
      // SDK 启动和更新会重写卸载入口；安装了 NSIS 时统一交给它处理数据保留选项。
      const { identifier, channel } = await file(resolve(PATHS.RESOURCES_FOLDER, "version.json")).json();
      const registryKey = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${identifier}.${channel}`;
      for (const [name, command] of [["UninstallString", `"${uninstaller}"`], ["QuietUninstallString", `"${uninstaller}" /S`]]) {
        await execFileAsync("reg.exe", ["add", registryKey, "/v", name, "/t", "REG_SZ", "/d", command, "/f"], { windowsHide: true });
      }
    } catch (error) {
      console.error("恢复桌面安装注册信息失败：", error);
    }
  }
}

async function start() {
  // 受控内测桌面构建：无论本机直连还是远程/宿主模式，都只允许本机合成/回环模型执行。
  if (isWindows && process.arch === "x64" && windowsInternalAlpha) setModelExecutionMode("controlledBeta");
  let splash: Awaited<ReturnType<typeof showNativeSplash>> | undefined;
  let desktopConnection: Awaited<ReturnType<typeof import("./connection").default>> | undefined;
  let creationWindow: BrowserWindow | undefined;
  let isClosing = false;
  function closeCreationWindow() {
    const current = creationWindow;
    creationWindow = undefined;
    current?.close();
  }

  try {
    // 身份校验必须先于读取用户资料、Model Catalog 或初始化数据目录；不一致时 fail-closed。
    let productIdentity: ProductIdentity | undefined;
    if (isWindows) {
      productIdentity = verifyPackagedProductIdentity({ resourcesFolder: PATHS.RESOURCES_FOLDER });
      displayName = productIdentity.productName;
      const profile = getProductProfile(productIdentity.profileId);
      desktopInstanceLease = acquireSingleInstance(profile.profileId);
      if (!desktopInstanceLease) {
        console.error(`${productIdentity.productName} 已在运行，已阻止重复启动。`);
        await Utils.showMessageBox({ type: "warning", title: productIdentity.productName, message: t`${productIdentity.productName} 已在运行，请切换到已打开的窗口。` });
        Utils.quit();
        return;
      }
    }
    // Linux 安装目录由包管理器管理，数据使用 XDG 用户目录；Windows/macOS 保留原位置。
    const installDirectory = resolve(PATHS.RESOURCES_FOLDER, process.platform === "darwin" ? "../../.." : "../..");
    const dataOverride = process.env.TOONFLOW_DATA_DIR?.trim();
    const localAppDataRoot = resolve(Utils.paths.appData);
    const windowsPaths = isWindows && productIdentity
      ? resolveWindowsProductPaths({
          profileId: productIdentity.profileId,
          installDirectory,
          localAppDataRoot,
          dataDirectoryOverride: dataOverride,
        })
      : undefined;
    const dataDirectory = windowsPaths?.serverDataDirectory ?? (dataOverride ? resolve(dataOverride) : (process.platform === "linux"
      ? resolve(Utils.paths.appData, "toonflow/data") : resolve(installDirectory, "data")));
    const manualTestProfileDirectory = windowsPaths?.manualTestProfileDirectory ?? (dataOverride ? resolve(dataOverride) : resolve(localAppDataRoot, "eVideo/data"));
    // ACT: 自定义模型目录保留原始路径形态，由 ACL helper 拒绝非绝对路径；其他应用数据仍沿用既有 resolve 语义。
    const modelCatalogDataRoot = windowsPaths?.modelCatalogDataRoot ?? dataDirectory;
    const modelCatalogSecurity = isWindows && windowsPaths ? {
      helperPath: resolve(PATHS.RESOURCES_FOLDER, "app/modelCatalogAcl.exe"),
      scope: windowsPaths.modelCatalogAclScope,
      localAppDataRoot,
      userDataDirectoryName: windowsPaths.userDataDirectoryName,
      legacyCatalogDirectory: windowsPaths.legacyCatalogDirectory,
    } : undefined;
    // U3：Desktop 授权客户端只在 Windows x64 内测版本机模式下启用；其他形态不注入授权桥。
    const useLocalLicense = isWindows && process.arch === "x64" && windowsInternalAlpha && Boolean(windowsPaths);
    const licenseDirectory = useLocalLicense && windowsPaths ? resolve(windowsPaths.protectedUserDataRoot, "license") : undefined;
    let publishLicenseSnapshot: (snapshot: LicenseSnapshot) => void = () => undefined;
    let licenseController: LicenseController | undefined;
    if (useLocalLicense && licenseDirectory) {
      const licenseConfig = resolveLicenseServiceConfig({
        env: process.env,
        policy: desktopLicenseServiceConfigPolicy(),
        configFilePaths: [
          resolve(PATHS.RESOURCES_FOLDER, "app/resources/licenseService.json"),
          resolve(PATHS.RESOURCES_FOLDER, "licenseService.json"),
        ],
      });
      let licenseProtector: LicenseCredentialProtector | null = null;
      try {
        licenseProtector = createWindowsDpapiProtector();
      } catch (error) {
        // DPAPI 不可用时不降级为明文存储，授权客户端会安全失败进入受限状态。
        console.error("Windows 授权凭据保护不可用：", error instanceof Error ? error.message : error);
      }
      const licenseStore = createLicenseCredentialStore({ directory: licenseDirectory, protector: licenseProtector });
      licenseController = createLicenseController({
        config: licenseConfig,
        store: licenseStore,
        deviceName: `${displayName} ${hostname()}`.slice(0, 64),
        platform: `${process.platform}-${process.arch}`,
        onChange: snapshot => publishLicenseSnapshot(snapshot),
        // 只记录状态与原因码，不记录任何凭据。
        onLog: event => console.info(event),
      });
    }
    // ACT: 先显示原生动画，再加载服务，避免初始化期间没有反馈。
    const startupSettings = await file(resolve(dataDirectory, "settings.json")).json().catch((error) => {
      if (error.code !== "ENOENT") console.error("读取启动设置失败，使用默认启动动画：", error);
      return null;
    });
    setLocaleFallback(() => normalizeLocale(startupSettings?.settings?.ui?.language)
      ?? detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]));
    if (process.platform === "darwin") {
      // ACT: WKWebView 的 Command 编辑快捷键由原生菜单角色交给当前响应者处理。
      ApplicationMenu.setApplicationMenu([
        { label: "Toonflow", submenu: [
          { role: "about" },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "showAll" },
          { type: "separator" },
          { role: "quit" },
        ] },
        { label: t`编辑`, submenu: [
          { role: "undo", label: t`撤销` },
          { role: "redo", label: t`重做` },
          { type: "separator" },
          { role: "cut", label: t`剪切` },
          { role: "copy", label: t`复制` },
          { role: "paste", label: t`粘贴` },
          { role: "selectAll", label: t`全选` },
        ] },
      ]);
    }
    try {
      if ((process.platform === "darwin" || process.platform === "win32" && process.arch === "x64")
        && startupSettings?.settings?.ui?.startupAnimation !== false) {
        splash = await showNativeSplash(resolve(PATHS.VIEWS_FOLDER, "../startup"), () => {
          isClosing = true;
          splash = undefined;
          Utils.quit();
        });
      }
    } catch (error) {
      console.error("原生启动画面创建失败：", error);
    }
    if (isClosing) {
      splash?.close();
      return;
    }
    setRuntimeHost("desktop");
    const { createApp } = await import("@toonflow/server/app");
    const { closeBrowsers } = await import("@toonflow/server/browser");
    const { hash, version, identifier, channel } = await file(resolve(PATHS.RESOURCES_FOLDER, "version.json")).json();
    if (typeof hash !== "string" || !hash) throw new Error(t`应用构建标识缺失，无法同步内置插件`);
    const app = await createApp({
      webRoot: resolve(PATHS.VIEWS_FOLDER, "mainview"),
      productIdentity: productIdentity ?? createProductIdentity("v1", typeof version === "string" ? version : "1.0.0"),
      dataDirectory,
      toolsRoot: resolve(PATHS.VIEWS_FOLDER, "../tools"),
      nodesRoot: resolve(PATHS.VIEWS_FOLDER, "../nodes"),
      extRoot: resolve(PATHS.VIEWS_FOLDER, "../ext"),
      skillsRoot: resolve(PATHS.VIEWS_FOLDER, "../skills"),
      // ACT: 暂不安装内置团队，随团队打包一同恢复。
      // agentsRoot: resolve(PATHS.VIEWS_FOLDER, "../agents"),
      pluginRevision: hash,
      // U4：Windows 内测桌面把 U3 授权控制器作为 Local Server 唯一可信授权来源（进程内对象，
      // 不来自任何 HTTP 输入）；未拿到控制器时同样 enforce → 受保护操作一律拒绝（fail-closed）。
      // 其他产品形态（非 Windows 内测桌面）不启用 Local Server 授权边界。
      licenseEnforcement: useLocalLicense ? "enforce" : "disabled",
      licenseAuthority: licenseController ?? null,
    });
    const hostSecret = randomBytes(32).toString("hex");
    const { registerHostClient } = await import("@toonflow/server/multiTenant");
    registerHostClient(app, hostSecret);
    const { default: createDesktopConnection } = await import("./connection");
    const connection = desktopConnection = await createDesktopConnection(app, dataDirectory, resolve(PATHS.VIEWS_FOLDER, "../mcp/stdio.js"), (port, remote, hostMode) => {
      deliverInstall = undefined;
      closeCreationWindow();
      saveRuntime(port);
      mainWindow.webview.setNavigationRules(getNavigationRules(port));
      mainWindow.webview.loadURL(getMainWindowUrl(port, remote, hostMode));
    }, error => {
      console.error("设备连接切换失败：", error);
      void Utils.showMessageBox({ type: "error", title: t`设备连接失败`, message: error instanceof Error ? error.message : String(error) });
    }, licenseController ? { licenseGate: licenseController } : undefined);
    if (isClosing) { await connection.close(); return; }
    console.log(`桌面服务：http://127.0.0.1:${connection.port}`);

    const { workArea } = Screen.getPrimaryDisplay();
    // ACT: 宽高分别限制在屏幕可用区域内，预留标题栏和边距，不固定比例。
    const width = Math.min(1280, workArea.width - 64);
    const height = Math.min(960, workArea.height - 64);
    const chromeToken = randomBytes(24).toString('hex');
    const localOrigin = `http://127.0.0.1:${connection.port}`;
    const userProfileState = !connection.remote && !connection.hostMode
      ? initializeUserProfile({
          templatePath: resolve(PATHS.RESOURCES_FOLDER, "app/resources/defaultUserProfile.json"),
          dataDirectory: windowsPaths?.userProfileDirectory ?? (dataOverride ?? resolve(localAppDataRoot, "eVideo/data")),
          requireAbsoluteDataDirectory: Boolean(dataOverride),
        })
      : undefined;
    let manualTestProfilePreloadScript = "";
    if (__EVIDEO_ENABLE_MANUAL_TEST_PROFILE__ && isWindows && !connection.remote && !connection.hostMode) {
      const { loadManualTestProfile, manualTestProfilePreload } = await import("./manualTestProfile");
      const localTestProfile = loadManualTestProfile(manualTestProfileDirectory);
      if (localTestProfile) manualTestProfilePreloadScript = manualTestProfilePreload(localOrigin, localTestProfile);
    }
    const useLocalCatalog = isWindows && process.arch === 'x64' && windowsInternalAlpha && !connection.remote && !connection.hostMode;
    const catalogToken = randomBytes(32).toString('hex');
    const licenseToken = randomBytes(32).toString('hex');
    const licensePreloadScript = licenseController && !connection.remote && !connection.hostMode ? licensePreload(localOrigin, licenseToken) : "";
    const useCustomCaption = useLocalCatalog && process.env.EVIDEO_USE_SYSTEM_TITLEBAR !== '1';
    const createMainWindow = (customCaption: boolean) => new BrowserWindow({
      title: displayName,
      titleBarStyle: customCaption ? 'hiddenInset' : 'default',
      url: getMainWindowUrl(connection.port, connection.remote, connection.hostMode),
      navigationRules: JSON.stringify(getNavigationRules(connection.port)),
      // ACT: Windows SDK 未接管普通新窗口请求，在创建 WebView 弹窗前交给宿主。
      preload: `
        (() => {
          ${useLocalCatalog ? modelCatalogPreload(localOrigin, catalogToken) : ''}
          ${userProfileState ? userProfilePreload(localOrigin, userProfileState) : ''}
          ${manualTestProfilePreloadScript}
          ${licensePreloadScript}
          ${customCaption ? `
          if (window === window.top && location.origin === ${JSON.stringify(localOrigin)} && !new URLSearchParams(location.search).has('remote')) {
            Object.defineProperty(window, 'evideoWindow', { value: Object.freeze({ action(action) {
              window.__electrobunSendToHost({ type: 'evideoWindowAction', token: ${JSON.stringify(chromeToken)}, action });
            } }) });
          }
          ` : ''}
          window.toonflowHostReady = window !== window.top || location.protocol !== "http:" || location.hostname !== "127.0.0.1"
            || new URLSearchParams(location.search).get("remote") === "1" || new URLSearchParams(location.search).get("host") !== "1"
            ? Promise.resolve()
            : fetch("/api/multiTenant/hostSession", {
              method: "POST",
              headers: { "x-toonflow-host-token": ${JSON.stringify(hostSecret)}, "x-toonflow-workspace": "1" },
            }).then(async response => {
              if (!response.ok) {
                const body = await response.json().catch(() => ({}));
                throw new Error(body.message || ${JSON.stringify(t`登录失败`)});
              }
            });
          // 开发者工具仅通过设置调用宿主 API 打开，屏蔽 WebView 的默认入口。
          window.addEventListener("keydown", event => {
            if (event.key === "F12" || ["KeyI", "KeyJ", "KeyC"].includes(event.code)
              && (event.ctrlKey && event.shiftKey || event.metaKey && event.altKey)) {
              event.preventDefault();
            }
          }, true);
          window.addEventListener("contextmenu", event => event.preventDefault(), true);
          function openExternal(url) {
            const target = new URL(url, document.baseURI);
            if (!["http:", "https:"].includes(target.protocol)) return false;
            if (window === window.top && target.origin === window.location.origin) return false;
            window.__electrobunSendToHost({ type: "openExternal", url: target.href });
            return true;
          }
          const openWindow = window.open.bind(window);
          window.open = (url, ...options) => url && openExternal(url) ? null : openWindow(url, ...options);
          function openLink(event) {
            if (event.button !== 0 && event.button !== 1) return;
            const link = event.composedPath().find(element => element instanceof HTMLAnchorElement);
            if (!link?.href || !openExternal(link.href)) return;
            event.preventDefault();
          }
          window.addEventListener("click", openLink, true);
          window.addEventListener("auxclick", openLink, true);
        })();
      `,
      hidden: customCaption || Boolean(splash),
      frame: {
        width,
        height,
        x: workArea.x + Math.round((workArea.width - width) / 2),
        y: workArea.y + Math.round((workArea.height - height) / 2),
      },
    });
    let mainWindow: BrowserWindow;
    let windowCaption: ReturnType<typeof registerWindowCaption> | undefined;
    if (useCustomCaption) {
      let customWindow: BrowserWindow | undefined;
      try {
        customWindow = createMainWindow(true);
        windowCaption = registerWindowCaption(customWindow);
        mainWindow = customWindow;
      } catch (error) {
        console.error('自定义窗口顶栏不可用，保留原生标题栏：', error);
        mainWindow = createMainWindow(false);
        customWindow?.close();
      }
    } else mainWindow = createMainWindow(false);
    registerWindowAppearance(mainWindow);
    const modelCatalog = useLocalCatalog && modelCatalogSecurity
      ? registerModelCatalog({
          modelCatalogDataRoot,
          ...modelCatalogSecurity,
        }, localOrigin, script => mainWindow.webview.executeJavascript(script))
      : undefined;
    mainWindow.on("close", () => modelCatalog?.close());
    const licenseBridge = licenseController && licensePreloadScript
      ? createLicenseBridge({
          controller: licenseController,
          origin: localOrigin,
          replyTo: script => {
            if (!isClosing) mainWindow.webview.executeJavascript(script);
          },
        })
      : undefined;
    if (licenseController && licenseBridge) {
      publishLicenseSnapshot = snapshot => licenseBridge.publish(snapshot);
      licenseController.start();
    }
    const quitApproval = new AsyncLocalStorage<boolean>();
    let quitReady = false;
    let quitAckTimer: ReturnType<typeof setTimeout> | undefined;
    let pendingQuit: { requestId: string; resolve: (confirmed: boolean | undefined) => void } | undefined;
    async function confirmQuit() {
      if (isClosing) return true;
      if (pendingQuit) return false;
      const { promise, resolve } = Promise.withResolvers<boolean | undefined>();
      const request = { requestId: crypto.randomUUID(), resolve };
      pendingQuit = request;
      try {
        if (quitReady) {
          try {
            mainWindow.unminimize();
            mainWindow.show();
            mainWindow.activate();
            // ACT: 只限制页面接收请求的时间，不限制用户阅读弹窗；页面失去响应时仍可退出。
            quitAckTimer = setTimeout(() => request.resolve(undefined), 3000);
            mainWindow.webview.executeJavascript(`window.dispatchEvent(new CustomEvent("toonflow:confirm-quit", { detail: ${JSON.stringify({ requestId: request.requestId })} }));`);
            const confirmed = await promise;
            if (confirmed !== undefined) return confirmed;
            mainWindow.webview.executeJavascript(`window.dispatchEvent(new CustomEvent("toonflow:confirm-quit", { detail: ${JSON.stringify({ requestId: request.requestId, cancelled: true })} }));`);
          } catch (error) {
            console.error("应用内退出弹窗显示失败：", error);
          } finally {
            clearTimeout(quitAckTimer);
          }
        }
        // ACT: 页面未就绪或加载失败时保留原生后备，正常界面使用应用内弹窗。
        const result = await Utils.showMessageBox({
          type: "warning",
          title: isWindows ? t`退出 eVideo` : t`退出 Toonflow`,
          message: t`退出后，正在运行的任务将被中断。确定要退出吗？`,
          buttons: [t`取消`, t`退出`],
          defaultId: 0,
          cancelId: 0,
        });
        return result.response === 1;
      } finally {
        if (pendingQuit === request) pendingQuit = undefined;
      }
    }
    function requestQuit(event: { response?: { allow: boolean } }) {
      if (isClosing || quitApproval.getStore()) return;
      event.response = { allow: false };
      if (pendingQuit) return;
      void confirmQuit().then(confirmed => {
        if (confirmed) quitApproval.run(true, () => Utils.quit());
      }).catch(error => console.error("退出确认失败：", error));
    }
    Electrobun.events.on(`will-close-${mainWindow.id}`, requestQuit);
    Electrobun.events.on("before-quit", requestQuit);
    let isControlHeld = () => false;
    let navigationTimer: ReturnType<typeof setTimeout> | undefined;
    function openLink(detail: unknown) {
      if (isClosing) return;
      const url = typeof detail === "string" ? detail : detail && typeof detail === "object" && "url" in detail ? detail.url : undefined;
      if (typeof url !== "string" || !URL.canParse(url)) return;
      const target = new URL(url);
      if (target.protocol !== "http:" && target.protocol !== "https:") return;
      const current = new URL(mainWindow.webview.url!);
      if (connection.hostMode && target.origin === current.origin && !target.username && !target.password
        && target.pathname === "/" && !target.search && target.hash === "#/multiTenant") {
        mainWindow.webview.loadURL(getMainWindowUrl(connection.port, connection.remote, true));
        mainWindow.unminimize();
        mainWindow.show();
        mainWindow.activate();
        return;
      }
      if (connection.hostMode && !connection.remote && !target.username && !target.password
        && target.origin === "http://127.0.0.1:10888" && target.pathname === "/" && !target.search
        && (!target.hash || target.hash === "#/home")) {
        if (creationWindow) {
          creationWindow.unminimize();
          creationWindow.show();
          creationWindow.activate();
          return;
        }
        const creationWidth = Math.min(1100, workArea.width - 64);
        const creationHeight = Math.min(800, workArea.height - 64);
        const opened = creationWindow = new BrowserWindow({
          title: displayName,
          url: "http://127.0.0.1:10888/#/home",
          navigationRules: JSON.stringify(getNavigationRules(10888)),
          sandbox: true,
          preload: `
            (() => {
              if (window !== window.top || location.origin !== "http://127.0.0.1:10888") return;
              const bootstrapKey = "toonflow.hostWebReady";
              let bootstrapped = window.name === bootstrapKey;
              try { bootstrapped ||= sessionStorage.getItem(bootstrapKey) === "1"; } catch {}
              window.toonflowHostReady = bootstrapped ? Promise.resolve() : fetch("/api/multiTenant/user/host", {
                method: "POST",
                headers: { "x-toonflow-host-token": ${JSON.stringify(hostSecret)}, "x-toonflow-workspace": "1" },
              }).then(async response => {
                if (!response.ok) {
                  const body = await response.json().catch(() => ({}));
                  throw new Error(body.message || ${JSON.stringify(t`登录失败`)});
                }
                try { sessionStorage.setItem(bootstrapKey, "1"); } catch {}
                // ACT: 存储受限时用窗口名称保留非敏感标记，避免显式退出后被重载自动登录。
                try { window.name = bootstrapKey; } catch {}
              });
            })();
          `,
          frame: {
            width: creationWidth,
            height: creationHeight,
            x: workArea.x + Math.round((workArea.width - creationWidth) / 2),
            y: workArea.y + Math.round((workArea.height - creationHeight) / 2),
          },
        });
        registerWindowAppearance(opened);
        opened.on("close", () => { if (creationWindow === opened) creationWindow = undefined; });
        return;
      }
      if (process.platform === "win32" && target.origin === current.origin && target.pathname === current.pathname && target.search === current.search) {
        // ACT: SDK 把 Ctrl 刷新误判为新窗口；松开后恢复内部导航，避免再次触发误判。
        clearTimeout(navigationTimer);
        const navigate = () => {
          if (isClosing) return;
          if (isControlHeld()) { navigationTimer = setTimeout(navigate, 50); return; }
          navigationTimer = undefined;
          let url = target.href;
          if (connection.hostMode) {
            const destination = new URL(getMainWindowUrl(connection.port, connection.remote, true));
            // ACT: 只保留后台根与当前页面；新增后台页时同步白名单，其他目标仍回后台。
            if (["#/multiTenant", "#/multiTenant/overview", "#/multiTenant/configuration", "#/multiTenant/users", "#/multiTenant/sourceMapping", "#/multiTenant/models", "#/multiTenant/providers", "#/multiTenant/prices"].includes(target.hash)) destination.hash = target.hash;
            url = destination.href;
          }
          mainWindow.webview.loadURL(url);
        };
        navigate();
        return;
      }
      if (!Utils.openExternal(target.href)) {
        void Utils.showMessageBox({ type: "error", title: t`打开链接失败`, message: t`请检查默认浏览器设置后重试。` });
      }
    }
    // SDK 的全局事件不带 WebView ID，使用事件名后缀限定主窗口。
    Electrobun.events.on(`new-window-open-${mainWindow.webview.id}`, (event: { data: { detail: unknown } }) => openLink(event.data.detail));
    function sendWindowState() {
      if (!windowCaption || isClosing) return;
      mainWindow.webview.executeJavascript(`window.dispatchEvent(new CustomEvent('evideo:windowMaximized', { detail: ${mainWindow.isMaximized()} }));`);
    }
    if (windowCaption) mainWindow.on('resize', sendWindowState);
    Electrobun.events.on(`host-message-${mainWindow.webview.id}`, (event: { data: { detail: unknown } }) => {
      const detail = event.data.detail;
      if (!detail || typeof detail !== "object" || !("type" in detail)) return;
      if (detail.type === 'evideoModelCatalog' && modelCatalog && !isClosing && !connection.remote && !connection.hostMode
        && `http://127.0.0.1:${connection.port}` === localOrigin && 'token' in detail && detail.token === catalogToken) {
        void modelCatalog.handle(detail as { id?: unknown; action?: unknown; payload?: unknown });
        return;
      }
      if (detail.type === 'evideoLicense' && licenseBridge && !isClosing && !connection.remote && !connection.hostMode
        && 'token' in detail && detail.token === licenseToken) {
        void licenseBridge.handle(detail as { id?: unknown; action?: unknown; payload?: unknown });
        return;
      }
      if (detail.type === 'evideoWindowAction' && windowCaption && !isClosing && !connection.remote && !connection.hostMode
        && 'token' in detail && detail.token === chromeToken && 'action' in detail) {
        switch (detail.action) {
          case 'readState': sendWindowState(); break;
          case 'minimize': mainWindow.minimize(); break;
          case 'toggleMaximize':
            if (mainWindow.isMaximized()) mainWindow.unmaximize();
            else mainWindow.maximize();
            sendWindowState();
            break;
          case 'close': mainWindow.requestClose(); break;
        }
        return;
      }
      if (detail.type === "openExternal") openLink(detail);
      if (detail.type === "quitReady" && "ready" in detail && typeof detail.ready === "boolean") {
        quitReady = detail.ready;
        if (!quitReady) pendingQuit?.resolve(false);
      }
      if (detail.type === "quitShown" && "requestId" in detail && detail.requestId === pendingQuit?.requestId) clearTimeout(quitAckTimer);
      if (detail.type === "confirmQuit" && "requestId" in detail && detail.requestId === pendingQuit?.requestId
        && "confirmed" in detail && typeof detail.confirmed === "boolean") pendingQuit?.resolve(detail.confirmed);
    });
    if (windowCaption && !splash) mainWindow.show();
    // 页面重载时监听器随旧页面销毁，安装请求等新页面 ready 后再投递。
    Electrobun.events.on(`will-navigate-${mainWindow.webview.id}`, (event: { data: { detail: unknown } }) => {
      let detail = event.data.detail;
      if (typeof detail === "string") {
        try { detail = JSON.parse(detail); }
        catch { /* 兼容直接携带 URL 的导航通知。 */ }
      }
      if (detail && typeof detail === "object" && "allowed" in detail && detail.allowed === false) {
        openLink(detail);
        return;
      }
      quitReady = false;
      pendingQuit?.resolve(false);
      deliverInstall = undefined;
    });
    let isShowing = false;
    const lifecycle = Utils as unknown as Parameters<typeof createWindowsUpdater>[1];
    const updater: DesktopRuntime["updater"] = isWindows ? {
      async getLocalInfo() { return { version, channel, hash, baseUrl: "" }; },
      updateInfo() { return undefined; },
      async checkForUpdate() { return { error: t`eVideo 当前版本不提供自动更新` }; },
    }
      : process.platform === "linux" && process.env.TOONFLOW_INSTALL_METHOD === "deb"
        ? createLinuxDebUpdater(PATHS.RESOURCES_FOLDER, dataDirectory, lifecycle) : Updater;
    app.locals.desktop = {
      openUrl,
      async showNotification(options) {
        if (process.platform === "win32") {
          await showWindowsNotification(`${identifier}.${channel}`, resolve(PATHS.RESOURCES_FOLDER, "app.ico"), options, displayName);
        } else {
          Utils.showNotification(options);
        }
      },
      showItemInFolder: Utils.showItemInFolder,
      readClipboardText: Utils.clipboardReadText,
      readClipboardImage: Utils.clipboardReadImage,
      writeClipboardImage: Utils.clipboardWriteImage,
      writeClipboardText: Utils.clipboardWriteText,
      selectSaveFile,
      saveFile,
      async selectProviderFile() {
        const [path] = await Utils.openFileDialog({ allowedFileTypes: "ts", canChooseFiles: true, canChooseDirectory: false, allowsMultipleSelection: false });
        return path ?? null;
      },
      async selectDirectory() {
        const [path] = await Utils.openFileDialog({ canChooseFiles: false, canChooseDirectory: true, allowsMultipleSelection: false });
        return path ?? null;
      },
      async ready(failed = false) {
        if (isClosing) return;
        if (!isShowing) {
          if (splash) {
            await splash.finish();
            if (isClosing || !splash) return;
            mainWindow.show();
            splash.close();
            splash = undefined;
          }
          isShowing = true;
          // ACT: 安装器已完成注册；更新后的修复仅首次展示时执行，不阻塞主窗口。
          void restoreInstallRegistration(installDirectory);
        }
        if (failed && !connection.remote) {
          if (!isWindows) await (Updater as DesktopRuntime["updater"]).confirmStartup?.(true);
          deliverInstall = undefined;
          return;
        }
        if (connection.remote) {
          // 远端离线不代表本机更新启动失败；安装协议等回到独立运行后再投递。
          deliverInstall = undefined;
          if (!isWindows) await (Updater as DesktopRuntime["updater"]).confirmStartup?.();
          return;
        }
        deliverInstall = request => {
          mainWindow.unminimize();
          mainWindow.show();
          mainWindow.activate();
          mainWindow.webview.executeJavascript(`window.dispatchEvent(new CustomEvent("toonflow:install-plugin", { detail: ${JSON.stringify(request)} }));`);
        };
        while (pendingInstalls.length) {
          deliverInstall(pendingInstalls[0]!);
          pendingInstalls.shift();
        }
        if (!isWindows) await (Updater as DesktopRuntime["updater"]).confirmStartup?.();
      },
      openDevTools() { mainWindow.webview.openDevTools(); },
      updater: {
        ...updater,
        ...(updater.applyUpdate ? { applyUpdate: async () => {
          if (!await confirmQuit()) throw new Error(t`更新重启已取消`);
          // ACT: 只批准这次更新调用链中的退出；普通关闭仍需确认，更新失败后不会留下全局放行状态。
          await quitApproval.run(true, () => updater.applyUpdate!());
        } } : {}),
      },
    } satisfies DesktopRuntime;
    if (process.platform === "win32") {
      // ACT: Electrobun 2.0.5 的主窗口未加载应用图标，复用构建产物中的应用 ICO。
      const user32 = dlopen("user32.dll", {
        LoadImageW: { args: ["ptr", "ptr", "u32", "i32", "i32", "u32"], returns: "ptr" },
        SendMessageW: { args: ["ptr", "u32", "u64", "ptr"], returns: "ptr" },
        GetDpiForWindow: { args: ["ptr"], returns: "u32" },
        GetSystemMetricsForDpi: { args: ["i32", "u32"], returns: "i32" },
        DestroyIcon: { args: ["ptr"], returns: "i32" },
        GetAsyncKeyState: { args: ["i32"], returns: "i16" },
      });
      const native = user32.symbols;
      isControlHeld = () => Boolean(native.GetAsyncKeyState(0x11) & 0x8000);
      const window = mainWindow.ptr;
      const dpi = native.GetDpiForWindow(window);
      const iconPath = Buffer.from(`${resolve(PATHS.RESOURCES_FOLDER, "app.ico")}\0`, "utf16le");
      // ICON_SMALL / ICON_BIG，各自使用当前窗口 DPI 对应的系统尺寸。
      const icons = [49, 11].map((metric) => native.LoadImageW(
        null, ptr(iconPath), 1, native.GetSystemMetricsForDpi(metric, dpi), native.GetSystemMetricsForDpi(metric + 1, dpi), 0x10,
      ));
      const closeIcons = () => {
        clearTimeout(navigationTimer);
        for (const icon of icons) if (icon) native.DestroyIcon(icon);
        user32.close();
      };
      if (icons.some((icon) => !icon)) {
        closeIcons();
        throw new Error(t`无法加载主窗口图标`);
      }
      icons.forEach((icon, type) => native.SendMessageW(window, 0x80, type, icon));
      mainWindow.on("close", closeIcons);
    }
    mainWindow.on("close", () => {
      isClosing = true;
      licenseController?.stop();
      licenseBridge?.close();
      closeCreationWindow();
      void connection.close().catch(error => console.error("设备连接关闭失败：", error));
      void closeBrowsers().catch(error => console.error("浏览器关闭失败：", error));
      deliverInstall = undefined;
      pendingInstalls.length = 0;
      splash?.close();
      splash = undefined;
    });
    function saveRuntime(port: number) {
      if (process.platform === "win32" || process.platform === "linux") {
        // ACT: 切换连接也更新端口；启动器通过 PID 忽略已退出进程留下的记录。
        writeAtomicSync(resolve(process.platform === "linux" ? dataDirectory : PATHS.RESOURCES_FOLDER, "desktopRuntime.json"), JSON.stringify({ pid: process.pid, port }));
      }
    }
    saveRuntime(connection.port);
    function getMainWindowUrl(port: number, remote: boolean, hostMode: boolean) {
      const buildQuery = `&v=${encodeURIComponent(typeof version === "string" ? version : "")}&build=${encodeURIComponent(hash)}`;
      return `http://127.0.0.1:${port}/?desktop=1${buildQuery}${remote ? "&remote=1" : ""}${hostMode ? "&host=1#/multiTenant" : ""}`;
    }
    function getNavigationRules(port: number) {
      return ["^http://*", "^https://*", `http://127.0.0.1:${port}/*`];
    }
  } catch (error) {
    isClosing = true;
    closeCreationWindow();
    await desktopConnection?.close().catch(error => console.error("设备连接关闭失败：", error));
    splash?.close();
    console.error("桌面启动失败：", error);
    Utils.quit(1);
  }
}

void start();
