<template>
  <div v-if="workbench" class="studioShell workbenchShell" :class="{ compact: collapsed, narrow }" @keydown.esc="closeNavigation">
    <workbenchWindowBar ref="windowBar" class="topBar" hasNavigation :navigationExpanded="narrow ? drawer : !collapsed" @toggleNavigation="toggleNavigation" />
    <button v-if="narrow && drawer" class="railBackdrop" aria-label="关闭导航" type="button" @click="closeNavigation" />
    <div v-show="!narrow || drawer" class="workbenchRail" :class="{ overlaid: narrow }" :inert="inert">
      <workbenchNav ref="workbenchNavigation" :active="active" :project="project" :compact="!narrow && collapsed" :shown="(!narrow || drawer) && !inert" @select="select" @create="create" @open="open" @search="openSearch" />
    </div>
    <div class="studioMain" :inert="inert || (narrow && drawer)"><slot /></div>
    <workbenchSearch v-model="searchVisible" @closed="restoreSearchFocus" @open="open" />
  </div>
  <div v-else class="studioShell" :class="{ compact: collapsed }" :inert="inert">
    <component :is="navigation"
      v-if="!narrow"
      :active="active"
      :reviewMode="reviewMode" :workspaceNav="workspaceNav"
      :project="project"
      :compact="collapsed"
      @toggle="collapsed = !collapsed"
      @select="select"
      @create="create" @open="open"
      @recent="emit('recent')" />
    <div v-else-if="workspaceNav && isShotDeskPage(active)" class="deskMobileNav"><button class="drawerTrigger" aria-label="工作区导航" :aria-expanded="drawer" @click="drawer=true">☰</button><nav aria-label="镜头工作页"><button v-for="(item,id) in shotDeskPages" :key="id" :aria-current="active===id?'page':undefined" @click="select(id)">{{item.label}}</button></nav></div>
    <div v-else-if="windowsInternalAlpha" class="mobileBar"><button v-if="workspaceNav" type="button" aria-label="返回首页" @click="select('home')">← 返回首页</button><button type="button" aria-label="导航" :aria-expanded="drawer" @click="drawer = true">☰　导航</button></div>
    <button v-else type="button" class="drawerTrigger" :aria-expanded="drawer" @click="drawer = true">☰　工作区导航</button>
    <el-drawer
      v-if="narrow"
      v-model="drawer"
      title="工作区导航"
      direction="ltr"
      size="min(250px, 85vw)"
      :withHeader="false"
      :bodyStyle="{ padding: 0 }">
      <component :is="navigation"
        drawer
        :active="active"
      :reviewMode="reviewMode" :workspaceNav="workspaceNav"
        :project="project"
        @toggle="drawer = false"
        @select="select"
        @create="create" @open="open"
        @recent="
          drawer = false;
          emit('recent');
        " />
    </el-drawer>
    <div class="studioMain"><slot /></div>
  </div>
</template>
<script lang="ts">
import { ref } from "vue";
const collapsed = ref(false);
</script>
<script setup lang="ts">
import { computed, nextTick, onUnmounted } from "vue";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import workbenchNav from "./workbenchNav.vue";
import workbenchSearch from "./workbenchSearch.vue";
import workbenchWindowBar from "./workbenchWindowBar.vue";
import type { Project } from "@/stores/workspace";
import { isShotDeskPage, shotDeskPages } from './shotDeskPages';
import studioNav from "./studioNav.vue";
const props = defineProps<{ active: string; project?: Project; workspaceNav?: boolean; reviewMode?: boolean; inert?: boolean }>();
const workbench = computed(() => windowsInternalAlpha && !props.reviewMode);
const navigation = studioNav;
const searchVisible = ref(false);
const workbenchNavigation = ref<InstanceType<typeof workbenchNav>>();
const windowBar = ref<InstanceType<typeof workbenchWindowBar>>();
function openSearch() {
  drawer.value = false;
  searchVisible.value = true;
}
function restoreSearchFocus() {
  if (narrow.value || props.inert) windowBar.value?.focusNavigation();
  else workbenchNavigation.value?.focusSearch();
}
function closeNavigation() {
  if (!narrow.value || !drawer.value) return;
  drawer.value = false;
  void nextTick(() => windowBar.value?.focusNavigation());
}
function toggleNavigation() {
  if (narrow.value) {
    if (drawer.value) closeNavigation();
    else {
      drawer.value = true;
      void nextTick(() => workbenchNavigation.value?.focusSearch());
    }
  } else collapsed.value = !collapsed.value;
}
const emit = defineEmits<{ select: [section: string]; recent: []; open: [project: Project]; create: [] }>();
function open(project: Project) { drawer.value = false; emit('open', project); }
function create() { drawer.value = false; emit('create'); }
const media = matchMedia("(max-width:760px)"),
  narrow = ref(media.matches),
  drawer = ref(false);
function resize() {
  narrow.value = media.matches;
  drawer.value = false;
}
media.addEventListener("change", resize);
onUnmounted(() => media.removeEventListener("change", resize));
function select(section: string) {
  drawer.value = false;
  emit("select", section);
}
</script>
<style scoped lang="scss">
.studioShell {
  display: grid;
  grid-template-columns: 212px minmax(0, 1fr);
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  &.compact {
    grid-template-columns: 65px minmax(0, 1fr);
  }
  &.workbenchShell {
    --workbenchTitleHeight:32px;
    grid-template-columns:256px minmax(0, 1fr);
    grid-template-rows:var(--workbenchTitleHeight) minmax(0, 1fr);
    position:relative;
    &.compact { grid-template-columns:56px minmax(0, 1fr); }
    .topBar { grid-area:1 / 1 / 2 / -1; }
    .workbenchRail { grid-area:2 / 1; min-height:0; min-width:0; border-inline-end:1px solid var(--el-border-color-lighter); }
    .studioMain { grid-area:2 / 2; }
    &.narrow {
      grid-template-columns:minmax(0, 1fr);
      .studioMain { grid-area:2 / 1; }
      .railBackdrop { position:absolute; inset:var(--workbenchTitleHeight) 0 0; border:0; background:#0003; z-index:12; }
      .workbenchRail.overlaid { position:absolute; z-index:13; inset:var(--workbenchTitleHeight) auto 0 0; width:min(256px, 85%); box-shadow:var(--el-box-shadow); }
    }
  }
  .studioMain {
    height: 100%;
    min-height: 0;
    min-width: 0;
    position: relative;
    overflow: hidden;
  }
  .deskMobileNav {display:flex;align-items:stretch;background:var(--el-bg-color);border-bottom:1px solid var(--el-border-color);nav{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));}nav button{padding:9px 0;color:var(--el-text-color-regular);background:transparent;border:0;font:inherit;font-size:.82rem;cursor:pointer;}nav button[aria-current=page]{box-shadow:inset 0 -2px var(--el-color-primary);color:var(--el-text-color-primary);font-weight:650;}}
  .mobileBar { display:flex; align-items:center; gap:8px; background:var(--el-fill-color-light); padding:3px 8px; button { padding:8px; border:0; border-radius:6px; background:transparent; color:var(--el-text-color-primary); font:inherit; cursor:pointer; } }
  .drawerTrigger {
    background: #222527;
    color: white;
    padding: 10px;
    text-align: start;
    border: 0;
    cursor: pointer;
  }
  @media (max-width: 760px) {
    &,
    &.compact {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
    }
  }
}
</style>
