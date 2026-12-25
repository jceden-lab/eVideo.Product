<template>
  <studioShell
    :active="inWorkspace ? '' : activeSection"
    :project="windowsInternalAlpha ? (inWorkspace ? workspaceStore.project ?? undefined : undefined) : recent"
    :inert="creating || opening || workspaceStore.projectLoadingVisible"
    @select="selectSection"
    @create="createProject('new')" @open="openProject"
    @recent="recent && openProject(recent)">
    <div v-show="!inWorkspace" class="home" :class="{ workbench: windowsInternalAlpha }">
      <header v-if="!windowsInternalAlpha" class="contextBar">
        <span>本机工作区　/　{{ sectionNames[activeSection] }}</span>
        <small>●　Windows 桌面版</small>
      </header>
      <homeComposer v-if="windowsInternalAlpha" v-show="activeSection === 'home'" ref="homeInput" :busy="creating || opening" @openProject="openHomeProject" @create="openHomeProject" />
      <el-scrollbar v-if="activeSection !== 'assets' && (!windowsInternalAlpha || activeSection !== 'home')" ref="pageScroll" class="pageScroll">
        <div class="pageContent">
          <creativeDesk
            v-if="activeSection === 'home' || (activeSection === 'preview' && fromDesk)"
            v-show="activeSection === 'home'"
            :project="recent"
            :disabled="creating || opening"
            @create="createProject()"
            @open="openProject"
            @section="selectSection"
            @fork="openFork"
            @study="openStudy" />
          <projectsPage
            v-if="activeSection === 'projects'"
            :disabled="creating || opening"
            :loading="creating || !!relocationPicker?.selecting"
            @create="createProject()"
            @open="openProject" />
          <explorePage v-else-if="activeSection === 'explore'" :scrollElement="pageScroll?.wrapRef" />
          <trumanMapPage v-else-if="!windowsInternalAlpha && activeSection === 'trumanMap'" />
          <section v-else-if="activeSection === 'preview'" class="caseDetail" aria-label="案例拆解">
            <el-button ref="returnButton" text @click="returnToDesk">← 返回创作台</el-button>
            <storyPreview />
          </section>
        </div>
      </el-scrollbar>
      <assetsPage v-else-if="activeSection === 'assets' && currentUser?.role !== 'user'" active />
    </div>
    <router-view v-if="windowsInternalAlpha" v-slot="{ Component }">
      <component :is="Component" v-if="Component" ref="embeddedWorkspace" embedded :key="workspaceStore.project?.directory"
        :entryOrigin="entryOrigin" :sharedSettingsVisible="settingsVisible" @back="returnFromWorkspace" />
    </router-view>
    <settings ref="settingsDialog" v-model="settingsVisible" @review="enterReview" />
    <el-dialog v-model="forkVisible" title="从模板建项目" :closeOnClickModal="false" :showClose="!copyBusy" :closeOnPressEscape="!copyBusy" width="min(620px,94vw)"><templateFork v-if="forkVisible && chosen" :template="chosen" :review="false" :busy="copyBusy" :error="copyError" @cancel="forkVisible=false" @create="makeCopy" /></el-dialog>
    <workspacePicker ref="relocationPicker" hideTrigger :projectFolder="windowsInternalAlpha" />
  </studioShell>
</template>

<script setup lang="ts">
import studioShell from "@/components/studio/studioShell.vue";
import homeComposer from "@/components/studio/homeComposer.vue";
import creativeDesk from "@/components/studio/creativeDesk.vue";
import storyPreview from "@/components/studio/storyPreview.vue";
import {reviewAccess} from '@/components/studio/reviewAccess';
import templateFork from '@/components/studio/templateFork.vue';
import type {StudioTemplate} from '@/components/studio/studioCatalog';
import {createTemplateCopy} from '@/components/studio/createTemplateCopy';
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import axios from "axios";
import { computed, nextTick, onUnmounted, provide, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox, type ButtonInstance, type ScrollbarInstance } from "element-plus";
import { checkProjectDirectory, useWorkspaceStore, type Project } from "@/stores/workspace";
import type { AgentAttachment } from "@/components/agent/types";
import { currentUser } from "@/stores/multiTenant";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { initializeProject } from "@/lib/projectModel";
import { waitForControlValue } from "@/lib/mcpControl";
import settings from "@/components/settings/index.vue";
import workspacePicker from "./workspacePicker.vue";
import projectsPage from "./pages/projects/index.vue";
import explorePage from "./pages/explore/index.vue";
import assetsPage from "./pages/assets/index.vue";
import trumanMapPage from "./pages/trumanMap/index.vue";

