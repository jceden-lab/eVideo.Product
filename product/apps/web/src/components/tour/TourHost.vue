<template>
  <div v-if="active" ref="host" class="tourHost" data-tour-host tabindex="-1" @keydown="onHostKeydown">
    <div class="tourMask" :class="{ dim: !spotlight }" aria-hidden="true" />
    <div v-if="spotlight" class="tourSpotlight" :style="spotlightStyle" aria-hidden="true" />
    <section
      v-if="step"
      ref="bubble"
      class="tourBubble"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tourStepTitle"
      aria-describedby="tourStepBody"
      :style="bubbleStyle"
      tabindex="-1">
      <header class="tourHead">
        <span class="tourCampaign">{{ campaignTitle }}</span>
        <span class="tourProgress">{{ stepIndex + 1 }} / {{ stepCount }}</span>
      </header>
      <h2 id="tourStepTitle">{{ stepTitle }}</h2>
      <p id="tourStepBody" class="tourBody">{{ stepBody }}</p>
      <p v-if="notice" class="tourNotice" role="status">{{ notice }}</p>
      <footer class="tourActions">
        <el-button text size="small" :disabled="busy" @click="skip">{{ translate("跳过本次导览") }}</el-button>
        <span class="tourSpacer" />
        <el-button size="small" :disabled="busy || isFirst" @click="previous">{{ translate("上一步") }}</el-button>
        <el-button type="primary" size="small" :loading="busy" @click="next">{{ isLast ? translate("完成") : translate("下一步") }}</el-button>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { translate } from "@toonflow/i18n/vue";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { TourController } from "@/lib/tour/controller";
import { allTourCampaigns, findTourCampaign } from "@/lib/tour/campaigns";
import { createTourLock, trapTabInside, type TourLock } from "@/lib/tour/lock";
import { decideAutoStart } from "@/lib/tour/resume";
import {
  loadTourState, saveTourState, recordAutoShown, recordCompleted, recordManualReplay, recordProgress, recordSkipped,
} from "@/lib/tour/state";
import { registerTourStarter, tourActive, tourAnchorEvent, tourPrepareEvent } from "@/lib/tour";
import type { TourCampaign, TourEndReason, TourStep, TourStepAvailability } from "@/lib/tour/types";
import { useWorkspaceStore } from "@/stores/workspace";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D4 / WP5）：交互式新手导览宿主。
 *
 * - 挂在 App 根级，跨路由保持存活；只有真正展示时才渲染遮罩、气泡与交互锁。
 * - 步骤目标用 data-tour 属性定位；导航、面板展开、滚动定位与窗口缩放都在这里处理。
 * - 目标缺失或不可见时由控制器安全跳到下一步；都不行就结束并清除全部拦截。
 * - 引导期间业务界面被遮罩 + inert + focus trap + capture guard 锁住，高亮区域只展示不透传点击。
 * - D3 恢复语义：自动导览每进入一步就记下未完成进度（手动重播不记）；异常中断后下次满足
 *   路由 / 目标可见条件时从这一步恢复，原步骤无法恢复则安全回退到起始步骤，条件不满足就暂缓。
 *   完成与主动跳过会清掉进度并记为已处理，不再自动播放。
 */

const host = ref<HTMLElement>();
const bubble = ref<HTMLElement>();
const router = useRouter();
const workspaceStore = useWorkspaceStore();
const version = ref(0);
const notice = ref("");
const busy = ref(false);
const viewport = ref({ width: 0, height: 0 });
const bubbleSize = ref({ width: 0, height: 0 });
const spotlight = ref<{ left: number; top: number; width: number; height: number } | null>(null);
let lock: TourLock | null = null;
let resizeObserver: ResizeObserver | null = null;
let positionFrame = 0;
let autoTimer = 0;
let disposed = false;
/** 本会话内因异常结束（目标丢失、取消等）而暂停自动恢复的 campaign，避免反复弹出或循环。 */
const sessionStopped = new Set<string>();

const controller = new TourController({
  environment: {
    prepare: step => prepareStep(step),
    locate: step => locateStep(step),
    changed: () => { version.value += 1; },
  },
  onEnd: (campaign, reason) => { recordEnd(campaign, reason); },
});

