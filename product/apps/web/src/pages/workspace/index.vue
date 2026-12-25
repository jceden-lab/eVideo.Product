<template>
  <component :is="embedded ? 'div' : studioShell" v-bind="shellProps" :class="{ workspaceFrame: embedded }">
  <main ref="workspaceElement" class="workspacePage" :class="{ workbench: windowsInternalAlpha, embedded }" :inert="workspaceStore.projectLoadingVisible"
    :style="{ '--agentWidth': `${occupiedWidth}px`, '--projectDrawerWidth': `${drawerWidth}px` }">
    <header v-if="embedded" class="projectHeader">
      <button type="button" class="returnButton" data-tour="workspace-return" :disabled="drawerChanging || leaving" @click="emit('back')"><icon-arrow-left :size="17" />{{ entryOrigin === 'homeComposer' ? '返回首页' : '返回项目列表' }}</button>
      <span class="projectName" :title="workspaceStore.project?.name">{{ workspaceStore.project?.name }}</span>
      <button ref="drawerButton" type="button" class="drawerButton" :disabled="drawerChanging || leaving" :aria-expanded="!!drawerPage" :aria-controls="projectDrawerId"
        :aria-label="drawerPage ? '收起右侧面板' : '展开右侧面板'" :title="drawerPage ? '收起右侧面板' : '展开右侧面板'" @click="toggleDrawer"><icon-layout-sidebar-right :size="19" /></button>
    </header>
    <canvasPanel
      :key="workspaceStore.project?.directory"
      v-model:selectedTool="selectedTool"
      ref="canvasPanelRef"
      class="canvasPanel"
      :class="{ backgroundPanel: canvasHidden }"
      :inert="canvasHidden || drawerCoversCanvas"
      :aria-hidden="canvasHidden || drawerCoversCanvas"
      :active="!canvasHidden && !drawerCoversCanvas"
      :settingsVisible="settingsOpen" />
    <projectContentWorkspace
      v-if="contentViewEnabled && workspaceStore.project"
      v-show="mainView === 'content'"
      class="contentWorkspace"
      :directory="workspaceStore.project.directory"
      :projectName="workspaceStore.project.name"
      :inert="drawerCoversCanvas"
      @guide="guideCreation" />
    <button v-if="drawerCoversCanvas" class="projectDrawerBackdrop" type="button" tabindex="-1" aria-label="收起右侧面板" @click="closeDrawer(true)" />
    <component :is="embedded ? 'aside' : 'div'" v-show="embedded ? !!drawerPage && !deskVisible : activePanel === 'document' && !deskVisible"
      :id="embedded ? projectDrawerId : undefined" class="workspaceSide" :class="{ overlayDrawer: drawerOverlay }" :aria-label="embedded ? '项目右侧面板' : undefined"
      @keydown.esc="onDrawerEscape">
      <template v-if="embedded">
        <div v-if="!drawerOverlay" ref="resizeHandle" class="drawerResize" role="separator" tabindex="0" aria-label="调整右侧面板宽度" aria-orientation="vertical"
          :aria-valuemin="drawerMinWidth" :aria-valuemax="drawerMaxWidth" :aria-valuenow="drawerWidth" @pointerdown="startDrawerResize" @pointermove="moveDrawerResize"
          @pointerup="stopDrawerResize" @pointercancel="stopDrawerResize" @lostpointercapture="stopDrawerResize" @keydown="onDrawerResizeKeydown" />
        <nav class="drawerTabs" data-tour="drawer-tabs" aria-label="右侧面板视图">
          <button ref="documentTab" type="button" :disabled="drawerChanging || leaving" :aria-pressed="drawerPage === 'document'" @click="switchPanel('document')"><icon-file-text :size="15" />文档</button>
          <button type="button" :disabled="drawerChanging || leaving" :aria-pressed="drawerPage === 'chat'" @click="switchPanel('canvas', 'chat')"><icon-message-circle :size="15" />AI 创作</button>
        </nav>
      </template>
      <div class="drawerContent">
    <keep-alive :key="workspaceStore.project?.directory" :max="1">
      <documentPanel
        v-if="activePanel === 'document' && !deskVisible"
        :key="workspaceStore.project?.directory"
        :ref="setDocumentPanel"
        :drawerLayout="embedded"
        :readNode="readDocumentNode"
        :readNodes="readDocumentNodes"
        :focusNode="focusDocumentNode"
        :mountNode="mountDocumentNode"
        :resolveNodeFile="resolveDocumentNodeFile"
        :observeNode="observeDocumentNode"
        :flushNodes="flushDocumentNodes"
        :fileAction="performFileAction"
        :saveNode="saveDocumentNode" />
    </keep-alive>
      <projectChat ref="projectChatRef" v-if="embedded && workspaceStore.project" v-show="drawerPage === 'chat'" :key="workspaceStore.project.directory"
        :project="workspaceStore.project" :visible="drawerPage === 'chat' && !deskVisible" @close="closeDrawer(true)" />
      </div>
    </component>
    <workspaceMenu v-if="!windowsInternalAlpha" v-show="!deskVisible" class="workspaceMenu" @openSettings="settingsVisible = true" />
    <el-button v-if="windowsInternalAlpha && studioExtrasEnabled && !deskVisible" ref="shotsEntry" class="shotsEntry" :disabled="!canvasPanelRef?.canvasListReady" @click="showShots">故事板 · 分镜索引</el-button>
    <div v-show="!deskVisible" class="workspaceTools" :inert="drawerCoversCanvas">
      <el-segmented v-if="!windowsInternalAlpha" :modelValue="activePanel" class="panelSwitcher" :options="panelOptions" size="small" aria-label="切换面板" @change="switchPanel">
        <template #default="{ item }">
          <span class="panelOption">
            <component :is="item.icon" :size="15" aria-hidden="true" />
            {{ item.label }}
          </span>
        </template>
      </el-segmented>
      <el-segmented v-if="contentViewEnabled" data-tour="main-view-switch" :modelValue="mainView" class="panelSwitcher" :options="mainViewOptions" size="small" aria-label="切换工作台视图" @change="switchMainView" />
      <div class="bottomTools">
        <el-card v-if="!canvasHidden" class="toolMenu" shadow="never" :bodyStyle="{ padding: '2px 4px' }">
          <div class="toolMenuContent" role="toolbar" aria-label="画布工具">
            <el-tooltip content="添加节点" placement="top" :showArrow="false" :hideAfter="0" :enterable="false" :triggerKeys="[]">
              <el-button class="toolButton addNodeButton" :disabled="!canvasPanelRef?.canvasReady || settingsOpen" aria-label="添加节点" aria-haspopup="menu" @click="canvasPanelRef?.addNodeAtPointer()">
                <icon-plus :size="18" aria-hidden="true" />
              </el-button>
            </el-tooltip>
            <el-tooltip :content="selectedTool === 'move' ? '移动工具，点击切换为抓手' : '抓手工具，点击切换为移动'" placement="top" :showArrow="false" :hideAfter="0" :enterable="false" :triggerKeys="[]">
              <el-button
                class="toolButton"
                text
                :type="selectedTool === 'hand' ? 'primary' : 'default'"
                :aria-pressed="selectedTool === 'hand'"
                aria-label="切换抓手/移动工具"
                @click="selectedTool = selectedTool === 'move' ? 'hand' : 'move'">
                <component :is="selectedTool === 'move' ? IconPointer : IconHandStop" :size="18" aria-hidden="true" />
              </el-button>
            </el-tooltip>
            <el-tooltip content="搜索节点" placement="top" :showArrow="false" :hideAfter="0" :enterable="false" :triggerKeys="[]">
              <el-button class="toolButton" text :disabled="!canvasPanelRef?.canvasReady || settingsOpen" aria-label="搜索节点" @click="canvasPanelRef?.openNodeSearch()">
                <icon-search :size="18" aria-hidden="true" />
              </el-button>
            </el-tooltip>
            <guideBook v-if="windowsInternalAlpha" simple /><el-tooltip v-else :showArrow="false" content="帮助" placement="top" :hideAfter="0" :enterable="false" :triggerKeys="[]" :disabled="helpVisible">
              <span class="toolTrigger">
                <el-popover v-model:visible="helpVisible" trigger="click" placement="top-end" :width="196">
                  <template #reference>
                    <el-button class="toolButton" text aria-label="帮助">
                      <icon-help :size="18" />
                    </el-button>
                  </template>
                  <div class="helpMenu">
                    <el-button
                      class="helpAction"
                      tag="a"
                      text
                      :icon="IconBook"
                      href="https://qcn7xdsqgc4z.feishu.cn/docx/RXFqdgR2Xo0dXZxGfd0cZCGgnwf"
                      target="_blank"
                      rel="noopener noreferrer"
                      @click="helpVisible = false">
                      使用教程
                    </el-button>
                    <el-button
                      class="helpAction"
                      tag="a"
                      text
                      :icon="IconBug"
                      href="https://docs.qq.com/smartsheet/form/EmvmQBrmlPmr%2Fss_vsqk2v%2FvhiGzE?tab=ss_vsqk2v"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Toonflow 需求/BUG反馈表"
                      @click="helpVisible = false">
                      汇报 BUG
                    </el-button>
                    <el-button class="helpAction" text :icon="IconBrandWechat" @click="showContact('community')">加入交流群</el-button>
                    <el-button class="helpAction" text :icon="IconBriefcase" @click="showContact('business')">商务合作</el-button>
                  </div>
                </el-popover>
              </span>
            </el-tooltip>
          </div>
        </el-card>
        <el-tooltip v-if="windowsInternalAlpha || !agentVisible" :content="chatOpen ? '收起 AI 创作' : '打开 AI 创作'" placement="top" :showArrow="false" :hideAfter="0">
          <el-button
            class="agentButton"
            ref="agentTrigger"
            :class="{ standalone: canvasHidden }"
            :aria-expanded="chatOpen"
            :aria-label="chatOpen ? '收起 AI 创作' : '打开 AI 创作'"
            :aria-controls="embedded ? projectDrawerId : 'agentPanel'"
            @click="toggleChat"><cloudMotion :mascot="windowsInternalAlpha" label="" /></el-button>
        </el-tooltip>
      </div>
    </div>
    <floatingAgent v-if="!embedded" v-model="agentVisible" :inert="workspaceStore.projectLoadingVisible || settingsVisible" @resize="agentWidth = $event" />
    <projectShots v-if="windowsInternalAlpha && studioExtrasEnabled && workspaceStore.project" :key="workspaceStore.project.directory" ref="shotsPanel" :projectName="workspaceStore.project.name" :directory="workspaceStore.project.directory" @canvas="switchPanel('canvas')" :list="readDocumentNodes" :read="readDocumentNode" :write="saveDocumentNode" :focusNode="focusDocumentNode" :flushNodes="flushDocumentNodes" />
    <settings v-if="!embedded" ref="settingsDialog" v-model="settingsVisible" @review="enterReview" />
    <el-dialog v-model="contactVisible" :title="contactInfo.title" width="min(360px, calc(100vw - 32px))" alignCenter appendToBody>
      <div class="contactContent">
        <q-r-code
          :value="contactInfo.url"
          :size="192"
          type="svg"
          color="#000000"
          bgColor="#ffffff"
          borderless
          role="img"
          :aria-label="`${contactInfo.title}二维码`" />
        <p class="contactTip">{{ contactInfo.tip }}</p>
      </div>
    </el-dialog>
    <el-dialog v-model="previewVisible" title="案例拆解 · 案例演示" width="min(900px,94vw)" appendToBody destroyOnClose><storyPreview /></el-dialog>
  </main>
  </component>