const settingsVisible = ref(false);
const settingsDialog = ref<InstanceType<typeof settings>>();
provide("openSettingsPanel", (id: string) => settingsDialog.value?.openPanel(id));
const pageScroll = ref<ScrollbarInstance>();
const activeSection = ref("home");
const fromDesk = ref(false);
const returnButton = ref<ButtonInstance>();
let deskOffset = 0;
let deskTrigger: HTMLElement | null = null;
const sectionNames: Record<string, string> = {
  home: "创作首页",
  projects: windowsInternalAlpha ? "项目列表" : "项目",
  assets: "素材库",
  preview: "案例拆解 · 案例演示",

  explore: "探索",
  trumanMap: "白模预演",
};
const router = useRouter();
const inWorkspace = computed(() => windowsInternalAlpha && router.currentRoute.value.path === '/workspace');
const entryOrigin = ref<'projects' | 'homeComposer'>('projects');
const homeInput = ref<InstanceType<typeof homeComposer>>();
const embeddedWorkspace = ref<{ guardLeave: () => Promise<boolean>; showCanvas: () => Promise<boolean>; enterReview: () => Promise<void> }>();
let restoreComposerFocus = false;

async function returnFromWorkspace() {
  if (!inWorkspace.value) return;
  restoreComposerFocus = entryOrigin.value === 'homeComposer';
  await router.push({ path: '/home', query: restoreComposerFocus ? {} : { section: 'projects' } });
  if (inWorkspace.value) restoreComposerFocus = false;
}
const chosen=ref<StudioTemplate>(), forkVisible=ref(false),copyBusy=ref(false),copyError=ref('');
function openFork(t:StudioTemplate){if(!t.editable||creating.value||opening.value)return;chosen.value=t;copyError.value='';forkVisible.value=true}
async function makeCopy(name:string){
  if(copyBusy.value||!chosen.value)return;copyBusy.value=true;copyError.value='';
  try{const parent=await relocationPicker.value?.chooseDirectory();if(!parent)return;const directory=await createTemplateCopy(parent,chosen.value.id,name);opening.value=true;await workspaceStore.openProject(directory);forkVisible.value=false;await enterWorkspace()}
  catch(e){copyError.value=e instanceof Error?e.message:'创建副本失败'}finally{opening.value=false;copyBusy.value=false}
}
async function enterReview(){if(creating.value||opening.value||copyBusy.value)return;if(inWorkspace.value){await embeddedWorkspace.value?.enterReview();return;}reviewAccess.origin='/home?section='+activeSection.value;reviewAccess.resume=undefined;reviewAccess.admitted=true;settingsVisible.value=false;await router.replace('/studioReview')}

const pageLifetime = new AbortController();
const creating = ref(false);
const opening = ref(false);
const relocationPicker = ref<InstanceType<typeof workspacePicker>>();
const workspaceStore = useWorkspaceStore();

