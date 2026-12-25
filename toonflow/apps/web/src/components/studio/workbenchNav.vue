<template>
  <aside class="workbenchNav" :class="{ compact }" aria-label="侧栏">
    <header class="navigationHeader">
      <div v-if="!compact" class="identity"><strong>{{ productName }}</strong><small>v{{ version }}</small></div>
      <button ref="searchButton" type="button" title="搜索会话和项目" aria-label="搜索会话和项目" aria-haspopup="dialog" @click="emit('search')"><icon-search /></button>
    </header>
    <div class="navigationBody">
      <nav aria-label="主要功能">
        <button v-for="item in entries" :key="item.id" type="button" :title="item.label" :aria-label="item.label" :aria-current="active === item.id ? 'page' : undefined" @click="emit('select', item.id)">
          <component :is="item.icon" /><span>{{ item.label }}</span>
        </button>
      </nav>
      <div class="recentTitle">
        <button type="button" :aria-expanded="expanded" :aria-label="`最近项目 (${projects.length})`" :title="`最近项目 (${projects.length})`" @click="expanded = !expanded">
          <span>最近项目 ({{ projects.length }})</span><component :is="expanded ? IconChevronDown : IconChevronRight" />
        </button>
        <button type="button" aria-label="新建项目" title="新建项目" @click="emit('create')"><icon-plus /></button>
      </div>
      <div v-if="expanded" class="projectList">
        <button v-for="item in projects" :key="item.directory" type="button" :title="item.name" :aria-label="`打开项目：${item.name}`"
          :aria-current="item.directory === project?.directory ? 'page' : undefined" @click="emit('open', item)">
          <icon-folder /><span>{{ item.name }}</span>
        </button>
      </div>
    </div>
    <footer><workbenchUserCard :compact="compact" :shown="shown" @settings="emit('select', 'settings')" /></footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { translate } from "@toonflow/i18n/vue";
import { IconChevronDown, IconChevronRight, IconFolder, IconHome, IconLibraryPhoto, IconPlus, IconSearch } from '@tabler/icons-vue';
import { currentUser } from '@/stores/multiTenant';
import { useWorkspaceStore, type Project } from '@/stores/workspace';
import workbenchUserCard from './workbenchUserCard.vue';
import { productDisplayName } from "@/lib/productIdentity";

defineProps<{ active: string; project?: Project; compact?: boolean; shown?: boolean }>();
const emit = defineEmits<{ select: [section: string]; open: [project: Project]; create: []; search: [] }>();
const workspace = useWorkspaceStore();
const productName = productDisplayName();
const projectOrder = ref<string[]>([]);
const projectsByDirectory = computed(() => new Map(workspace.projectList.map(project => [project.directory, project])));
watch(projectsByDirectory, projects => {
  const previous = new Set(projectOrder.value);
  const added = [...projects.values()].filter(project => !previous.has(project.directory));
  added.sort((first, second) => second.lastOpenedAt - first.lastOpenedAt);
  // Reopening updates project metadata, but must not move the sidebar items under the pointer.
  projectOrder.value = [...added.map(project => project.directory), ...projectOrder.value.filter(directory => projects.has(directory))];
}, { immediate: true });
const projects = computed(() => projectOrder.value.flatMap(directory => {
  const project = projectsByDirectory.value.get(directory);
  return project ? [project] : [];
}));
const entries = computed(() => [
  { id: 'home', label: translate('首页'), icon: IconHome }, { id: 'projects', label: translate('项目'), icon: IconFolder },
  ...(currentUser.value?.role === 'user' ? [] : [{ id: 'assets', label: translate('素材'), icon: IconLibraryPhoto }]),
]);
const version = import.meta.env.appVersion;
const expanded = ref(true);
const searchButton = ref<HTMLButtonElement>();
defineExpose({ focusSearch: () => searchButton.value?.focus({ preventScroll: true }) });
</script>

<style scoped lang="scss">
.workbenchNav {
  display:flex; flex-direction:column; min-height:0; height:100%; overflow:hidden; box-sizing:border-box; padding:6px 8px 8px;
  color:var(--el-text-color-primary); background:var(--workbenchSidebar, var(--panelBackground, var(--el-fill-color-light)));
  .navigationHeader,.identity,.recentTitle,button { display:flex; align-items:center; gap:8px; }
  .navigationHeader { min-height:34px; margin-bottom:5px; }
  .identity { flex:1; min-width:0; strong { font-size:18px; font-weight:650; } small { font-size:12px; color:var(--el-text-color-secondary); } }
  button { min-height:34px; border:0; border-radius:7px; padding:6px 8px; color:inherit; background:transparent; font:inherit; text-align:start; cursor:pointer; }
  button:hover,button[aria-current=page] { background:var(--workbenchSubtle, var(--el-fill-color)); }
  button[aria-current=page] { font-weight:600; }
  button:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-2px; }
  svg { width:17px; height:17px; flex:none; }
  button span { min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
  .navigationBody { flex:1; min-height:0; overflow:auto; }
  nav,.projectList { display:grid; gap:2px; }
  .recentTitle { margin-top:14px; font-size:12px; font-weight:600; button:first-child { flex:1; justify-content:space-between; } }
  .projectList { padding-inline-start:4px; }
  footer { margin-top:6px; }
  &.compact {
    padding-inline:5px;
    .navigationHeader, button { justify-content:center; }
    button span { display:none; }
    .recentTitle { flex-direction:column; }
    .projectList { padding-inline-start:0; }
  }
}
</style>