const active = computed(() => { void version.value; return controller.isActive; });
const step = computed<TourStep | null>(() => { void version.value; return controller.currentStep; });
const stepIndex = computed(() => { void version.value; return controller.stepIndex; });
const stepCount = computed(() => { void version.value; return controller.stepCount; });
const isFirst = computed(() => { void version.value; return controller.isFirst; });
const isLast = computed(() => { void version.value; return controller.isLast; });
const campaignTitle = computed(() => {
  void version.value;
  const campaign = controller.currentCampaign;
  return campaign ? translate(campaign.title) : "";
});
const stepTitle = computed(() => (step.value ? translate(step.value.title) : ""));
const stepBody = computed(() => (step.value ? translate(step.value.body) : ""));
const placement = computed(() => step.value?.placement ?? "center");

const spotlightStyle = computed(() => spotlight.value
  ? { left: `${spotlight.value.left}px`, top: `${spotlight.value.top}px`, width: `${spotlight.value.width}px`, height: `${spotlight.value.height}px` }
  : {});
const bubbleStyle = computed(() => {
  const gap = 12;
  const margin = 12;
  const width = viewport.value.width || 1280;
  const height = viewport.value.height || 800;
  const box = bubbleSize.value;
  const clamp = (value: number, max: number) => Math.min(Math.max(value, margin), Math.max(margin, max));
  const target = spotlight.value;
  if (!target || placement.value === "center") {
    return { left: `${clamp((width - box.width) / 2, width - box.width - margin)}px`, top: `${clamp((height - box.height) / 2, height - box.height - margin)}px` };
  }
  let left = target.left + target.width / 2 - box.width / 2;
  let top = target.top + target.height + gap;
  if (placement.value === "top") top = target.top - box.height - gap;
  if (placement.value === "left") { left = target.left - box.width - gap; top = target.top + target.height / 2 - box.height / 2; }
  if (placement.value === "right") { left = target.left + target.width + gap; top = target.top + target.height / 2 - box.height / 2; }
  return { left: `${clamp(left, width - box.width - margin)}px`, top: `${clamp(top, height - box.height - margin)}px` };
});

function visible(element: Element) {
  const box = element.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

function resolveTarget(stepValue: TourStep): HTMLElement | null {
  for (const selector of stepValue.anchors) {
    const element = document.querySelector<HTMLElement>(selector);
    if (element && visible(element)) return element;
  }
  return null;
}

function locateStep(stepValue: TourStep): TourStepAvailability {
  if (resolveTarget(stepValue)) return "ready";
  return stepValue.anchors.some(selector => document.querySelector(selector)) ? "hidden" : "missing";
}

function waitFor(check: () => boolean, timeout: number) {
  return new Promise<void>(resolve => {
    const started = Date.now();
    const tick = () => {
      if (disposed || check() || Date.now() - started >= timeout) { resolve(); return; }
      window.setTimeout(tick, 60);
    };
    tick();
  });
}

async function prepareStep(stepValue: TourStep) {
  if (stepValue.route && router.currentRoute.value.path !== stepValue.route) {
    await router.push(stepValue.route).catch(() => undefined);
    await waitFor(() => router.currentRoute.value.path === stepValue.route, 2500);
  }
  if (stepValue.panel) {
    window.dispatchEvent(new CustomEvent(tourPrepareEvent, { detail: { panel: stepValue.panel } }));
    await waitFor(() => locateStep(stepValue) === "ready", 2500);
  }
  await nextTick();
}

function measure() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
  const stepValue = controller.currentStep;
  if (!stepValue) { spotlight.value = null; return; }
  const target = resolveTarget(stepValue);
  if (!target) { spotlight.value = null; void controller.targetLost(); return; }
  const pad = 6;
  const box = target.getBoundingClientRect();
  spotlight.value = { left: Math.round(box.left - pad), top: Math.round(box.top - pad), width: Math.round(box.width + pad * 2), height: Math.round(box.height + pad * 2) };
  if (bubble.value) bubbleSize.value = { width: bubble.value.offsetWidth, height: bubble.value.offsetHeight };
}

function scheduleMeasure() {
  if (positionFrame) return;
  positionFrame = window.requestAnimationFrame(() => {
    positionFrame = 0;
    if (!disposed && controller.isActive) measure();
  });
}