</template>

<script lang="ts">
type DrawerPage = 'document' | 'chat';
const lastDrawerPageByDirectory = new Map<string, DrawerPage>();
</script>

<script setup lang="ts">
import {isShotDeskPage,type ShotDeskPage} from '@/components/studio/shotDeskPages';
import projectShots from '@/components/studio/projectShots.vue';
import {reviewAccess} from '@/components/studio/reviewAccess';
import {windowsInternalAlpha} from '@toonflow/assets/productBrand';
import { studioExtrasEnabled } from '@/components/studio/studioFeatures';
import { translate } from "@toonflow/i18n/vue";
import { computed, defineAsyncComponent, nextTick, onMounted, onScopeDispose, provide, ref, shallowRef, useId, watch, type ComponentPublicInstance } from "vue";
import projectChat from '@/components/studio/projectChat.vue';
import { shouldOpenProjectChat } from '@/components/studio/projectChatEntry';
import guideBook from "@/components/studio/guideBook.vue";
import cloudMotion from "@/components/studio/cloudMotion.vue";
import studioShell from "@/components/studio/studioShell.vue";
import storyPreview from "@/components/studio/storyPreview.vue";
import { useRouter, onBeforeRouteLeave } from "vue-router";
import axios from "axios";
import { IconArrowLeft, IconLayoutSidebarRight, IconMessageCircle, IconVector, IconFileText, IconPointer, IconHandStop, IconPlus, IconSearch, IconHelp, IconBook, IconBug, IconBrandWechat, IconBriefcase } from "@tabler/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { QRCode } from "tdesign-vue-next";
import settings from "@/components/settings/index.vue";
import modelLoginGuide from "@/components/modelLoginGuide.vue";
import { multiTenantEnabled, toonflowAccountToken } from "@/stores/settings";
import { useWorkspaceStore } from "@/stores/workspace";
import { registerWorkspaceControl, waitForControlValue } from "@/lib/mcpControl";
import { tourPrepareEvent } from "@/lib/tour";
import anonymousData from "@/lib/anonymousData";
import { useProviderBalances } from "@/lib/providerBilling";
import canvasPanel from "./panels/canvas/canvasHost.vue";
import type { DocumentNodeOptions } from "./panels/canvas/canvasFiles";
import projectContentWorkspace from "./panels/content/projectContentWorkspace.vue";
import workspaceMenu from "./components/workspaceMenu.vue";
import floatingAgent from "./components/floatingAgent.vue";

