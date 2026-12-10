<template>
  <section class="homeComposer" aria-labelledby="deskTitle"><div class="desk">
    <h1 id="deskTitle">欢迎使用 eVideo</h1>
    <div class="shortcuts" aria-label="快捷指令"><button v-for="item in shortcuts" :key="item.name" type="button" @click="composer?.append(item.text)"><component :is="item.icon" :size="15" />{{ item.name }}</button></div>
    <draftComposer ref="composer" :active="!busy" :disabled="busy" @submit="submit">
      <div class="pickerBar"><el-dropdown trigger="click" placement="bottom-start" popperClass="homeProjectMenu" :showArrow="false" @command="selectTarget">
        <button type="button" aria-haspopup="menu" :title="homeDirectory || '选择项目'"><icon-folder-open :size="17" /><span>{{ targetName || '选择项目' }}</span><icon-chevron-down :size="13" /></button>
        <template #dropdown><el-dropdown-menu>
          <el-dropdown-item command="browse" :icon="IconFolderOpen">选择项目文件夹…</el-dropdown-item>
          <el-dropdown-item v-for="project in workspace.projectList" :key="project.directory" :command="project" :icon="IconFolder">{{ project.name }}</el-dropdown-item>
        </el-dropdown-menu></template>
      </el-dropdown><button class="openCanvas" type="button" :disabled="!homeDirectory || busy" @click="emit('openProject', homeDirectory)">
        <icon-layout-board :size="16" />打开项目画布
      </button></div>
    </draftComposer>
    <workspacePicker ref="picker" hideTrigger projectFolder />
  </div></section>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { IconChevronDown, IconFolder, IconFolderOpen, IconFolders, IconLayoutBoard, IconPencil } from "@tabler/icons-vue";
import axios from 'axios';
import { ElMessage } from 'element-plus';
import { checkProjectDirectory, useWorkspaceStore, type Project } from "@/stores/workspace";
import workspacePicker from "@/pages/home/workspacePicker.vue";
import draftComposer from "./draftComposer.vue";
import { homeDirectory } from "./draftSession";
import type { AgentAttachment } from "@/components/agent/types";

const props = defineProps<{ busy?: boolean }>();
const emit = defineEmits<{
  openProject: [directory: string];
  create: [directory: string, request: { prompt: string; attachments: AgentAttachment[]; model: string; reasoningEffort: string }];
}>();
const workspace = useWorkspaceStore();
const composer = ref<InstanceType<typeof draftComposer>>();
const picker = ref<InstanceType<typeof workspacePicker>>();
const targetName = computed(() => workspace.projectList.find(item => item.directory === homeDirectory.value)?.name || homeDirectory.value.split(/[\\/]/).filter(Boolean).at(-1) || homeDirectory.value);
const shortcuts = [
  { name: '拆分镜', text: '把下面的故事拆成分镜：', icon: IconLayoutBoard },
  { name: '写镜头描述', text: '为这个场景写一段镜头描述：', icon: IconPencil },
  { name: '整理素材', text: '整理以下素材，按镜头归类：', icon: IconFolders },
];
function focus() { composer.value?.focus(); }
defineExpose({ focus });

async function selectTarget(target: Project | 'browse') {
  const directory = target === 'browse' ? await picker.value?.chooseDirectory() : target.directory;
  if (!directory) return;
  try { homeDirectory.value = await checkProjectDirectory(directory); }
  catch (error) { ElMessage.error(axios.isAxiosError(error) ? error.response?.data?.message || '无法选择项目目录' : '无法选择项目目录'); }
}

function submit(request: { prompt: string; attachments: AgentAttachment[]; model: string; reasoningEffort: string }) {
  if (props.busy) return;
  if (!homeDirectory.value) {
    ElMessage.warning("请先选择项目文件夹");
    return;
  }
  emit("create", homeDirectory.value, request);
}
</script>
<style scoped lang="scss">
.homeComposer {
  min-height:0; display:flex; flex-direction:column; overflow:auto; padding:32px clamp(14px,4vw,56px); container-type:inline-size;
  .desk { width:min(100%,742px); margin:auto; }
  h1 { text-align:center; margin:0 0 36px; color:var(--el-text-color-primary); font-size:26px; }
  .shortcuts { display:flex; justify-content:center; flex-wrap:wrap; gap:8px; padding-inline:90px; margin-bottom:15px; }
  button { display:inline-flex; align-items:center; gap:6px; color:var(--el-text-color-regular); background:var(--el-fill-color-lighter); border:1px solid var(--el-border-color-lighter); border-radius:18px; padding:6px 12px; font:inherit; font-size:.85rem; cursor:pointer; }
  button:hover { background:var(--el-fill-color); } button:focus-visible { outline:2px solid var(--el-color-primary); }
  .pickerBar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px; padding:5px 12px; background:var(--workbenchSubtle, var(--el-fill-color-lighter)); border-top:1px solid var(--el-border-color-lighter); border-radius:0 0 16px 16px; .el-dropdown { max-width:100%; } button { max-width:100%; background:none; border:0; } span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } }
  .openCanvas { border:1px solid var(--el-border-color); background:var(--el-bg-color); &:disabled { opacity:.55; cursor:not-allowed; } }
  @container (max-width:520px) { .shortcuts { padding-inline:0 60px; justify-content:flex-start; } :deep(.homeMascot) { width:58px; height:42px; } }
}
</style>
<style lang="scss">
.homeProjectMenu { --el-dropdown-menuItem-hover-fill:var(--el-fill-color-light); --el-dropdown-menuItem-hover-color:var(--el-text-color-primary); }
</style>
