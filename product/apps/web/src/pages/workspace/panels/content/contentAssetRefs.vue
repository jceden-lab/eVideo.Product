<template>
  <div v-if="entries.length" class="assetRefs">
    <button v-for="entry in entries" :key="entry.asset.id" type="button" class="assetRef" :title="`查看素材：${entry.name}`" @click="emit('select', entry.asset.id)">
      <projectAssetPreview v-if="entry.asset.kind === 'image'" :directory="directory" :asset="entry.asset" :name="entry.name" compact />
      <span v-else class="assetRefIcon"><component :is="iconFor(entry.asset.kind)" :size="20" aria-hidden="true" /></span>
      <span class="assetRefBody">
        <b>{{ entry.name }}</b>
        <small>{{ assetKindLabel(entry.asset.kind) }} · {{ assetOriginLabel(entry.asset.origin) }}</small>
      </span>
    </button>
  </div>
  <p v-else class="contentMuted">{{ emptyText }}</p>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import { IconFile, IconFileText, IconMusic, IconVideo } from "@tabler/icons-vue";
import projectAssetPreview from "./projectAssetPreview.vue";
import {
  assetDisplayName, assetKindLabel, assetOriginLabel,
  type ProjectAssetKind, type ProjectContentRelations,
} from "@/lib/projectContentModel";

/** 关联素材列表：只列出工程里真实登记、且被当前内容引用的素材；图片给出真实缩略预览。 */
const props = defineProps<{
  directory: string;
  ids: string[];
  relations: ProjectContentRelations;
  emptyText: string;
}>();
const emit = defineEmits<{ select: [assetId: string] }>();

const entries = computed(() => props.ids.flatMap(id => {
  const asset = props.relations.assetById.get(id);
  if (!asset) return [];
  return [{ asset, name: assetDisplayName(asset, props.relations.assetIndexById.get(id) ?? 0) }];
}));

const icons: Record<ProjectAssetKind, Component> = {
  image: IconFile, video: IconVideo, audio: IconMusic, text: IconFileText, file: IconFile,
};
function iconFor(kind: ProjectAssetKind) { return icons[kind] ?? IconFile; }
</script>

<style scoped lang="scss">
.assetRefs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
}
.assetRef {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--ui-radius);
  background: var(--el-bg-color);
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: border-color .15s, background-color .15s;
  &:hover { border-color: var(--el-border-color-darker); background: var(--el-fill-color-lighter); }
  &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
  :deep(.projectAssetPreview) { width: 100%; }
  .assetRefIcon { display: grid; place-items: center; height: 84px; border-radius: var(--ui-radius); background: var(--el-fill-color-light); color: var(--el-text-color-secondary); }
  .assetRefBody { display: grid; gap: 2px; min-width: 0; padding: 0 2px 2px;
    b, small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    b { font-size: 13px; font-weight: 600; }
    small { color: var(--el-text-color-secondary); font-size: 12px; }
  }
}
</style>