const props = defineProps<{ embedded?: boolean; entryOrigin?: 'projects' | 'homeComposer'; sharedSettingsVisible?: boolean }>();
const emit = defineEmits<{ back: [] }>();
const documentPanel = defineAsyncComponent(() => import("./panels/document/index.vue"));

const activePanel = ref<"canvas" | "document">("canvas");
const selectedTool = ref<"move" | "hand">("move");
// 内测工作台：主区域默认显示项目内容视图（故事/角色/场景/镜头/素材），画布仍可通过顶部切换查看。
const mainView = ref<"content" | "canvas">("content");
const mainViewOptions = computed(() => [
  { label: translate("项目内容"), value: "content" },
  { label: translate("画布"), value: "canvas" },
]);
const contentViewEnabled = computed(() => windowsInternalAlpha && !!props.embedded);
function switchMainView(value: string | number | boolean) {
  if (value === "content" || value === "canvas") mainView.value = value;
}
const sideButtonEvents = ["mousedown", "mouseup", "auxclick"] as const;
// 鼠标侧键会直接触发原生历史导航，需在 DOM 事件阶段拦截，避免生成中的工作区被误关闭。
function preventSideButtonNavigation(event: MouseEvent) {
  if (event.button === 3 || event.button === 4) event.preventDefault();
}
onMounted(() => {
  anonymousData.track("workspace.canvas");
  for (const eventName of sideButtonEvents) window.addEventListener(eventName, preventSideButtonNavigation, true);
  window.addEventListener(tourPrepareEvent, onTourPrepare);
});
onScopeDispose(() => {
  for (const eventName of sideButtonEvents) window.removeEventListener(eventName, preventSideButtonNavigation, true);
  window.removeEventListener(tourPrepareEvent, onTourPrepare);
});
const workspaceStore = useWorkspaceStore();
if(!windowsInternalAlpha) useProviderBalances();
const panelOptions = computed(() => [
  { label: translate("画布"), value: "canvas", icon: IconVector },
  { label: translate("文档"), value: "document", icon: IconFileText },
]);
const agentVisible = ref(!windowsInternalAlpha);
const agentTrigger = ref<{ $el: HTMLButtonElement }>();
watch(agentVisible, visible => { if (windowsInternalAlpha && !visible) agentTrigger.value?.$el.focus({ preventScroll: true }); }, { flush: 'post' });
const agentWidth = ref(0);
const settingsVisible = ref(false);
const settingsOpen = computed(() => settingsVisible.value || props.sharedSettingsVisible === true);
const router = useRouter();
const previewVisible = ref(false);
function selectStudioSection(section:string){
  if(windowsInternalAlpha && studioExtrasEnabled && isShotDeskPage(section)){void showDesk(section);return;}
  if(section === 'canvas' || section === 'document'){void switchPanel(section);return;}
  if(section === "about") settingsDialog.value?.openPanel("about");
  else if(section === "settings") settingsVisible.value=true;
  else if(section === "preview" && (!windowsInternalAlpha || studioExtrasEnabled)) previewVisible.value=true;
  else void router.push({path:"/home",query:{section}});
}
const settingsDialog = ref<InstanceType<typeof settings>>();
if (!props.embedded) provide("openSettingsPanel", (id: string) => settingsDialog.value?.openPanel(id));
provide("modelLoginGuide", computed(() => windowsInternalAlpha || (!multiTenantEnabled.value && !toonflowAccountToken.value) ? modelLoginGuide : undefined));
const workspaceElement = ref<HTMLElement>();
const workspaceWidth = ref(0);
const resizeHandle = ref<HTMLElement>();
const drawerButton = ref<HTMLButtonElement>();
const documentTab = ref<HTMLButtonElement>();
const projectChatRef = ref<InstanceType<typeof projectChat>>();
const projectDrawerId = useId();
const drawerPage = ref<DrawerPage>();
const projectDirectory = computed(() => workspaceStore.project?.directory ?? '');
const drawerChanging = ref(false);
const leaving = ref(false);
const drawerOverlay = computed(() => !!props.embedded && workspaceWidth.value < 760);
const drawerMinWidth = 300;
const drawerMaxWidth = computed(() => Math.max(drawerMinWidth, Math.min(620, workspaceWidth.value - 420)));
const preferredDrawerWidth = ref(380);
const clampDrawer = (width: number) => Math.min(drawerMaxWidth.value, Math.max(drawerMinWidth, width));
const drawerWidth = computed(() => drawerOverlay.value ? Math.min(workspaceWidth.value, 440) : clampDrawer(preferredDrawerWidth.value));
const drawerCoversCanvas = computed(() => drawerOverlay.value && !!drawerPage.value && !deskVisible.value);
const occupiedWidth = computed(() => props.embedded ? (drawerPage.value && !drawerOverlay.value && !deskVisible.value ? drawerWidth.value : 0) : (agentVisible.value ? agentWidth.value : 0));
const chatOpen = computed(() => props.embedded ? drawerPage.value === 'chat' : agentVisible.value);
const canvasHidden = computed(() => deskVisible.value || (!props.embedded && activePanel.value !== 'canvas')
  || (contentViewEnabled.value && mainView.value === 'content'));
