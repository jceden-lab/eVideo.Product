<template>
  <studioShell
    :active="activeSection"
    :project="recent"
    :inert="creating || opening || workspaceStore.projectLoadingVisible"
    @select="selectSection"
    @recent="recent && openProject(recent)">
    <div class="home">
      <header class="contextBar">
        <span>本机工作区　/　{{ sectionNames[activeSection] }}</span>
        <small>●　Windows 内测版</small>
      </header>
      <el-scrollbar v-if="activeSection !== 'assets'" ref="pageScroll" class="pageScroll">
        <div class="pageContent">
          <creativeDesk
            v-if="activeSection === 'home'"
            :project="recent"
            :disabled="creating || opening"
            @create="createProject()"
            @open="openProject"
            @section="selectSection" />
          <projectsPage
            v-else-if="activeSection === 'projects'"
            :disabled="creating || opening"
            :loading="creating || !!relocationPicker?.selecting"
            @create="createProject()"
            @open="openProject" />
          <explorePage v-else-if="activeSection === 'explore'" :scrollElement="pageScroll?.wrapRef" />
          <trumanMapPage v-else-if="activeSection === 'trumanMap'" />
          <storyPreview v-else-if="activeSection === 'preview'" />
        </div>
      </el-scrollbar>
      <assetsPage v-else-if="currentUser?.role !== 'user'" active />
      <settings ref="settingsDialog" v-model="settingsVisible" />
      <workspacePicker ref="relocationPicker" hideTrigger />
    </div>
  </studioShell>
</template>

<script setup lang="ts">
import studioShell from "@/components/studio/studioShell.vue";
import creativeDesk from "@/components/studio/creativeDesk.vue";
import storyPreview from "@/components/studio/storyPreview.vue";
import axios from "axios";
import { computed, onMounted, onUnmounted, provide, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox, type ScrollbarInstance } from "element-plus";
import { useWorkspaceStore, type Project } from "@/stores/workspace";
import { currentUser } from "@/stores/multiTenant";
import useWorkspaceFiles from "@/lib/workspaceFiles";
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
const sectionNames: Record<string, string> = {
  home: "创作首页",
  projects: "项目",
  assets: "素材库",
  preview: "功能预览 · 示例数据",
  explore: "探索",
  trumanMap: "白模预演",
};
const router = useRouter();
const pageLifetime = new AbortController();
const creating = ref(false);
const opening = ref(false);
const relocationPicker = ref<InstanceType<typeof workspacePicker>>();
const workspaceStore = useWorkspaceStore();

const recent = computed(() => [...workspaceStore.projectList].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)[0]);
onMounted(() => {
  const section = router.currentRoute.value.query.section;
  if (typeof section === "string") selectSection(section);
});
onUnmounted(() => {
  pageLifetime.abort();
  if (router.currentRoute.value.path !== "/workspace") workspaceStore.projectLoading = false;
});
watch(
  [creating, opening],
  ([creating, opening]) => {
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
  if (!Object.hasOwn(sectionNames, section) || (section === "assets" && currentUser.value?.role === "user")) return;
  showSection(section);
}
function showSection(section: string) {
  activeSection.value = section;
  pageScroll.value?.setScrollTop(0);
}

async function enterWorkspace() {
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
    const directory = project.directory;
    try {
      await workspaceStore.openProject(directory);
    } catch (err) {
      if (!axios.isAxiosError(err) || err.response?.status !== 404) throw err;
      const reselect = await ElMessageBox.confirm(`项目“${project.name}”的文件夹不存在，是否重新选择文件夹？`, "工作目录不存在", {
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
      await workspaceStore.openProject(directory, project.directory);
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

// 首页面板传入创作请求；项目面板不传，改为选择文件夹新建或打开。
async function createProject(request?: NonNullable<typeof workspaceStore.pendingAgentMessage>) {
  if (creating.value || opening.value) return;
  const path = request ? request.directory : await relocationPicker.value?.chooseDirectory();
  if (!path || creating.value || opening.value || pageLifetime.signal.aborted) return;
  creating.value = true;
  try {
    const { directory, empty } = await useWorkspaceFiles(path).list();
    if (request && !empty) return ElMessage.warning("该文件夹不为空，请重新选择空文件夹；已有项目请使用“新建项目”入口或点击项目列表打开。");
    if (empty)
      await useWorkspaceFiles(directory).writeJson(
        "画布1.json",
        { toonflowCanvas: true, nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
        true,
      );
    await workspaceStore.openProject(directory);
    if (request && (request.prompt.trim() || request.attachments?.length)) {
      workspaceStore.pendingAgentMessage = { ...request, directory: workspaceStore.project!.directory };
    }
    await enterWorkspace();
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
  html:not(.dark) & {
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
  .pageContent,
  .assetsPanel {
    padding: clamp(16px, 3vw, 40px);
  }
  .assetsPanel {
    min-height: 0;
  }
}
</style>