const recent = computed(() => [...workspaceStore.projectList].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)[0]);
watch(() => router.currentRoute.value.fullPath, async () => {
  const route = router.currentRoute.value;
  if (route.path !== '/home') {
    if (inWorkspace.value) settingsVisible.value = false;
    return;
  }
  const section = typeof route.query.section === 'string' ? route.query.section : 'home';
  selectSection(section);
  if (restoreComposerFocus && section === 'home') {
    restoreComposerFocus = false;
    await nextTick();
    homeInput.value?.focus();
  } else {
    restoreComposerFocus = false;
  }
  entryOrigin.value = 'projects';
}, { immediate: true });
onUnmounted(() => {
  pageLifetime.abort();
  if (router.currentRoute.value.path !== "/workspace") workspaceStore.projectLoading = false;
});
watch(
  [creating, opening],
  ([creating, opening]) => {
    if (windowsInternalAlpha) return;
    if (creating || opening) {
      workspaceStore.projectLoadingDrawn = false;
      workspaceStore.projectLoading = true;
    } else if (router.currentRoute.value.path !== "/workspace") {
      workspaceStore.projectLoading = false;
    }
  },
  { flush: "sync" },
);
// 在设置里切换为子账号后素材库入口会隐藏，停留在素材库会让右侧空白。
watch(
  () => currentUser.value?.role,
  (role) => {
    if (role === "user" && activeSection.value === "assets") showSection("home");
  },
);

function selectSection(section: string) {
  if (section === "settings") {
    settingsVisible.value = true;
    return;
  }
  if (section === "about") {
    settingsDialog.value?.openPanel("about");
    return;
  }
  if (windowsInternalAlpha && !['home','projects','assets'].includes(section)) {
    section = 'home';
    if (router.currentRoute.value.query.section) void router.replace({ path: '/home' });
  }
  if (!Object.hasOwn(sectionNames, section) || (section === "assets" && currentUser.value?.role === "user")) return;
  if (inWorkspace.value) {
    void router.push({ path: '/home', query: section === 'home' ? {} : { section } });
    return;
  }
  fromDesk.value = false;
  showSection(section);
}
async function openStudy() {
  deskOffset = pageScroll.value?.wrapRef?.scrollTop ?? 0;
  deskTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  fromDesk.value = true;
  showSection("preview");
  await nextTick();
  returnButton.value?.ref?.focus();
}
async function returnToDesk() {
  const restore = fromDesk.value;
  showSection("home");
  fromDesk.value = false;
  await nextTick();
  pageScroll.value?.setScrollTop(restore ? deskOffset : 0);
  if (restore && deskTrigger?.isConnected) deskTrigger.focus({ preventScroll: true });
  else document.getElementById("deskTitle")?.focus({ preventScroll: true });
}
function showSection(section: string) {
  activeSection.value = section;
  pageScroll.value?.setScrollTop(0);
}

async function enterWorkspace(origin: typeof entryOrigin.value = 'projects') {
  if (windowsInternalAlpha) {
    entryOrigin.value = origin;
    if (inWorkspace.value) {
      await nextTick();
      await embeddedWorkspace.value?.showCanvas();
    } else await router.push('/workspace');
    return;
  }
  await waitForControlValue(() => workspaceStore.projectLoadingDrawn || undefined, pageLifetime.signal).catch((error) => {
    if (!pageLifetime.signal.aborted) throw error;
  });
  if (pageLifetime.signal.aborted) return;
  if (!document.hidden) await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  if (pageLifetime.signal.aborted) return;
  await router.push("/workspace");
}

async function openProject(project: Project) {
  if (creating.value || opening.value) return;
  opening.value = true;
  try {
    if (inWorkspace.value && !await embeddedWorkspace.value?.guardLeave()) return;
    const directory = project.directory;
    try {
      await workspaceStore.openProject(directory);
    } catch (err) {
      if (!axios.isAxiosError(err)) throw err;
      const collection = err.response?.data?.data?.code === 'PROJECT_COLLECTION';
      if (!collection && err.response?.status !== 404) throw err;
      const reselect = await ElMessageBox.confirm(collection ? '此条目指向项目总目录。请选择要打开的项目文件夹。' : `项目“${project.name}”的文件夹不存在，是否重新选择文件夹？`, collection ? '选择项目' : '工作目录不存在', {
        confirmButtonText: "重新选择",
        cancelButtonText: "取消",
        type: "warning",
      }).then(
        () => true,
        () => false,
      );
      if (!reselect) return;
      const directory = await relocationPicker.value?.chooseDirectory();
      if (!directory) return;
      await workspaceStore.openProject(directory, collection ? directory : project.directory);
      if (collection) workspaceStore.removeProject(project.directory);
    }
    await enterWorkspace();
  } catch (err) {
    ElMessage.error(
      axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data.message || "无法打开项目，请重试"
        : err instanceof Error
          ? err.message
          : "无法打开项目，请重试",
    );
  } finally {
    opening.value = false;
  }
}

