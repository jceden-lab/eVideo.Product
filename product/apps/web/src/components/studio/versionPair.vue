<template>
  <div class="pair"><div v-for="id in ids" :key="id" class="comparison" :class="{inspecting:id===viewed}"><slot :id="id" /></div></div>
</template>
<script setup lang="ts" generic="T extends number | string">
defineProps<{ids: readonly T[]; viewed?: T}>();
</script>
<style scoped lang="scss">
.pair { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;
  .comparison {min-width:0;overflow:hidden;border:1px solid var(--el-border-color);border-radius:6px;&.inspecting{outline:2px solid var(--el-color-primary);outline-offset:-2px;}}
  :deep(.caption){padding:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between;overflow-wrap:anywhere;}
  @media(max-width:760px){grid-template-columns:1fr;.comparison:not(.inspecting){display:none;}}
}
</style>
