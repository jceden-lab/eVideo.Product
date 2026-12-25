import { onScopeDispose, ref, shallowRef, watch, type Ref } from "vue";
import { translate } from "@toonflow/i18n";
import { getProjectState, initializeProject } from "./projectModel";
import {
  isStaleProjectContent,
  parseProjectContentState,
  projectContentUpdatedEvent,
  shouldAcceptProjectContentResponse,
  type ProjectContentRecord,
} from "./projectContentModel";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M3：项目内容视图的数据来源。
 *
 * 唯一数据来源是 GET /api/project/get（统一创作工程 project.json，只读，服务端 no-store）。
 * 前端不做工程数据的乐观更新或本地持久化缓存；每次刷新都重新读取真实工程。
 * 刷新触发：挂载时读取一次、对话里受控工具写入工程后的事件、窗口重新获得焦点、用户手动「重新读取」。
 * 所有异步结果都按「请求序号 + 目录」校验，过期响应整包丢弃；同一工程的 revision 回退视为过期。
 */

export type ProjectContentLoadState = "loading" | "ready" | "error";

function failureMessage(cause: unknown) {
  const response = (cause as { response?: { data?: { message?: unknown } } } | undefined)?.response;
  const message = response?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  return translate("读取项目内容失败，请稍后重试。");
}

export function useProjectContent(directory: Ref<string | undefined>) {
  const state = ref<ProjectContentLoadState>("loading");
  const refreshing = ref(false);
  const initializing = ref(false);
  const error = ref("");
  const project = shallowRef<ProjectContentRecord | null>(null);
  const initialized = ref(false);
  const loadedAt = ref(0);

  let sequence = 0;
  let inFlight = false;
  let queued = false;
  let disposed = false;
  let loaded = false;

  function apply(next: ProjectContentRecord | null, nextInitialized: boolean) {
    const previous = project.value;
    if (isStaleProjectContent(previous, next)) return;
    project.value = next;
    initialized.value = nextInitialized;
  }

  async function run(quiet: boolean) {
    const target = directory.value;
    if (!target) return;
    if (inFlight) { queued = true; return; }
    inFlight = true;
    const token = ++sequence;
    if (quiet) refreshing.value = true;
    else {
      refreshing.value = false;
      if (!loaded) state.value = "loading";
    }
    if (!quiet || !error.value) error.value = "";
    try {
      const raw = await getProjectState(target);
      if (disposed) return;
      const parsed = parseProjectContentState(raw);
      if (!shouldAcceptProjectContentResponse({
        requestDirectory: target,
        currentDirectory: directory.value,
        requestToken: token,
        currentToken: sequence,
        previous: project.value,
        next: parsed.project,
      })) return;
      apply(parsed.project, parsed.initialized);
      loaded = true;
      loadedAt.value = Date.now();
      state.value = "ready";
      error.value = "";
    } catch (cause) {
      if (disposed || token !== sequence || directory.value !== target) return;
      error.value = failureMessage(cause);
      if (!loaded) state.value = "error";
    } finally {
      inFlight = false;
      refreshing.value = false;
      if (queued) {
        queued = false;
        if (!disposed) void run(true);
      }
    }
  }

  function onProjectUpdated(event: Event) {
    const detail = (event as CustomEvent<{ directory?: unknown } | undefined>).detail;
    if (detail && typeof detail.directory === "string" && detail.directory !== directory.value) return;
    void run(true);
  }

  function refreshIfStale() {
    if (!loaded || Date.now() - loadedAt.value < 5000) return;
    void run(true);
  }

  function onFocus() { refreshIfStale(); }
  function onVisibilityChange() { if (document.visibilityState === "visible") refreshIfStale(); }

  window.addEventListener(projectContentUpdatedEvent, onProjectUpdated);
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onVisibilityChange);
  onScopeDispose(() => {
    disposed = true;
    window.removeEventListener(projectContentUpdatedEvent, onProjectUpdated);
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  watch(directory, () => {
    sequence++;
    project.value = null;
    initialized.value = false;
    loaded = false;
    loadedAt.value = 0;
    error.value = "";
    state.value = "loading";
    void run(false);
  }, { immediate: true });

  /** 手动重新读取（保留当前内容直到新结果返回，失败时给出错误反馈）。 */
  function reload() {
    void run(false);
  }

  /** 仅在 project.json 尚不存在时使用：显式用户操作，独占创建工程文件后重新读取。 */
  async function createProjectFile() {
    const target = directory.value;
    if (!target || initializing.value) return;
    initializing.value = true;
    error.value = "";
    try {
      await initializeProject(target);
      await run(false);
    } catch (cause) {
      if (!disposed) error.value = failureMessage(cause);
    } finally {
      initializing.value = false;
    }
  }

  return { state, refreshing, initializing, error, project, initialized, reload, createProjectFile };
}
