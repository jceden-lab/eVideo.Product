<template>
  <section class="projectChat" @keydown.esc.stop="emit('close')">
    <header class="agentMenu"><icon-message-circle :size="18" /><b>AI 对话</b>
      <el-dropdown trigger="click" :showArrow="false" @visible-change="open => open && readHistory()" @command="readSession">
        <button type="button" title="历史对话" aria-label="历史对话"><icon-history :size="17" /></button>
        <template #dropdown><el-dropdown-menu><el-dropdown-item v-if="!history.length" disabled>{{ historyLabel }}</el-dropdown-item><el-dropdown-item v-for="item in history" :key="item.file" :command="item.file">{{ item.name }}</el-dropdown-item></el-dropdown-menu></template>
      </el-dropdown>
      <slot /><button type="button" title="关闭对话" aria-label="关闭对话" @click="emit('close')"><icon-x :size="17" /></button>
    </header>
    <div class="scope"><icon-folder :size="15" />{{ project.name }}</div>
    <div v-if="messages.length" class="messages"><article v-for="message in messages" :key="message.id"><b>{{ message.role === 'user' ? '我' : 'AI' }}</b><p>{{ message.content || message.parts?.filter(part => part.type === 'text').map(part => part.content).join('') }}</p></article></div>
    <div v-else class="empty"><icon-message-circle :size="27" /><span>暂无消息</span></div>
    <draftComposer ref="composer" :directory="project.directory" />
  </section>
</template>
<script setup lang="ts">
import { onScopeDispose, ref, shallowRef, watch } from "vue";
import axios from "axios";
import { ElMessage } from "element-plus";
import { IconFolder, IconHistory, IconMessageCircle, IconX } from "@tabler/icons-vue";
import type { Project } from "@/stores/workspace";
import type { AgentHistory, AgentMessage, AgentConversation } from "@/components/agent/types";
import draftComposer from "./draftComposer.vue";
const props = defineProps<{ project: Project; visible: boolean }>();
const emit = defineEmits<{ close: [] }>();
const composer = ref<InstanceType<typeof draftComposer>>();
const history = shallowRef<AgentHistory[]>([]);
const messages = shallowRef<AgentMessage[]>([]);
const historyLabel = ref('暂无历史对话');
const lifetime = new AbortController();
onScopeDispose(() => lifetime.abort());
let selectedFile = '';
async function readHistory() {
  historyLabel.value = '正在读取…';
  try {
    const { data } = await axios.get<{ code:number; data:AgentHistory[] }>('/api/agent/list', { params:{ directory:props.project.directory }, headers:{ 'x-toonflow-workspace':'1' }, signal:lifetime.signal });
    if (data.code !== 200) throw new Error();
    history.value = data.data;
    historyLabel.value = '暂无历史对话';
  } catch { if (!lifetime.signal.aborted) { history.value = []; historyLabel.value = '无法读取历史对话'; } }
}
async function readSession(file: string) {
  if (!history.value.some(item => item.file === file)) return;
  selectedFile = file;
  try {
    const { data } = await axios.get<{ code:number; data:AgentConversation }>('/api/agent/get', { params:{ directory:props.project.directory, sessionFile:file }, headers:{ 'x-toonflow-workspace':'1' }, signal:lifetime.signal });
    if (data.code !== 200) throw new Error();
    if (selectedFile === file) messages.value = data.data.messages;
  } catch { if (!lifetime.signal.aborted && selectedFile === file) ElMessage.error('无法打开历史对话'); }
}
watch(() => props.visible, visible => { if (visible) composer.value?.focus(); }, { flush:'post' });
</script>
<style scoped lang="scss">
.projectChat { display:flex; flex-direction:column; height:100%; min-width:0; padding:0 12px 12px; box-sizing:border-box; border-radius:inherit; background:var(--el-bg-color-overlay); color:var(--el-text-color-primary);
  .agentMenu,.scope { display:flex; align-items:center; gap:8px; } .agentMenu { min-height:48px; border-bottom:1px solid var(--el-border-color-lighter); b {margin-inline-end:auto;} }
  button,:slotted(button) { display:grid; place-items:center; border:0; background:transparent; color:inherit; cursor:pointer; padding:6px; border-radius:6px; &:hover {background:var(--el-fill-color);} }
  .scope,.empty {color:var(--el-text-color-secondary);font-size:.84rem;} .scope {padding:12px 0;overflow-wrap:anywhere;} .empty { display:grid; justify-items:center; align-content:center; gap:10px;flex:1;min-height:0; }
  .messages { flex:1;min-height:0;overflow:auto;article{margin-block:8px;} p {white-space:pre-wrap;overflow-wrap:anywhere;} }
  :deep(.draftComposer) { flex:none; max-height:65%; overflow:auto; } :deep(textarea) { min-height:58px; }
}
</style>
