<template>
  <section class="projectChat" @keydown.esc.stop="emit('close')">
    <agent ref="agentView" v-model="open" class="projectAgent" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import agent from "@/components/agent/index.vue";
import type { Project } from "@/stores/workspace";

const props = defineProps<{ project: Project; visible: boolean }>();
const emit = defineEmits<{ close: [] }>();
const agentView = ref<InstanceType<typeof agent>>();
const open = computed({
  get: () => props.visible,
  set: value => { if (!value) emit("close"); },
});
// 项目内容视图的下一步引导只把建议写入输入框草稿，不自动发送。
defineExpose({
  fillPrompt: (prompt: string) => agentView.value?.fillPrompt(prompt) ?? Promise.resolve(false),
  /** M5-WP4：离开工作区前的确认需要知道是否有生成正在进行。 */
  isGenerating: () => agentView.value?.isGenerating?.() ?? false,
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
