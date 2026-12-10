<template>
  <section class="projectChat" @keydown.esc.stop="emit('close')">
    <agent v-model="open" class="projectAgent" />
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import agent from "@/components/agent/index.vue";
import type { Project } from "@/stores/workspace";

const props = defineProps<{ project: Project; visible: boolean }>();
const emit = defineEmits<{ close: [] }>();
const open = computed({
  get: () => props.visible,
  set: value => { if (!value) emit("close"); },
});
</script>

<style scoped lang="scss">
.projectChat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  padding: 0 12px 12px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--el-bg-color-overlay);
  color: var(--el-text-color-primary);

  .projectAgent {
    flex: 1;
    min-height: 0;
  }
}
</style>