async function openHomeProject(
  directory: string,
  request?: { prompt: string; attachments: AgentAttachment[]; model: string; reasoningEffort: string },
) {
  if (directory) await createProject('openOrCreate', directory, request);
}

async function createProject(
  intent: 'new' | 'openOrCreate' = 'openOrCreate',
  selectedDirectory?: string,
  request?: { prompt: string; attachments: AgentAttachment[]; model: string; reasoningEffort: string },
) {
  if (creating.value || opening.value) return;
  const path = selectedDirectory ?? await relocationPicker.value?.chooseDirectory();
  if (!path || creating.value || opening.value || pageLifetime.signal.aborted) return;
  creating.value = true;
  try {
    if (inWorkspace.value && !await embeddedWorkspace.value?.guardLeave()) return;
    const checked = windowsInternalAlpha ? await checkProjectDirectory(path, pageLifetime.signal) : path;
    const { directory, empty } = await useWorkspaceFiles(checked).list();
    if (intent === 'new' && !empty) {
      // WP1：非空目录不是“错误”，但要说清楚原因，并给出唯一可继续的下一步。
      const folderName = directory.split(/[\\/]/).filter(Boolean).pop() || directory;
      const openExisting = await ElMessageBox.confirm(
        `“${folderName}”里已经有文件，新建项目需要空文件夹。要直接打开这个文件夹里的现有项目吗？`,
        "这个文件夹不是空的",
        { confirmButtonText: "打开这个文件夹", cancelButtonText: "重新选择文件夹", type: "warning", closeOnClickModal: false },
      ).then(() => true, () => false);
      if (!openExisting) return;
      intent = 'openOrCreate';
    }
    if (empty) {
      await useWorkspaceFiles(directory).writeJson(
        "画布1.json",
        { toonflowCanvas: true, nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
        true,
      );
      await initializeProject(directory, pageLifetime.signal);
    }
    await workspaceStore.openProject(directory, directory, pageLifetime.signal);
    if (request && (request.prompt.trim() || request.attachments.length)) {
      workspaceStore.setPendingAgentMessage({ ...request, directory: workspaceStore.project!.directory });
    }
    await enterWorkspace(selectedDirectory ? 'homeComposer' : 'projects');
    if (empty) ElMessage.success(`已创建新项目：${workspaceStore.project?.name || directory.split(/[\\/]/).filter(Boolean).pop() || directory}`);
  } catch (err) {
    ElMessage.error(
      axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data.message || "无法打开或创建项目，请重试"
        : err instanceof Error
          ? err.message
          : "无法打开或创建项目，请重试",
    );
  } finally {
    creating.value = false;
  }
}
</script>

<style lang="scss" scoped>
.home {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  color: var(--el-text-color-primary);
  background: var(--el-bg-color);
  html:not(.dark) &:not(.workbench) {
    background: #faf9f6;
  }
  .contextBar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 clamp(16px, 3vw, 44px);
    height: 54px;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 13px;
    small {
      color: var(--el-text-color-secondary);
    }
  }
  .pageScroll {
    min-height: 0;
  }
  &.workbench { grid-template-rows:minmax(0,1fr); background:var(--workbenchPage, var(--pageBackground, var(--el-bg-color))); }
  .pageContent,
  .assetsPanel {
    padding: clamp(16px, 3vw, 40px);
  }
  .caseDetail { max-width: 1080px; margin: 0 auto; }
  .assetsPanel {
    min-height: 0;
  }
}
</style>
