<template>
  <div class="navContents" :class="{ compact }">
    <header>
      <img :src="compact ? cloud : signature" alt="eVideo" />
      <button
        type="button"
        :title="compact ? '展开侧栏' : '收起侧栏'"
        :aria-label="compact ? '展开侧栏' : '收起侧栏'"
        :aria-expanded="!compact"
        @click="emit('toggle')">
        <icon-layout-sidebar :size="17" />
      </button>
    </header>
    <nav aria-label="创作区主导航">
      <small>
        工作区
        <i>WORKSPACE</i>
      </small>
      <button
        v-for="item in entries"
        :key="item.id"
        :title="item.label"
        :aria-label="item.label"
        :aria-current="active === item.id ? 'page' : undefined"
        @click="emit('select', item.id)">
        <component :is="item.icon" :size="18" />
        <span>{{ item.label }}</span>
      </button>
      <button title="更多工具" aria-label="更多工具" :aria-expanded="more" @click="more = !more">
        <icon-dots :size="18" />
        <span>更多工具</span>
      </button>
      <template v-if="more">
        <button
          v-for="item in tools"
          :key="item.id"
          :title="item.label"
          :aria-label="item.label"
          :aria-current="active === item.id ? 'page' : undefined"
          @click="emit('select', item.id)">
          <component :is="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </button>
      </template>
      <small>
        创作实验室
        <i>LAB</i>
      </small>
      <button
        aria-label="功能预览 · 示例数据"
        title="功能预览 · 示例数据"
        :aria-current="active === 'preview' ? 'page' : undefined"
        @click="emit('select', 'preview')">
        <icon-flask :size="18" />
        <span>功能预览</span>
        <em>示例数据</em>
      </button>
      <small>
        最近项目
        <i>RECENT</i>
      </small>
      <button
        v-if="project"
        :title="project.name"
        :aria-label="'打开项目 ' + project.name"
        :aria-current="active === 'canvas' ? 'page' : undefined"
        @click="emit('recent')">
        <icon-folders :size="18" />
        <span>{{ project.name }}</span>
      </button>
      <p v-else>暂无最近项目</p>
    </nav>
    <footer>
      <button title="设置" aria-label="设置" @click="emit('select', 'settings')">
        <icon-settings :size="16" />
        <span>设置</span>
      </button>
      <button title="关于 eVideo" aria-label="关于 eVideo" @click="emit('select', 'about')">
        <icon-info-circle :size="16" />
        <span>关于 eVideo</span>
      </button>
      <small>●　 本地工作区</small>
    </footer>
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import {
  IconHome,
  IconFolder,
  IconFolders,
  IconLibraryPhoto,
  IconDots,
  IconFlask,
  IconCube,
  IconCompass,
  IconLayoutSidebar,
  IconInfoCircle,
  IconSettings,
} from "@tabler/icons-vue";
import cloud from "@toonflow/assets/evideoLogo.svg";
import signature from "@toonflow/assets/evideoWordmarkDark.svg";
import { currentUser } from "@/stores/multiTenant";
import type { Project } from "@/stores/workspace";
const props = defineProps<{ active: string; project?: Project; compact?: boolean }>();
const emit = defineEmits<{ select: [section: string]; recent: []; toggle: [] }>();
const entries = computed(() => [
  { id: "home", label: "创作首页", icon: IconHome },
  { id: "projects", label: "项目", icon: IconFolder },
  ...(currentUser.value?.role === "user" ? [] : [{ id: "assets", label: "素材库", icon: IconLibraryPhoto }]),
]);
const tools = [
  { id: "explore", label: "探索", icon: IconCompass },
  { id: "trumanMap", label: "白模预演", icon: IconCube },
];
const more = ref(tools.some((item) => item.id === props.active));
</script>
<style scoped lang="scss">
.navContents {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: auto;
  background: #222527;
  color: #eceee9;
  padding: 0 12px;
  font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
  header {
    min-height: 74px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #414443;
    img {
      width: 124px;
      max-width: 75%;
    }
    button {
      width: auto;
      padding: 6px;
    }
  }
  button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    color: inherit;
    background: transparent;
    border: 0;
    border-radius: 5px;
    cursor: pointer;
    min-height: 38px;
    text-align: start;
    padding: 8px 11px;
    font: inherit;
    font-size: 14px;
    svg {
      flex-shrink: 0;
    }
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    em {
      margin-inline-start: auto;
      font: 10px sans-serif;
      color: #d8d7d3;
      border: 1px solid #595b59;
      white-space: nowrap;
      border-radius: 3px;
      padding: 2px;
    }
    &:hover,
    &:focus-visible {
      background: #383c3b;
    }
    &[aria-current="page"] {
      background: #493034;
      color: #fff;
      box-shadow: inset 3px 0 #ef626c;
    }
  }
  small {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 20px 8px 7px;
    font-size: 11px;
    color: #c3c7bf;
    i {
      font: 9px monospace;
      letter-spacing: 0.12em;
    }
  }
  nav > small:not(:first-child) {
    border-top: 1px solid #414443;
    padding-top: 17px;
  }
  nav > p {
    font-size: 12px;
    color: #b4b8b0;
    padding-left: 10px;
  }
  footer {
    margin-top: auto;
    padding: 15px 0;
    button {
      font-size: 12px;
    }
    small {
      border-top: 1px solid #414443;
      padding-top: 12px;
    }
  }
  &.compact {
    padding: 0 6px;
    header {
      flex-direction: column;
      justify-content: center;
      img {
        width: 36px;
      }
      button {
        min-height: 22px;
      }
    }
    button {
      justify-content: center;
    }
    small,
    button span,
    button em,
    p {
      display: none;
    }
    nav {
      padding-top: 14px;
    }
  }
}
</style>