// 引导只把建议写入 AI 创作输入框，不自动发送、不自动确认任何计划。
async function guideCreation(prompt: string) {
  if (!prompt || !props.embedded) return;
  if (!(await switchPanel('canvas', 'chat'))) return;
  await nextTick();
  const filled = await projectChatRef.value?.fillPrompt(prompt);
  if (!filled) ElMessage.warning("已打开 AI 创作，但输入框暂时不可用，请直接在对话里输入你的要求。");
}
// 新手导览（M5-WP5）：宿主需要展示工作区里的某个步骤时，先把对应面板与视图切到可见状态。
function onTourPrepare(event: Event) {
  const panel = (event as CustomEvent<{ panel?: unknown } | undefined>).detail?.panel;
  if (panel === "chat") { void switchPanel("canvas", "chat"); return; }
  if (panel === "content") {
    if (contentViewEnabled.value) mainView.value = "content";
    if (drawerPage.value) void closeDrawer(false);
  }
}
const shellProps = computed(() => props.embedded ? {} : {
  active: deskVisible.value ? shotsPanel.value!.page : activePanel.value,
  workspaceNav: windowsInternalAlpha,
  project: workspaceStore.project ?? undefined,
  inert: workspaceStore.projectLoadingVisible,
  onSelect: selectStudioSection,
  onRecent: () => switchPanel('canvas'),
});
let workspaceResize: ResizeObserver | undefined;
let drawerDrag: { pointerId: number; x: number; width: number } | undefined;
onMounted(() => {
  const element = workspaceElement.value;
  if (!props.embedded || !element) return;
  workspaceWidth.value = element.clientWidth;
  workspaceResize = new ResizeObserver(() => { workspaceWidth.value = element.clientWidth; });
  workspaceResize.observe(element);
});
onScopeDispose(() => workspaceResize?.disconnect());