async function enterStep() {
  notice.value = "";
  await nextTick();
  const stepValue = controller.currentStep;
  if (!stepValue) return;
  const target = resolveTarget(stepValue);
  if (target) {
    const box = target.getBoundingClientRect();
    if (box.top < 8 || box.bottom > window.innerHeight - 8 || box.left < 8 || box.right > window.innerWidth - 8) {
      target.scrollIntoView({ block: "center", inline: "nearest" });
      await nextTick();
    }
    resizeObserver?.disconnect();
    resizeObserver = new ResizeObserver(() => scheduleMeasure());
    resizeObserver.observe(target);
  }
  measure();
  bubble.value?.focus({ preventScroll: true });
}

function onHostKeydown(event: KeyboardEvent) {
  if (event.key !== "Tab" || !host.value) return;
  trapTabInside(host.value, event, () => lock?.focusables() ?? []);
}

async function next() {
  if (busy.value) return;
  busy.value = true;
  try { await controller.next(); } finally { busy.value = false; }
}

async function previous() {
  if (busy.value) return;
  busy.value = true;
  try { await controller.previous(); } finally { busy.value = false; }
}

function skip() {
  controller.skip();
}

function recordEnd(campaign: TourCampaign, reason: TourEndReason) {
  let state = loadTourState();
  if (reason === "completed") state = recordCompleted(state, campaign);
  else if (reason === "skipped") state = recordSkipped(state, campaign);
  // 其它原因（目标丢失、错误、销毁）都是异常结束：不记为完成或跳过，保留未完成进度，本会话不再自动恢复。
  else sessionStopped.add(campaign.id);
  saveTourState(state);
}

/** 自动导览每进入一步就记录进度；手动重播不写进度，因此不改变自动播放状态。 */
function saveProgress() {
  const campaign = controller.currentCampaign;
  const stepValue = controller.currentStep;
  if (!campaign || !stepValue || controller.isManual) return;
  saveTourState(recordProgress(loadTourState(), campaign, { stepId: stepValue.id, stepIndex: controller.stepIndex }));
}

async function startCampaign(campaignId: string, options: { manual?: boolean } = {}) {
  const campaign = findTourCampaign(campaignId);
  if (!campaign) return false;
  if (controller.isActive) return false;
  if (options.manual) saveTourState(recordManualReplay(loadTourState(), campaign));
  const started = await controller.start(campaign, { manual: options.manual });
  if (!started) {
    notice.value = "";
    ElMessage.info(translate("当前界面暂时无法显示这段导览，请回到对应页面后再试。"));
  }
  return started;
}

/** 自动开始 / 恢复的判定上下文：路由、是否已打开项目、目标此刻是否可见。 */
function autoStartContext(campaign: TourCampaign) {
  const pending = workspaceStore.pendingAgentMessage;
  return {
    routePath: router.currentRoute.value.path,
    projectOpen: !!workspaceStore.project,
    // M5 D-07：首页提交的需求正在送进工作区会话时不抢界面，等它送达（或失败）后再判定。
    pendingDelivery: !!pending && pending.directory === workspaceStore.project?.directory
      && (pending.state === "queued" || pending.state === "submitting"),
    visible: (stepValue: TourStep) => !!resolveTarget(stepValue),
    primaryVisible: (candidate: TourCampaign) => {
      const primary = candidate.steps[0]?.anchors[0];
      const element = primary ? document.querySelector(primary) : null;
      return !!element && visible(element);
    },
    blocked: sessionStopped.has(campaign.id),
  };
}

async function maybeAutoStart(): Promise<boolean> {
  if (!windowsInternalAlpha || disposed || controller.isActive) return false;
  let state = loadTourState();
  for (const campaign of allTourCampaigns()) {
    const decision = decideAutoStart(state, campaign, autoStartContext(campaign));
    if (decision.action !== "start") continue;
    const started = await controller.start(campaign, { manual: false, resume: decision.resume });
    if (started) {
      state = recordAutoShown(state, campaign);
      saveTourState(state);
      return true;
    }
  }
  return false;
}

