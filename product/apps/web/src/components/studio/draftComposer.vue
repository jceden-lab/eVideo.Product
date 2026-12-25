<template>
  <div class="draftComposer">
    <cloudMotion v-if="!directory && uiSettings.showHomeMascot" class="homeMascot" mascot label="云芽" />
    <textarea ref="input" v-model="draft.text" :aria-label="directory ? '项目对话草稿' : 'AI 创作草稿'" :placeholder="directory ? '输入项目想法…' : '描述你想创作的内容…'" />
    <div v-if="draft.files.length" class="attachments" aria-label="草稿附件">
      <button v-for="(file, index) in draft.files" :key="index" type="button" :aria-label="`移除附件：${file.name}`" :title="file.name" @click="draft.files.splice(index, 1)"><span>{{ file.name }}</span><icon-x :size="13" /></button>
    </div>
    <div class="actions">
      <input ref="fileInput" type="file" multiple :accept="`image/*,video/*,${readableFileAccept}`" hidden @change="attach" />
      <button type="button" aria-label="添加附件" title="添加附件" @click="fileInput?.click()"><icon-paperclip :size="18" /></button>
      <modelPopover v-model="selectedModel" v-model:reasoningEffort="reasoningEffort" class="model" :data-tour="directory ? undefined : 'home-model'" :active="active" :disabled="disabled" />
      <button type="button" class="send" :disabled="!canSend" :aria-label="canSend ? '发送' : '请输入内容并选择模型'" @click="submit"><icon-send-2 :size="16" /></button>
    </div>
    <slot />
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { IconPaperclip, IconSend2, IconX } from "@tabler/icons-vue";
import { ElMessage } from "element-plus";
import { getReadableFileMimeType, readableFileAccept } from "@toonflow/server/documentFormats";
import { uiSettings } from "@/stores/settings";
import cloudMotion from "./cloudMotion.vue";
import { sessionDraft } from "./draftSession";
import modelPopover from "@/components/modelPopover.vue";
import type { AgentAttachment } from "@/components/agent/types";

const props = withDefaults(defineProps<{ directory?: string; active?: boolean; disabled?: boolean }>(), { active: true, disabled: false });
const emit = defineEmits<{ submit: [request: { prompt: string; attachments: AgentAttachment[]; model: string; reasoningEffort: string }] }>();
const draft = computed(() => sessionDraft(props.directory));
const input = ref<HTMLTextAreaElement>();
const fileInput = ref<HTMLInputElement>();
const selectedModel = ref("");
const reasoningEffort = ref("");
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
const canSend = computed(() => !props.disabled && !!selectedModel.value && (!!draft.value.text.trim() || draft.value.files.length > 0));
function submit() {
  if (!canSend.value) return;
  emit("submit", {
    prompt: draft.value.text.trim(),
    attachments: draft.value.files.map(file => ({
      name: file.name,
      path: "",
      mimeType: getReadableFileMimeType(file.name, file.type) ?? file.type.split(";")[0]!.trim().toLowerCase(),
      file,
    })),
    model: selectedModel.value,
    reasoningEffort: reasoningEffort.value,
  });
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
  .model { margin-inline-start: auto; color: var(--el-text-color-secondary); }
  .send { background: var(--el-fill-color-light); &:disabled { color: var(--el-text-color-placeholder); cursor: not-allowed; } }
}
</style>