async function closeDrawer(restoreFocus = false) {
  if (!drawerPage.value) return true;
  const closed = await switchPanel('canvas');
  if (closed && restoreFocus) await nextTick(() => drawerButton.value?.focus({ preventScroll: true }));
  return closed;
}
async function toggleDrawer() {
  if (drawerPage.value) { await closeDrawer(true); return; }
  const page = lastDrawerPageByDirectory.get(projectDirectory.value) ?? 'document';
  if (await switchPanel(page === 'document' ? 'document' : 'canvas', page) && page === 'document') await nextTick(() => documentTab.value?.focus({ preventScroll: true }));
}
async function toggleChat() {
  if (!props.embedded) { agentVisible.value = !agentVisible.value; return; }
  if (chatOpen.value) {
    if (await closeDrawer()) await nextTick(() => agentTrigger.value?.$el.focus({ preventScroll: true }));
  } else {
    await switchPanel('canvas', 'chat');
  }
}
function onDrawerEscape(event: KeyboardEvent) {
  if (!props.embedded || !drawerPage.value || event.defaultPrevented) return;
  event.stopPropagation();
  void closeDrawer(true);
}
function startDrawerResize(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return;
  drawerDrag = { pointerId: event.pointerId, x: event.clientX, width: drawerWidth.value };
  resizeHandle.value?.setPointerCapture(event.pointerId);
  event.preventDefault();
}
function moveDrawerResize(event: PointerEvent) {
  if (event.pointerId === drawerDrag?.pointerId) preferredDrawerWidth.value = clampDrawer(drawerDrag.width + drawerDrag.x - event.clientX);
}
function stopDrawerResize(event: PointerEvent) {
  if (event.pointerId === drawerDrag?.pointerId) drawerDrag = undefined;
}
function onDrawerResizeKeydown(event: KeyboardEvent) {
  const step = event.shiftKey ? 48 : 16;
  if (event.key === 'ArrowLeft') preferredDrawerWidth.value = clampDrawer(drawerWidth.value + step);
  else if (event.key === 'ArrowRight') preferredDrawerWidth.value = clampDrawer(drawerWidth.value - step);
  else if (event.key === 'Home') preferredDrawerWidth.value = drawerMinWidth;
  else if (event.key === 'End') preferredDrawerWidth.value = drawerMaxWidth.value;
  else return;
  event.preventDefault();
}
const helpVisible = ref(false);
const contactVisible = ref(false);
const contactType = ref<"community" | "business">("community");
const contacts = {
  community: {
    title: "加入交流群",
    url: "https://work.weixin.qq.com/u/vc66e4c7f8432af0d8?v=5.0.13.84802&bb=c03c3ad130",
    tip: "Toonflow 是为爱发电的开源项目。欢迎文明交流、友善反馈；回复可能需要一些时间，请避免责问或命令式沟通，感谢你的理解与尊重。",
  },
  business: {
    title: "商务合作",
    url: "https://work.weixin.qq.com/u/vc66e4c7f8432af0d8?v=5.0.13.84802&bb=c03c3ad130",
    tip: "此联系方式仅用于商务合作接洽，不提供问题答疑。使用问题欢迎在交流群交流，需求与 BUG 可通过反馈表提交。感谢理解。",
  },
};
const contactInfo = computed(() => contacts[contactType.value]);

function showContact(type: "community" | "business") {
  contactType.value = type;
  helpVisible.value = false;
  contactVisible.value = true;
}
const canvasPanelRef = ref<InstanceType<typeof canvasPanel>>();
watch(() => canvasPanelRef.value?.canvasListReady, ready => {
  workspaceStore.projectLoading = !ready;
}, { immediate: true });
onScopeDispose(() => { workspaceStore.projectLoading = false; });
const documentPanelCache = shallowRef<{ directory: string; instance: InstanceType<typeof documentPanel> }>();
const documentPanelRef = computed(() => documentPanelCache.value?.directory === workspaceStore.project?.directory ? documentPanelCache.value?.instance : undefined);
watch(() => workspaceStore.project?.directory, () => {
  activePanel.value = 'canvas';
  documentPanelCache.value?.instance.cancelSave();
  documentPanelCache.value = undefined;
}, { flush: "sync" });
function setDocumentPanel(value: Element | ComponentPublicInstance | null) {
  const directory = workspaceStore.project?.directory;
  // KeepAlive 失活会清空模板 ref，保留同一工作区实例以协调后台文档保存和文件操作。
  if (value && directory) documentPanelCache.value = { directory, instance: value as InstanceType<typeof documentPanel> };
}
provide("canvas", () => canvasPanelRef.value?.getCanvasContext());
provide("mentionCanvas", () => canvasPanelRef.value?.mentionSource);
provide("activateCanvasPanel", () => switchPanel("canvas"));
provide("performWorkspaceFileAction", (directory: string, action: "copy" | "rename" | "move" | "delete", path: string, target?: string, entryType: "canvas" | "directory" = "canvas") =>
  documentPanelRef.value ? documentPanelRef.value.performFileAction(directory, action, path, target, entryType) : performFileAction(directory, action, path, target));

