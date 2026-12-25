<template>
  <div v-if="!windowsInternalAlpha" class="canvasEmpty">
    <div class="emptyHint">
      <icon-click :size="24" aria-hidden="true" />
      <span>双击画布 自由生成节点</span>
    </div>
    <div class="emptyActions">
      <button
        v-for="item in actions"
        :key="item.type"
        class="emptyAction"
        type="button"
        :disabled="!availableNodes.some(node => node.type === item.type)"
        @pointerdown.stop
        @dblclick.stop
        @click.stop="emit('create', item.type)">
        <span class="actionIcon"><component :is="getNodeIcon(item.type) ?? IconBox" :size="22" aria-hidden="true" /></span>
        <span>{{ item.label }}</span>
      </button>
    </div>
  </div>
  <div v-else class="canvasEmpty canvasBoundary" role="note" aria-label="画布说明">
    <div class="boundaryHint">
      <icon-info-circle :size="20" aria-hidden="true" />
      <div><strong>当前画布暂无内容</strong><span>通过 AI 创作生成的内容保存在当前项目中，不会自动添加到画布。</span></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IconBox, IconClick, IconInfoCircle } from "@tabler/icons-vue";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { getNodeIcon } from "../loadNodeComponent";

defineProps<{ availableNodes: { type: string }[] }>();
const emit = defineEmits<{ create: [type: string] }>();
const actions = [
  { type: "remote-imageGenerationNode", label: "图片生成" },
  { type: "remote-videoGenerationNode", label: "视频生成" },
  { type: "remote-audioGenerationNode", label: "音频生成" },
];
</script>

<style scoped lang="scss">
.canvasEmpty {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 32px;
  padding: 24px;
  pointer-events: none;
  user-select: none;

  .emptyHint {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--el-text-color-secondary);
    font-size: 14px;
    font-weight: 500;
  }

  .emptyActions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    max-width: 100%;

    .emptyAction {
      display: flex;
      align-items: center;
      gap: 16px;
      width: 200px;
      max-width: 100%;
      min-height: 56px;
      padding: 6px 8px;
      border: 1px solid var(--el-border-color-light);
      border-radius: 16px;
      background: var(--el-fill-color-light);
      color: var(--el-text-color-primary);
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      pointer-events: auto;
      transition: background-color 0.15s, border-color 0.15s;

      &:hover:not(:disabled) {
        background: var(--el-fill-color);
        border-color: var(--el-border-color-darker);
      }

      &:focus-visible {
        outline: 2px solid var(--el-color-primary);
        outline-offset: 3px;
      }

      &:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      .actionIcon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 40px;
        height: 40px;
        border-radius: 12px;
        background: var(--el-fill-color-darker);
      }
    }
  }

  &.canvasBoundary .boundaryHint {
    display: flex;
    align-items: center;
    gap: 10px;
    box-sizing: border-box;
    max-width: min(100%, 460px);
    padding: 12px 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 14px;
    background: color-mix(in srgb, var(--el-bg-color-overlay) 82%, transparent);
    color: var(--el-text-color-secondary);
    text-align: start;

    > svg { flex: none; }
    > div { display: grid; gap: 3px; }
    strong { color: var(--el-text-color-regular); font-size: 13px; font-weight: 600; }
    span { font-size: 12px; line-height: 1.6; }
  }
}
</style>
