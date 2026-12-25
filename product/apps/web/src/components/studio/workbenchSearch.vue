<template>
  <el-dialog v-model="visible" class="workbenchSearch" modalClass="workbenchSearchBackdrop" title="搜索会话和项目" width="min(430px, calc(100vw - 30px))"
    top="min(19vh, 156px)" :showClose="false" appendToBody @opened="focusInput" @closed="emit('closed')">
    <div class="searchInput">
      <icon-search :size="17" />
      <input ref="input" v-model="query" type="text" placeholder="搜索会话和项目" aria-label="搜索会话和项目" role="combobox"
        aria-autocomplete="list" :aria-expanded="results.length > 0" :aria-controls="listId"
        :aria-activedescendant="results[selected] ? resultId(selected) : undefined" @keydown="onKeydown" />
    </div>
    <ul :id="listId" ref="resultList" class="resultList" role="listbox" aria-label="搜索结果" v-show="results.length">
      <li v-for="(result, index) in results" :id="resultId(index)" :key="result.key" :aria-selected="selected === index" role="option"
        @mouseenter="selected = index" @mousedown.prevent @click="openResult(result.project)">
        <component :is="result.kind === 'project' ? IconFolder : IconMessageCircle" :size="16" />
        <span><strong>{{ result.name }}</strong><small>{{ result.kind === 'project' ? '项目' : `会话 · ${result.project.name}` }}</small></span>
      </li>
    </ul>
    <p v-if="loading || !results.length" class="searchStatus" role="status">{{ loading ? '正在读取本机会话…' : term ? '没有找到相关内容' : '输入项目名或会话标题' }}</p>
    <p v-if="partial" class="searchStatus partial" role="status">部分会话标题无法读取，项目仍可搜索。</p>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, useId, watch } from 'vue';
import axios from 'axios';
import { IconFolder, IconMessageCircle, IconSearch } from '@tabler/icons-vue';
import type { AgentHistory } from '@/components/agent/types';
import { useWorkspaceStore, type Project } from '@/stores/workspace';

type SearchResult = { key: string; kind: 'project' | 'session'; name: string; project: Project };
const visible = defineModel<boolean>({ required: true });
const emit = defineEmits<{ open: [project: Project]; closed: [] }>();
const workspace = useWorkspaceStore();
const input = ref<HTMLInputElement>();
const resultList = ref<HTMLUListElement>();
const listId = useId();
const resultId = (index: number) => `${listId}-${index}`;
const query = ref('');
const selected = ref(0);
const loading = ref(false);
const partial = ref(false);
const history = shallowRef(new Map<string, AgentHistory[]>());
let requests: AbortController | undefined;
const projects = computed(() => [...workspace.projectList].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt));
const term = computed(() => query.value.trim().toLocaleLowerCase());
const matches = (title: string) => title.toLocaleLowerCase().includes(term.value);
const results = computed<SearchResult[]>(() => {
  if (!term.value) return [];
  const projectMatches: SearchResult[] = [];
  const sessionMatches: SearchResult[] = [];
  for (const project of projects.value) {
    if (matches(project.name)) projectMatches.push({ key: `p:${project.directory}`, kind: 'project', name: project.name, project });
    for (const session of history.value.get(project.directory) ?? []) {
      if (session.name && matches(session.name)) sessionMatches.push({ key: `s:${project.directory}:${session.file}`, kind: 'session', name: session.name, project });
    }
  }
  return [...projectMatches, ...sessionMatches];
});

watch(visible, value => {
  if (value) return;
  requests?.abort();
  requests = undefined;
  query.value = '';
  history.value = new Map();
  loading.value = partial.value = false;
});
watch(term, value => {
  selected.value = 0;
  if (value && visible.value && !requests) void readTitles();
});
watch(results, value => { if (selected.value >= value.length) selected.value = 0; });
onScopeDispose(() => requests?.abort());

async function readTitles() {
  const request = new AbortController();
  requests = request;
  const queue = [...projects.value];
  if (!queue.length) return;
  loading.value = true;
  async function readNext() {
    while (queue.length && !request.signal.aborted) {
      const project = queue.shift()!;
      try {
        const { data } = await axios.get<{ code: number; data: AgentHistory[] }>('/api/agent/list', {
          params: { directory: project.directory }, headers: { 'x-toonflow-workspace': '1' }, signal: request.signal,
        });
        if (data.code !== 200 || !Array.isArray(data.data)) throw new Error('会话列表不可用');
        if (!request.signal.aborted) history.value = new Map(history.value).set(project.directory, data.data);
      } catch {
        if (!request.signal.aborted) partial.value = true;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, readNext));
  if (!request.signal.aborted) loading.value = false;
}
function focusInput() { void nextTick(() => input.value?.focus()); }
function openResult(project: Project) {
  if (!visible.value) return;
  visible.value = false;
  emit('open', project);
}
function onKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229 || !results.value.length) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    openResult(results.value[selected.value]!.project);
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    selected.value = (selected.value + results.value.length + (event.key === 'ArrowDown' ? 1 : -1)) % results.value.length;
    resultList.value?.children[selected.value]?.scrollIntoView({ block: 'nearest' });
  }
}
</script>

<style lang="scss">
.workbenchSearchBackdrop { backdrop-filter:blur(4px); background:color-mix(in srgb, #000 10%, transparent); }
.workbenchSearch.el-dialog {
  --el-dialog-padding-primary:0px; border-radius:15px; border:1px solid var(--el-border-color); overflow:hidden;
  .el-dialog__header { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  .searchInput { display:flex; align-items:center; gap:8px; padding:0 12px; border-bottom:1px solid var(--el-border-color-lighter); color:var(--el-text-color-secondary); }
  input { font:inherit; color:var(--el-text-color-primary); width:100%; min-height:46px; border:0; outline:0; background:transparent; }
  .searchInput:focus-within { box-shadow:inset 0 -1px var(--el-text-color-secondary); }
  .resultList { padding:5px; margin:0; max-height: min(45dvh, 380px); overflow:auto; list-style:none; }
  .resultList li { display:flex; align-items:center; gap:9px; padding:7px 8px; border-radius:6px; cursor:pointer; }
  .resultList li[aria-selected=true] { background:var(--workbenchSubtle, var(--el-fill-color)); }
  .resultList li svg { flex:none; }
  .resultList li span { display:grid; gap:2px; min-width:0; }
  .resultList strong,.resultList small { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
  .resultList strong { font-weight:550; color:var(--el-text-color-primary); }
  .resultList small,.partial { font-size:12px; }
  .searchStatus { margin:0; padding:16px; text-align:center; color:var(--el-text-color-secondary); }
  .searchStatus.partial { padding:7px 12px; }
}
</style>