const controlLifetime = new AbortController();
onScopeDispose(() => {
  controlLifetime.abort(new Error("工作区已关闭"));
  // 离开守卫已完成保存，先释放文档观察者，避免画布卸载被当成节点删除。
  documentPanelRef.value?.cancelSave();
});
registerWorkspaceControl({
  getState: () => ({
    directory: workspaceStore.project?.directory ?? null,
    canvasId: canvasPanelRef.value?.canvasId || null,
    panel: activePanel.value,
    tools: canvasPanelRef.value?.canvasReady ? canvasPanelRef.value.getCanvasContext()?.tools ?? [] : [],
    document: documentPanelRef.value?.getDocument(false),
  }),
  flushSave,
  async call(request, signal) {
    const directory = workspaceStore.project?.directory;
    if (!directory) throw new Error("请先打开工作区");
    const callSignal = AbortSignal.any([signal, controlLifetime.signal]);
    const checkDirectory = () => {
      callSignal.throwIfAborted();
      if (directory !== workspaceStore.project?.directory) throw new Error("工作区已切换，本次调用已停止");
    };
    checkDirectory();
    if (request.name === "switchPanel") {
      if (request.args.panel !== "canvas" && request.args.panel !== "document") throw new Error("未知面板");
      if (!(await switchPanel(request.args.panel))) throw new Error("面板切换失败，请检查文档是否保存成功");
      if (request.args.panel === "document") await waitForControlValue(() => documentPanelRef.value?.ready ? documentPanelRef.value : undefined, callSignal);
      checkDirectory();
      return { panel: activePanel.value };
    }
    if (["getDocument", "openDocument", "writeDocument"].includes(request.name)) {
      if (!(await switchPanel("document"))) throw new Error("文档面板无法打开");
      const panel = await waitForControlValue(() => documentPanelRef.value?.ready ? documentPanelRef.value : undefined, callSignal);
      checkDirectory();
      if (request.name === "openDocument") await panel.openDocument(request.args, callSignal);
      if (request.name === "writeDocument") await panel.writeDocument(request.args, callSignal);
      checkDirectory();
      return panel.getDocument();
    }
    if (!(await switchPanel("canvas"))) throw new Error("画布面板无法打开");
    const context = await waitForControlValue(
      () => (canvasPanelRef.value?.canvasReady || (!canvasPanelRef.value?.canvasId && canvasPanelRef.value?.canvasListReady) ? canvasPanelRef.value.getCanvasContext() : undefined),
      callSignal
    );
    checkDirectory();
    return context.call({ name: request.name, args: request.args }, callSignal);
  },
});

const shotsPanel=ref<InstanceType<typeof projectShots>>();
const deskVisible=computed(()=>!!shotsPanel.value?.visible), shotsEntry=ref<{ $el:HTMLButtonElement }>();
async function showDesk(page:ShotDeskPage){
  if(!canvasPanelRef.value?.canvasListReady){ElMessage.warning('画布尚未就绪');return;}
  try{if(!deskVisible.value)await documentPanelRef.value?.flushSave();await shotsPanel.value?.show(page);}
  catch(e){ElMessage.error(e instanceof Error?e.message:'无法打开镜头工作台');}
}
function showShots(){return showDesk('story');}
async function enterReview(){
  if(canvasPanelRef.value?.saveBusy){ElMessage.warning('画布正在保存，请稍后重试');return}
  const document=activePanel.value==='document'?await documentPanelRef.value?.getDocument(false):undefined;
  settingsVisible.value = false;
  reviewAccess.origin='/workspace';reviewAccess.admitted=true;
  reviewAccess.resume={directory:workspaceStore.project?.directory||'',panel:deskVisible.value?'shots':activePanel.value,desk:deskVisible.value?shotsPanel.value?.position():undefined,shot:shotsPanel.value?.selected,canvas:canvasPanelRef.value?.canvasId,document:document?.selection?{...document.selection,...('filePath' in document.selection?{path:document.selection.filePath}:{}),handleId:document.handleId}:undefined};
  const failure=await router.replace('/studioReview');if(failure){reviewAccess.admitted=false;reviewAccess.resume=undefined}
}
watch(()=>canvasPanelRef.value?.canvasListReady,async ready=>{const prev=reviewAccess.resume;if(!ready||!prev||prev.directory!==workspaceStore.project?.directory)return;reviewAccess.resume=undefined;try{if(prev.panel==='shots'){if(prev.canvas)await canvasPanelRef.value?.resumeCanvas(prev.canvas);await shotsPanel.value?.show(prev.desk?.page??'story',prev.desk)}else if(prev.panel==='document'){await switchPanel('document');if(prev.document){const panel=await waitForControlValue(()=>documentPanelRef.value?.ready?documentPanelRef.value:undefined,controlLifetime.signal);await panel.openDocument(prev.document,controlLifetime.signal)}}else if(prev.canvas)await canvasPanelRef.value?.resumeCanvas(prev.canvas)}catch(e){ElMessage.warning(e instanceof Error?e.message:'原工作位置已失效')}});
async function flushSave() {
  await shotsPanel.value?.flushSave();
  await documentPanelRef.value?.flushSave();
  await canvasPanelRef.value?.flushSave();
}

async function guardLeave(toReview = false) {
  if (leaving.value || drawerChanging.value) return false;
  leaving.value = true;
  try { return await checkLeave(toReview); }
  finally { leaving.value = false; }
}

async function checkLeave(toReview: boolean) {
  if(deskVisible.value && shotsPanel.value?.page==='camera' && !await shotsPanel.value.guardCamera())return false;
  if (canvasPanelRef.value?.saveBusy || shotsPanel.value?.busy) {
    ElMessage.warning("项目操作尚未完成，请稍后退出");
    return false;
  }
  if (!await confirmStopGenerating(toReview)) return false;
  try {
    await flushSave();
    return true;
  } catch (error) {
    const message = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message || error.message
      : error instanceof Error
      ? error.message
      : translate("项目保存失败");
    if(toReview){ElMessage.error(`无法进入评审，项目未保存：${message}`);return false}
    const leave = await ElMessageBox.confirm(`无法保存项目：${message}。文件或目录可能已被移动或删除。仍然退出将丢弃尚未保存的修改。`, "项目未保存", {
      type: "warning",
      confirmButtonText: "仍然退出",
      cancelButtonText: "留在项目",
      autofocus: false,
      closeOnClickModal: false,
    }).then(
      () => true,
      () => false
    );
    if (leave) {
      documentPanelRef.value?.cancelSave();
      canvasPanelRef.value?.cancelSave();
    }
    return leave;
  }
}
/**
 * M5-WP4：离开工作区会停止正在进行的 AI 生成（既有 stopProject 语义不变）。
 * 只在确实有生成在进行时先征求确认；用户选择留在工作区则完全不改变生成状态。
 */
