<template>
  <section class="projectList" :class="{ compactProjects: windowsInternalAlpha }" aria-labelledby="projectListTitle">
    <h2 id="projectListTitle" class="projectListTitle">项目</h2>
    <div class="projectItems">
      <projectLaunchCard :compact="windowsInternalAlpha" :disabled="disabled" :loading="loading" @create="emit('create')" />
      <projectCard v-for="project in sortedProjects" :key="project.directory" :project="project" :compact="windowsInternalAlpha" :disabled="disabled" :actionsLoading="exportingDirectory === project.directory" @select="emit('open', project)">
        <template #actions>
          <el-dropdown-item :icon="IconEdit" :disabled="disabled || exportingDirectory === project.directory" @click="renameProject(project)">{{ windowsInternalAlpha ? '更改显示名称' : '重命名' }}</el-dropdown-item>
          <el-dropdown-item :icon="IconFileZip" :disabled="disabled || !!exportingDirectory" @click="exportProject(project)">打包导出 ZIP</el-dropdown-item>
          <el-dropdown-item class="removeAction" :icon="IconTrash" divided :disabled="disabled || exportingDirectory === project.directory" title="从列表移除，不删除文件" @click="workspaceStore.removeProject(project.directory)">{{ windowsInternalAlpha ? '从列表移除' : '移除项目' }}</el-dropdown-item>
        </template>
      </projectCard>
    </div>
  </section>
</template>

<script setup lang="ts">
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { translate } from "@toonflow/i18n/vue";
import axios from "axios";
import { computed, onUnmounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { IconEdit, IconFileZip, IconTrash } from "@tabler/icons-vue";
import { useWorkspaceStore, type Project } from "@/stores/workspace";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import saveFile from "@/lib/saveFile";
import projectCard from "./projectCard.vue";
import projectLaunchCard from "./projectLaunchCard.vue";

const props = defineProps<{ disabled: boolean; loading: boolean }>();
const emit = defineEmits<{ create: []; open: [project: Project] }>();
const workspaceStore = useWorkspaceStore();
const pageLifetime = new AbortController();
const exportingDirectory = ref("");
const sortedProjects = computed(() => [...workspaceStore.projectList].sort((left, right) => right.lastOpenedAt - left.lastOpenedAt));

onUnmounted(() => pageLifetime.abort());

async function exportProject(project: Project) {
  if (props.disabled || exportingDirectory.value) return;
  const directory = project.directory;
  exportingDirectory.value = directory;
  try {
    let name = project.name.replace(/[<>:"/\\|?*\x00-\x1f\x7f-\x9f]/g, "_").slice(0, 120).replace(/[. ]+$/, "");
    if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = windowsInternalAlpha ? "eVideo" : "Toonflow";
    const files = useWorkspaceFiles(directory);
    await saveFile(() => files.exportZip(pageLifetime.signal), `${name}.zip`);
  } catch (error) {
    if (pageLifetime.signal.aborted) return;
    let message = error instanceof Error ? error.message : translate("导出项目失败，请重试");
    if (axios.isAxiosError(error)) {
      const data = error.response?.data instanceof Blob
        ? await error.response.data.text().then(JSON.parse).catch(() => null) : error.response?.data;
      if (typeof data?.message === "string") message = data.message;
    }
    ElMessage.error(message);
  } finally { exportingDirectory.value = ""; }
}

async function renameProject(project: Project) {
  const result = await ElMessageBox.prompt(windowsInternalAlpha ? "只修改本机显示的名称，不会重命名项目文件夹。" : "请输入项目名称", windowsInternalAlpha ? "更改显示名称" : "重命名项目", {
    inputValue: project.name, confirmButtonText: "保存", cancelButtonText: "取消",
    inputValidator: value => !!value?.trim() || "项目名称不能为空",
  }).catch(() => null);
  if (result) workspaceStore.renameProject(project.directory, result.value);
}
</script>

<style lang="scss" scoped>
.projectList {
  max-width: 1280px;
  margin: 0 auto;

  .projectListTitle {
    margin: 0 0 20px;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.5;
  }

  .projectItems {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
    grid-auto-rows: 1fr;
    gap: 20px;
  }

  &.compactProjects {
    max-width: 852px;

    .projectListTitle { margin-bottom: 12px; }
    .projectItems {
      gap: 12px;

      > :is(.projectCard, .projectLaunchCard) {
        // 对齐参考图的两种灰阶，对深色或自定义背景仍用当前主题的表面和文字色。
        border-color: color-mix(in srgb, var(--el-text-color-primary) 7.8%, var(--el-bg-color));
        transition: background-color 0.2s ease, border-color 0.2s ease;

        @media (hover: hover) {
          &:hover:has(:is(.projectEntry, .projectLaunch):enabled) {
            background-color: color-mix(in srgb, var(--el-text-color-primary) 4%, var(--el-bg-color));
            border-color: color-mix(in srgb, var(--el-text-color-primary) 34.3%, var(--el-bg-color));
          }
        }

        @media (prefers-reduced-motion: reduce) { transition: none; }
      }
    }
  }
}
</style>
