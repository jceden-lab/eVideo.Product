<template>
  <header class="workbenchWindowBar" aria-label="窗口顶栏">
    <img :src="logo" alt="eVideo" width="19" height="19" />
    <button v-if="hasNavigation" ref="navigationButton" type="button" class="navigationButton" :title="navigationLabel" :aria-label="navigationLabel"
      :aria-expanded="navigationExpanded" @click="emit('toggleNavigation')"><icon-layout-sidebar :size="17" /></button>
    <div class="windowDrag" aria-hidden="true" @pointerdown="startDrag" />
    <div v-if="evideoWindow" class="windowControls">
      <button type="button" title="最小化" aria-label="最小化" @click="send('minimize')"><icon-minus :size="15" /></button>
      <button type="button" :title="maximized ? '还原' : '最大化'" :aria-label="maximized ? '还原' : '最大化'" @click="send('toggleMaximize')">
        <icon-squares v-if="maximized" :size="13" /><icon-square v-else :size="13" />
      </button>
      <button class="closeButton" type="button" title="关闭窗口" aria-label="关闭窗口" @click="send('close')"><icon-x :size="16" /></button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { IconLayoutSidebar, IconMinus, IconSquare, IconSquares, IconX } from '@tabler/icons-vue';
import logo from '@toonflow/assets/evideoLogo.svg';
import { evideoWindow, type WindowAction } from '@/lib/workbenchWindow';

const props = defineProps<{ hasNavigation?: boolean; navigationExpanded?: boolean }>();
const emit = defineEmits<{ toggleNavigation: [] }>();
const navigationButton = ref<HTMLButtonElement>();
const navigationLabel = computed(() => props.navigationExpanded ? '收起侧栏' : '展开侧栏');
const maximized = ref(false);
function send(action: WindowAction) { evideoWindow?.action(action); }
function startDrag(event: PointerEvent) {
  if (!evideoWindow || !event.isTrusted || !event.isPrimary || event.button !== 0 || event.pointerType !== 'mouse') return;
  event.preventDefault();
  send('drag');
}
function changeWindowState(event: Event) {
  const detail = (event as CustomEvent<unknown>).detail;
  if (typeof detail === 'boolean') maximized.value = detail;
}
onMounted(() => {
  if (!evideoWindow) return;
  window.addEventListener('evideo:windowMaximized', changeWindowState);
  send('readState');
});
onUnmounted(() => window.removeEventListener('evideo:windowMaximized', changeWindowState));
defineExpose({ focusNavigation: () => navigationButton.value?.focus({ preventScroll: true }) });
</script>

<style scoped lang="scss">
.workbenchWindowBar {
  display:flex; align-items:center; gap:4px; height:var(--workbenchTitleHeight, 32px); padding-inline-start:9px; user-select:none;
  background:var(--workbenchSidebar, var(--panelBackground, var(--el-fill-color-light))); color:var(--el-text-color-primary);
  img { flex:none; }
  .navigationButton { width:32px; height:28px; border-radius:5px; }
  .windowDrag { align-self:stretch; flex:1; min-width:0; }
  .windowControls { display:flex; align-self:stretch; flex:none; button { width:44px; height:100%; } }
  button { display:grid; place-items:center; background:none; border:0; color:inherit; cursor:pointer; padding:0; }
  button:hover { background:var(--el-fill-color); }
  button:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-2px; }
  .closeButton:hover { background:#c42b1c; color:#fff; }
}
</style>