async function confirmStopGenerating(toReview: boolean) {
  if (!projectChatRef.value?.isGenerating?.()) return true;
  if (toReview) return true;
  return ElMessageBox.confirm("AI 正在生成内容。离开工作区会停止本次生成，已经写入项目的内容不会丢失。", "停止生成并离开？", {
    type: "warning",
    confirmButtonText: "停止生成并离开",
    cancelButtonText: "留在工作区",
    autofocus: false,
    closeOnClickModal: false,
  }).then(() => true, () => false);
}
onBeforeRouteLeave(to => guardLeave(to.path === '/studioReview'));

async function switchPanel(value: string | number | boolean, auxiliaryPage?: DrawerPage) {
  if (value !== 'canvas' && value !== 'document' || drawerChanging.value || leaving.value) return false;
  drawerChanging.value = true;
  try {
    const leavingDesk=deskVisible.value;
    if(leavingDesk && !await shotsPanel.value?.leave())return false;
    if (!leavingDesk && activePanel.value === 'document' && value !== 'document') await documentPanelRef.value?.flushSave();
    const changed = activePanel.value !== value;
    activePanel.value = value;
    if (props.embedded) {
      drawerPage.value = auxiliaryPage ?? (value === 'document' ? 'document' : undefined);
      if (drawerPage.value && projectDirectory.value) lastDrawerPageByDirectory.set(projectDirectory.value, drawerPage.value);
    }
    await nextTick();
    if(leavingDesk && value==='canvas')shotsEntry.value?.$el?.focus({preventScroll:true});
    if (changed) anonymousData.track(value === "canvas" ? "workspace.canvas" : "workspace.document");
    return true;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "文本保存失败");
    return false;
  } finally { drawerChanging.value = false; }
}

watch([
  () => workspaceStore.project?.directory,
  () => workspaceStore.pendingAgentMessage?.requestId,
], async ([directory]) => {
  const pending = workspaceStore.pendingAgentMessage;
  if (!shouldOpenProjectChat({ embedded: !!props.embedded, directory, pending, drawerPage: drawerPage.value })) return;
  await nextTick();
  await switchPanel("canvas", "chat");
}, { immediate: true, flush: "post" });

defineExpose({ guardLeave, showCanvas: () => switchPanel('canvas'), enterReview });

function readDocumentNode(directory: string, canvasPath: string, nodeId: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.readDocumentNode(directory, canvasPath, nodeId);
}

function readDocumentNodes(directory: string, options?: DocumentNodeOptions) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.readDocumentNodes(directory, options);
}

async function focusDocumentNode(directory: string, canvasPath: string, nodeId: string) {
  if (!directory || workspaceStore.project?.directory !== directory) throw new Error("工作目录已切换，请重新选择节点");
  if (!await switchPanel("canvas")) throw new Error("画布面板无法打开");
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  await canvasPanelRef.value.focusDocumentNode(directory, canvasPath, nodeId);
}

function mountDocumentNode(directory: string, canvasPath: string, nodeId: string, target: HTMLElement) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.mountDocumentNode(directory, canvasPath, nodeId, target);
}

function resolveDocumentNodeFile(directory: string, path: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.resolveDocumentNodeFile(directory, path);
}

function observeDocumentNode(directory: string, canvasPath: string, nodeId: string, onState: (state: { dirty: boolean; error: string; deleted: boolean }) => void) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.observeDocumentNode(directory, canvasPath, nodeId, onState);
}

async function flushDocumentNodes() {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  await canvasPanelRef.value.flushSave();
}

function performFileAction(directory: string, action: "copy" | "rename" | "move" | "delete", path: string, target?: string, nodeId?: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.performFileAction(directory, action, path, target, nodeId);
}

function saveDocumentNode(directory: string, canvasPath: string, nodeId: string, handleId: string, text: string, expectedText?: string, expectedRevision?: string) {
  if (!canvasPanelRef.value) throw new Error("画布尚未就绪");
  return canvasPanelRef.value.saveDocumentNode(directory, canvasPath, nodeId, handleId, text, expectedText, expectedRevision);
}
</script>

