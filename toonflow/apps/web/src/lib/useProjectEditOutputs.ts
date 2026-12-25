import { onScopeDispose, ref, shallowRef, watch, type Ref } from "vue";
import { translate } from "@toonflow/i18n";
import { getEditPlan, listEditPlans, type EditPlanView } from "./editModel";
import { needsRenderWatch } from "./projectEditOutputs";
import { projectContentUpdatedEvent } from "./projectContentModel";
import { userFacingError } from "./userFacingError";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（WP3）：项目内容视图的成片与剪辑计划状态来源。
 *
 * - 只读：GET /api/editing/plans/list（服务端已对账渲染任务）+ 渲染中的单个计划进度。
 * - 渲染中每 2 秒轮询；渲染结束（成功或失败）后派发 toonflow:project-updated，
 *   让项目内容视图自动重新读取工程，用户不需要离开再回来才能看到成片。
 * - 刷新、重启、重新进入时都从服务端重新读取，不缓存、不做乐观更新、不自动重试渲染。
 */

const pollInterval = 2000;

export function useProjectEditOutputs(directory: Ref<string | undefined>, active: Ref<boolean>) {
  const plans = shallowRef<EditPlanView[]>([]);
  const loading = ref(false);
  const error = ref("");
  let sequence = 0;
  let disposed = false;
  let timer = 0;
  let started = false;

  function stopTimer() {
    if (timer) window.clearTimeout(timer);
    timer = 0;
  }

  function schedule(next: readonly EditPlanView[]) {
    stopTimer();
    if (disposed || !active.value || !needsRenderWatch(next)) return;
    timer = window.setTimeout(() => { timer = 0; void run(true); }, pollInterval);
  }

  async function run(quiet: boolean) {
    const target = directory.value;
    if (!target || disposed) return;
    const token = ++sequence;
    if (!quiet) loading.value = true;
    try {
      const listed = await listEditPlans(target);
      const detailed = await Promise.all(listed.map(async plan => {
        if (plan.status !== "rendering") return plan;
        try { return await getEditPlan(target, plan.id); } catch { return plan; }
      }));
      if (disposed || token !== sequence || directory.value !== target) return;
      const wasRendering = needsRenderWatch(plans.value);
      plans.value = detailed;
      error.value = "";
      if (wasRendering && !needsRenderWatch(detailed)) {
        // 渲染刚结束：成片素材此时才写入工程，通知项目内容视图重新读取真实工程。
        window.dispatchEvent(new CustomEvent(projectContentUpdatedEvent, { detail: { directory: target } }));
      }
      schedule(detailed);
    } catch (cause) {
      if (disposed || token !== sequence || directory.value !== target) return;
      error.value = userFacingError(cause, translate("读取剪辑计划状态失败，请稍后重试。"));
      stopTimer();
    } finally {
      if (token === sequence) loading.value = false;
    }
  }

  function refresh() {
    void run(true);
  }

  watch([directory, active], ([target, isActive]) => {
    stopTimer();
    sequence += 1;
    if (!target) { plans.value = []; error.value = ""; return; }
    if (!isActive) return;
    started = true;
    void run(false);
  }, { immediate: true });

  onScopeDispose(() => {
    disposed = true;
    stopTimer();
  });

  return { plans, loading, error, refresh, hasStarted: () => started };
}
