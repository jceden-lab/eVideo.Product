<template>
  <teleport to="body">
    <div v-if="visible" class="loadingPage" role="status">
      <cloudMotion card label="" />
      <span>正在打开项目…</span>
    </div>
  </teleport>
</template>
<script setup lang="ts">
import { watch } from "vue";
import cloudMotion from "./studio/cloudMotion.vue";
const props = defineProps<{ active: boolean }>();
const visible = defineModel<boolean>("visible", { default: false });
const drawn = defineModel<boolean>("drawn", { default: false });
// ACT: 首帧随组件绘制，项目打开不依赖 SVG 动画结束事件（系统减少动态时亦然）。
watch(
  () => props.active,
  (active) => {
    visible.value = active;
    if (active) drawn.value = true;
  },
  { immediate: true },
);
</script>
<style scoped lang="scss">
.loadingPage {
  position: fixed;
  inset: 0;
  html.evideoCustomCaption & { top:32px; }
  z-index: 1100;
  background: var(--el-bg-color);
  color: var(--el-text-color-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  font-size: 13px;
  .cloudMotion {
    width: 145px;
    height: 108px;
  }
}
</style>
