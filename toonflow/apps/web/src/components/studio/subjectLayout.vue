<template>
  <div class="subjectLayout"><div class="subjectIndex"><slot name="index" /></div><div class="subjectDetail"><slot /></div></div>
</template>
<style scoped lang="scss">
.subjectLayout { display:grid; grid-template-columns:minmax(164px,.6fr) minmax(0,1.7fr);border-block:1px solid var(--el-border-color);
  .subjectIndex { min-width:0;padding:20px 16px 20px 0;border-right:1px solid var(--el-border-color); :deep(button) {margin-top:8px;width:100%;display:flex;align-items:baseline;gap:12px;text-align:start;overflow-wrap:anywhere;} }
  .subjectDetail { min-width:0;padding:clamp(16px,3vw,32px);:deep(h2){margin:6px 0;} :deep(h3){margin-top:24px;} }
  @media(max-width:760px){grid-template-columns:1fr;.subjectIndex{padding:10px 0;border:0;:deep(button){width:auto;display:inline-flex;margin-right:4px;}}.subjectDetail{padding-inline:0;}}
}
</style>
