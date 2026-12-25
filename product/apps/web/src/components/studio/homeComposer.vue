<template>
  <section class="homeComposer" data-tour="home-composer" aria-labelledby="deskTitle"><div class="desk">
    <h1 id="deskTitle">欢迎使用 {{ productName }}</h1>
    <p class="boundaryNote">AI 创作生成的内容保存在当前项目中，与画布内容分别独立保存，目前不会自动同步。</p>
    <div class="precheck" role="status">
      <!-- M5 D-03：两个缺失条件各自独立显示，同时缺少时两条原因与各自入口都可见。 -->
      <p v-if="!homeDirectory">
        <icon-alert-circle :size="15" aria-hidden="true" />
        <span>{{ translate("还没有选择项目文件夹。AI 创作的内容会保存到你选择的项目文件夹里，可以先选一个空文件夹新建项目。") }}</span>
        <el-button size="small" @click="selectTarget('browse')">{{ translate("选择项目文件夹") }}</el-button>
      </p>
      <p v-if="noChatModel">
        <icon-alert-circle :size="15" aria-hidden="true" />
        <span>{{ translate("还没有可用的对话模型。AI 创作需要先在「设置 → 模型」里配置一个对话模型连接。") }}</span>
        <el-button size="small" type="primary" @click="openModelSettings">{{ translate("前往模型设置") }}</el-button>
      </p>
    </div>
    <div class="shortcuts" aria-label="快捷指令"><button v-for="item in shortcuts" :key="item.name" type="button" :title="item.hint" :aria-label="`${item.name}：${item.hint}`" @click="composer?.append(item.text)"><component :is="item.icon" :size="15" />{{ item.name }}</button></div>
    <draftComposer ref="composer" :active="!busy" :disabled="busy" @submit="submit">
      <div class="pickerBar"><el-dropdown trigger="click" placement="bottom-start" popperClass="homeProjectMenu" :showArrow="false" @command="selectTarget">
        <button ref="pickerButton" type="button" data-tour="home-project-picker" aria-haspopup="menu" :title="homeDirectory || '选择项目'"><icon-folder-open :size="17" /><span>{{ targetName || '选择项目' }}</span><icon-chevron-down :size="13" /></button>
        <template #dropdown><el-dropdown-menu>
          <el-dropdown-item command="browse" :icon="IconFolderOpen">选择项目文件夹…</el-dropdown-item>
          <el-dropdown-item v-for="project in workspace.projectList" :key="project.directory" :command="project" :icon="IconFolder">{{ project.name }}</el-dropdown-item>
        </el-dropdown-menu></template>
      </el-dropdown><button class="openCanvas" data-tour="home-open-canvas" type="button" :disabled="!homeDirectory || busy" title="打开画布；AI 创作的内容保存在当前项目中，不会自动写入画布" @click="emit('openProject', homeDirectory)">
        <icon-layout-board :size="16" />打开画布
      </button></div>
    </draftComposer>
    <workspacePicker ref="picker" hideTrigger projectFolder />
  </div></section>
</template>
<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { IconAlertCircle, IconChevronDown, IconFolder, IconFolderOpen, IconFolders, IconLayoutBoard, IconPencil } from "@tabler/icons-vue";
import axios from 'axios';
import { ElMessage } from 'element-plus';
import { checkProjectDirectory, useWorkspaceStore, type Project } from "@/stores/workspace";
import { chatCatalog, refreshModelChoices } from "@/stores/settings";
import { productDisplayName } from "@/lib/productIdentity";
import { clearHomeDirectory, loadHomeDirectory, saveHomeDirectory } from "@/lib/homeDirectoryPreference";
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
const productName = productDisplayName();
const composer = ref<InstanceType<typeof draftComposer>>();
const picker = ref<InstanceType<typeof workspacePicker>>();
const pickerButton = ref<HTMLButtonElement>();
const openSettingsPanel = inject<((id: string) => void) | undefined>("openSettingsPanel", undefined);
// WP1：模型可用性预检。没有可用的对话模型时，在首页直接说明原因并给出下一步。
const noChatModel = computed(() => chatCatalog.value?.state === "empty");
function openModelSettings() { openSettingsPanel?.("modelCatalog"); }
const targetName = computed(() => workspace.projectList.find(item => item.directory === homeDirectory.value)?.name || homeDirectory.value.split(/[\\/]/).filter(Boolean).at(-1) || homeDirectory.value);
const shortcuts = computed(() => [
  { name: translate('AI 拆分镜'), text: translate('把下面的故事拆成分镜：'), icon: IconLayoutBoard, hint: translate('在 AI 创作中发送，不会写入画布') },
  { name: translate('AI 写镜头描述'), text: translate('为这个场景写一段镜头描述：'), icon: IconPencil, hint: translate('在 AI 创作中发送，不会写入画布') },
  { name: translate('AI 整理素材'), text: translate('整理以下素材，按镜头归类：'), icon: IconFolders, hint: translate('在 AI 创作中发送，不会写入画布') },
]);
function focus() { composer.value?.focus(); }
defineExpose({ focus });

// WP1：恢复上次在首页选择的项目文件夹。目录仍不可用时清除记录，回到“请选择项目文件夹”的初始状态。
onMounted(async () => {
  void refreshModelChoices().catch(() => undefined);
  if (homeDirectory.value) return;
  const saved = loadHomeDirectory();
  if (!saved) return;
  try { homeDirectory.value = await checkProjectDirectory(saved); }
  catch { clearHomeDirectory(); }
});
watch(homeDirectory, value => { saveHomeDirectory(value); });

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
    pickerButton.value?.focus();
    return;
  }
  emit("create", homeDirectory.value, request);
}
</script>
<style scoped lang="scss">
.homeComposer {
  min-height:0; display:flex; flex-direction:column; overflow:auto; padding:32px clamp(14px,4vw,56px); container-type:inline-size;
  .desk { width:min(100%,742px); margin:auto; }
  h1 { text-align:center; margin:0 0 12px; color:var(--el-text-color-primary); font-size:26px; }
  .boundaryNote { margin:0 auto 24px; max-width:46em; text-align:center; color:var(--el-text-color-secondary); font-size:.85rem; line-height:1.7; }
  .precheck {
    display: grid; gap: 6px; margin: 0 auto 16px; max-width: 46em;
    p { display: flex; align-items: center; gap: 8px; margin: 0; padding: 8px 10px; border: 1px solid var(--el-border-color-lighter); border-radius: var(--ui-radius); background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); font-size: .82rem; line-height: 1.6; text-align: start; }
    span { flex: 1; min-width: 0; }
    svg { flex: none; }
  }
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