/** 路由变化、项目打开、锚点挂载之后重试若干次，给异步渲染留出时间；条件不满足就自然放弃。 */
function scheduleAutoStart(attempts = 0) {
  if (disposed) return;
  if (autoTimer) { window.clearTimeout(autoTimer); autoTimer = 0; }
  autoTimer = window.setTimeout(async () => {
    autoTimer = 0;
    if (disposed) return;
    const started = await maybeAutoStart();
    if (!started && attempts > 0) scheduleAutoStart(attempts - 1);
  }, 300);
}

function onAnchorEvent() { void maybeAutoStart(); }
function onResize() { scheduleMeasure(); }
function onScroll() { if (controller.isActive) scheduleMeasure(); }

watch(active, async isActive => {
  if (isActive) {
    tourActive.value = true;
    await nextTick();
    if (!host.value || disposed) return;
    viewport.value = { width: window.innerWidth, height: window.innerHeight };
    lock?.release();
    lock = createTourLock(host.value, { onEscape: () => skip() });
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
  } else {
    tourActive.value = false;
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll, true);
    resizeObserver?.disconnect();
    resizeObserver = null;
    spotlight.value = null;
    notice.value = "";
    lock?.release();
    lock = null;
  }
});

watch(step, async value => {
  if (!value) return;
  saveProgress();
  await enterStep();
});

watch(() => router.currentRoute.value.path, () => { scheduleAutoStart(6); });
watch(() => workspaceStore.project?.directory ?? "", () => { scheduleAutoStart(6); });
watch(() => workspaceStore.pendingAgentMessage?.state ?? "", () => { scheduleAutoStart(6); });

onMounted(() => {
  if (!windowsInternalAlpha) return;
  registerTourStarter((campaignId, options) => startCampaign(campaignId, options));
  window.addEventListener(tourAnchorEvent, onAnchorEvent);
  void nextTick(() => { void maybeAutoStart(); });
  scheduleAutoStart(6);
});

onBeforeUnmount(() => {
  disposed = true;
  registerTourStarter(null);
  window.removeEventListener(tourAnchorEvent, onAnchorEvent);
  window.removeEventListener("resize", onResize);
  window.removeEventListener("scroll", onScroll, true);
  resizeObserver?.disconnect();
  if (positionFrame) window.cancelAnimationFrame(positionFrame);
  if (autoTimer) window.clearTimeout(autoTimer);
  autoTimer = 0;
  controller.dispose();
  lock?.release();
  lock = null;
  tourActive.value = false;
});
</script>

<style scoped lang="scss">
.tourHost {
  position: fixed;
  inset: 0;
  z-index: 5000;
  &:focus { outline: none; }
}

.tourMask {
  position: fixed;
  inset: 0;
  z-index: 0;
  background: transparent;
  pointer-events: auto;
  &.dim { background: rgba(15, 18, 24, 0.55); }
}

.tourSpotlight {
  position: fixed;
  z-index: 1;
  border-radius: 10px;
  outline: 2px solid var(--el-color-primary);
  outline-offset: 1px;
  box-shadow: 0 0 0 100vmax rgba(15, 18, 24, 0.55);
  pointer-events: auto;
  background: transparent;
  transition: left .12s ease, top .12s ease, width .12s ease, height .12s ease;
}

.tourBubble {
  position: fixed;
  z-index: 2;
  width: min(360px, calc(100vw - 24px));
  padding: 14px 16px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--ui-radius-large, 12px);
  background: var(--el-bg-color-overlay, var(--el-bg-color));
  color: var(--el-text-color-primary);
  box-shadow: var(--el-box-shadow-light);
  font-size: 13px;
  line-height: 1.7;
  &:focus { outline: none; }
  &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
  h2 { margin: 6px 0 4px; font-size: 15px; line-height: 1.4; }
  .tourBody { margin: 0; color: var(--el-text-color-regular); overflow-wrap: anywhere; }
  .tourHead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .tourCampaign { color: var(--el-text-color-secondary); font-size: 12px; font-weight: 600; letter-spacing: .04em; }
  .tourProgress { color: var(--el-text-color-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
  .tourNotice { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 12px; }
  .tourActions { display: flex; align-items: center; gap: 6px; margin-top: 12px; }
  .tourSpacer { flex: 1; }
}
</style>
