<template>
  <div class="draftComposer">
    <cloudMotion v-if="!directory && uiSettings.showHomeMascot" class="homeMascot" mascot label="云芽" />
    <textarea ref="input" v-model="draft.text" :aria-label="directory ? '项目对话草稿' : '创作草稿'" :placeholder="directory ? '输入项目想法…' : '想创作什么？'" />
    <div v-if="draft.files.length" class="attachments" aria-label="草稿附件">
      <button v-for="(file, index) in draft.files" :key="index" type="button" :aria-label="`移除附件：${file.name}`" :title="file.name" @click="draft.files.splice(index, 1)"><span>{{ file.name }}</span><icon-x :size="13" /></button>
    </div>
    <div class="actions">
      <input ref="fileInput" type="file" multiple :accept="`image/*,video/*,${readableFileAccept}`" hidden @change="attach" />
      <button type="button" aria-label="添加附件" title="添加附件" @click="fileInput?.click()"><icon-paperclip :size="18" /></button>
      <el-dropdown trigger="click" placement="bottom-start" :showArrow="false" popperClass="draftApprovalMenu" @command="setMode">
        <button type="button" aria-haspopup="menu" :aria-label="`审批方式：${modeName}`"><icon-shield-check :size="17" />{{ modeName }}<icon-chevron-down :size="13" /></button>
        <template #dropdown><el-dropdown-menu>
          <el-dropdown-item v-for="mode in modes" :key="mode.key" :command="mode.key" :disabled="mode.key === 'full'" :aria-label="`${mode.title}，${mode.detail}${approvalMode === mode.key ? '，已选中' : ''}`">
            <component :is="mode.icon" :size="18" :class="{ warning: mode.key === 'full' }" />
            <span class="modeCopy"><b :class="{ warning: mode.key === 'full' }">{{ mode.title }}</b><small>{{ mode.detail }}</small></span>
            <icon-check v-if="approvalMode === mode.key" :size="16" /><small v-else-if="mode.key === 'full'" class="locked"><icon-lock :size="12" />未开放</small>
          </el-dropdown-item>
        </el-dropdown-menu></template>
      </el-dropdown>
      <button type="button" class="model" disabled aria-label="选择模型：暂无可用模型">暂无可用模型 <icon-chevron-down :size="12" /></button>
      <button type="button" class="send" disabled aria-label="发送（暂无可用模型）"><icon-send-2 :size="16" /></button>
    </div>
    <slot />
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { IconAlertTriangle, IconCheck, IconChevronDown, IconCircleCheck, IconClock, IconLock, IconPaperclip, IconSend2, IconShieldCheck, IconX } from "@tabler/icons-vue";
import { ElMessage } from "element-plus";
import { getReadableFileMimeType, readableFileAccept } from "@toonflow/server/documentFormats";
import { uiSettings } from "@/stores/settings";
import cloudMotion from "./cloudMotion.vue";
import { approvalMode, sessionDraft } from "./draftSession";

const props = defineProps<{ directory?: string }>();
const draft = computed(() => sessionDraft(props.directory));
const input = ref<HTMLTextAreaElement>();
const fileInput = ref<HTMLInputElement>();
const modes = [
  { key: "ask", title: "请求批准", detail: "每次执行需要授权的操作前，都先询问我。", icon: IconCircleCheck },
  { key: "risk", title: "帮我批准", detail: "仅遇到风险操作时询问我。", icon: IconClock },
  { key: "full", title: "完全访问权限", detail: "内测不开放联网或任意文件访问。", icon: IconAlertTriangle },
] as const;
const modeName = computed(() => approvalMode.value === "ask" ? "请求批准" : "帮我批准");
function setMode(value: unknown) {
  if (value === "ask" || value === "risk") approvalMode.value = value;
}
function attach(event: Event) {
  const picker = event.target as HTMLInputElement;
  for (const file of Array.from(picker.files ?? [])) {
    if (!file.size || file.size > 100 * 1024 * 1024 || (!/^(image|video)\//.test(file.type) && !getReadableFileMimeType(file.name, file.type))) {
      ElMessage.warning(`无法添加「${file.name}」：请选择非空且不超过 100 MB 的图片、视频或支持的文档。`);
    } else draft.value.files.push(file);
  }
  picker.value = "";
}
function focus() { input.value?.focus(); }
function append(text: string) {
  draft.value.text += (draft.value.text ? "\n" : "") + text;
  focus();
}
defineExpose({ focus, append });
</script>
<style scoped lang="scss">
.draftComposer {
  position: relative; min-width: 0; border: 1px solid var(--el-border-color); border-radius: 16px; background: var(--el-bg-color); color: var(--el-text-color-primary);
  &:focus-within { border-color: var(--el-color-primary); }
  .homeMascot { position: absolute; bottom: 100%; inset-inline-end: 4px; width: 84px; height: 60px; pointer-events: none; }
  textarea { display: block; width: 100%; min-height: 86px; box-sizing: border-box; padding: 16px 18px 8px; border: 0; border-radius: 16px; outline: none; background: transparent; color: inherit; resize: vertical; max-height: 26vh; font: inherit; }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 6px; padding: 6px; background: transparent; color: inherit; cursor: pointer; font: inherit; }
  button:not(:disabled):hover { background: var(--el-fill-color-light); }
  button:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
  .actions,.attachments { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; padding: 6px 12px 10px; font-size: .85rem; }
  .attachments { max-height: 80px; overflow: auto; button { max-width: 100%; background: var(--el-fill-color-light); } span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
  .model { display: inline-flex; align-items: center; gap: 4px; margin-inline-start: auto; color: var(--el-text-color-secondary); cursor:not-allowed; }
  .send { background: var(--el-fill-color-light); color: var(--el-text-color-placeholder); cursor: not-allowed; }
}
</style>
<style lang="scss">
.el-popper.draftApprovalMenu { max-width: calc(100vw - 20px); background: var(--el-bg-color-overlay); border-color: var(--el-border-color-light);
  .el-dropdown-menu { padding: 5px; background: var(--el-bg-color-overlay); }
  .el-dropdown-menu__item { display: grid; grid-template-columns: 20px minmax(0,1fr) auto; align-items: start; gap: 10px; width: min(350px,calc(100vw - 42px)); box-sizing: border-box; border-radius: 6px; padding: 10px; color: var(--el-text-color-primary); line-height: 1.45; }
  .el-dropdown-menu__item:not(.is-disabled):focus { color: var(--el-text-color-primary); background: var(--el-fill-color-light); }
  .modeCopy { display: grid; gap: 3px; } small { color: var(--el-text-color-secondary); } .locked { display:inline-flex; align-items:center; gap:3px; } .warning { color: var(--el-color-warning); }
}
</style>