<style scoped lang="scss">
.workspaceFrame { width:100%; height:100%; min-width:0; min-height:0; }
.workspacePage {
  position: relative;
  width: 100%;
  height: 100%;
  background-color: var(--pageBackground, var(--el-bg-color));
  .dark & { background-color: var(--pageBackground, #202124); }
  &.embedded {
    --workspaceHeader:42px;
    .projectHeader { height:var(--workspaceHeader); box-sizing:border-box; display:flex; align-items:center; gap:9px; padding:0 10px; background:var(--el-bg-color); border-bottom:1px solid var(--el-border-color-lighter); }
    .projectName { flex:1; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; color:var(--el-text-color-secondary); }
    .projectHeader button,.drawerTabs button { display:flex; flex:none; align-items:center; gap:5px; background:none; color:inherit; border:0; border-radius:6px; min-height:30px; padding:0 8px; cursor:pointer; font:inherit; }
    .projectHeader .returnButton { background:var(--workbenchSubtle, var(--el-fill-color)); font-weight:600; }
    .projectHeader button:hover,.drawerTabs button:hover,.drawerTabs button[aria-pressed=true] { background:var(--el-fill-color); }
    .projectHeader button:focus-visible,.drawerTabs button:focus-visible,.drawerResize:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-2px; }
    button:disabled { opacity:.55; cursor:default; }
    .workspaceSide {
      inset:var(--workspaceHeader) 0 0 auto; width:var(--projectDrawerWidth); display:flex; flex-direction:column; z-index:8;
      border-inline-start:1px solid var(--el-border-color); background:var(--el-bg-color); box-sizing:border-box;
      &.overlayDrawer { box-shadow:var(--el-box-shadow); }
      .drawerResize { position:absolute; z-index:2; inset:0 auto 0 -4px; width:8px; cursor:col-resize; touch-action:none; &:hover { background:var(--el-color-primary-light-8); } }
      .drawerTabs { display:flex; flex-wrap:wrap; gap:3px; padding:4px 7px; border-bottom:1px solid var(--el-border-color-lighter); font-size:12px; }
      .drawerContent { flex:1; min-height:0; height:auto; > :deep(.documentPanel) { padding:0; } }
    }
    .projectDrawerBackdrop { position:absolute; z-index:7; inset:var(--workspaceHeader) 0 0; border:0; background:#0003; cursor:pointer; }
    .shotsEntry { top:calc(var(--workspaceHeader) + 55px); }
  }
  .workspaceSide { position:absolute; inset:0; .drawerContent { width:100%; height:100%; min-width:0; } }
  &.workbench { background:var(--workbenchPage, var(--pageBackground, var(--el-bg-color))); :deep(.canvasMenu) { margin-inline-start:0; } .workspaceTools .bottomTools .agentButton {position:relative;left:auto;width:48px;height:44px;border-radius:15px;} .workspaceTools .bottomTools .cloudMotion {width:42px;height:32px;} }

  :deep(.workspaceMenu > .el-card),
  :deep(.canvasMenu),
  :deep(.balanceCard),
  :deep(.canvasControlsCard),
  .panelSwitcher,
  .toolMenu {
    background: color-mix(in srgb, var(--el-bg-color-overlay) 70%, transparent);
    backdrop-filter: blur(6px);
    border-color: var(--el-border-color-light);
    box-shadow: var(--el-box-shadow-light);
  }

  .canvasPanel {
    position: absolute;
    inset: var(--workspaceHeader, 0px) 0 0;
    width: calc(100% - var(--agentWidth, 0px));
    container: canvasWorkspace / inline-size;
    background-color: var(--canvasBackground, var(--workbenchPage, transparent));

    &.backgroundPanel {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }
  }

  .contentWorkspace {
    position: absolute;
    inset: var(--workspaceHeader, 0px) 0 0;
    width: calc(100% - var(--agentWidth, 0px));
    background-color: var(--workbenchPage, var(--pageBackground, var(--el-bg-color)));
  }

  .workspaceMenu {
    position: absolute;
    top: 15px;
    left: 15px;
    z-index: 5;
  }

  .shotsEntry { position:absolute;top:55px;left:12px;z-index:6; }
  .workspaceTools {
    position: absolute;
    inset: var(--workspaceHeader, 0px) 0 0;
    width: calc(100% - var(--agentWidth, 0px));
    container: workspaceTools / inline-size;
    pointer-events: none;

    .panelSwitcher {
      --el-border-radius-base: var(--ui-radius-large);
      --el-segmented-color: var(--el-text-color-secondary);
      --el-segmented-item-selected-color: var(--el-color-white);
      --el-segmented-item-selected-bg-color: var(--el-color-primary);
      --el-segmented-item-hover-bg-color: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
      position: absolute;
      top: 15px;
      left: 50%;
      z-index: 5;
      min-height: 28px;
      padding: 2px;
      border: 1px solid var(--el-border-color-light);
      font-size: 12px;
      transform: translateX(-50%);
      pointer-events: auto;

      .panelOption {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 0 2px;
        line-height: 22px;
        font-weight: 500;
      }
    }

    .bottomTools {
      position: absolute;
      bottom: 15px;
      left: 50%;
      z-index: 5;
      display: flex;
      align-items: center;
      gap: 8px;
      transform: translateX(-50%);
      pointer-events: auto;

      .toolMenu {
        flex-shrink: 0;
        transition: none;

        .toolMenuContent {
          display: flex;
          align-items: center;
          gap: 2px;

          .toolButton {
            width: 28px;
            height: 28px;
            margin: 0;
            padding: 0;

            &.addNodeButton {
              margin-right: 6px;
              color: var(--el-bg-color);
              background: var(--el-text-color-primary);
              border-color: transparent;

              &:hover { opacity: 0.85; }
              &.is-disabled { opacity: 0.45; }
            }
          }

          .toolTrigger { display: inline-flex; }

          .el-divider { margin: 0; }
        }
      }

      .agentButton {
        position: absolute; left: calc(100% + 8px); width: 40px; height: 34px; padding: 2px; margin: 0;
        border: 1px solid var(--el-border-color-light); border-radius: var(--ui-radius); background: var(--el-bg-color-overlay);
        &.standalone { position: relative; left: auto; }
        .cloudMotion { width: 34px; height: 28px; }
      }
    }
  }
}


.helpMenu {
  display: flex;
  flex-direction: column;
  gap: 4px;

  .helpAction {
    justify-content: flex-start;
    margin-left: 0;
  }
}

.contactContent {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;

  .contactTip {
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.7;
  }
}
</style>
