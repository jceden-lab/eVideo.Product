<template>
  <section class="shotSheet">
    <header><slot name="header"><div><small>STORYBOARD / 手编分镜</small><h2>剧本与故事板</h2></div><el-button :disabled="busy" @click="emit('refresh')">刷新镜头</el-button></slot></header>
    <p v-if="error" role="alert">{{ error }}</p><p v-if="!shots.length">没有可编辑的文本镜头。请从画布添加文本节点，或使用本地模板。</p>
    <div v-else class="columns"><nav aria-label="分镜索引"><button v-for="(s,i) in shots" :key="shotKey(s)" :aria-pressed="s.nodeId===selected?.nodeId && s.canvasPath===selected?.canvasPath" :disabled="busy" @click="emit('select',s)"><small>镜头 {{ String(i+1).padStart(2,'0') }}</small>{{ s.label }}</button></nav>
      <article v-if="selected"><h3>{{ selected.label }}</h3><slot name="context"><p>{{ selected.canvasPath }} · 原节点文本</p></slot>
        <label>镜头文字<textarea v-model="draft" :disabled="busy" rows="4" /></label><slot name="actions"><div><el-button :disabled="busy || draft===text" type="primary" @click="emit('save')">保存镜头</el-button><el-button :disabled="busy" @click="emit('focus')">定位到画布 →</el-button></div></slot>
      </article></div>
  </section>
</template>
<script setup lang="ts">
import { shotKey, type StudioShot } from './studioCatalog';
defineProps<{shots: StudioShot[]; selected?: StudioShot; text: string; busy?: boolean; error?: string}>();
const draft=defineModel<string>({required:true});
const emit=defineEmits<{refresh: []; select: [s:StudioShot]; save: []; focus: []}>();
</script>
<style scoped lang="scss">
.shotSheet { color:var(--el-text-color-primary); header { display:flex;align-items:center;justify-content:space-between;gap:8px; flex-wrap:wrap; margin-bottom:12px; } h2,h3 { margin:4px 0 12px; } small { color:var(--el-text-color-secondary);font-size:11px; }
  .columns { display:grid;grid-template-columns:minmax(145px,.7fr) minmax(0,2fr);gap:15px; }
  nav,article { min-width:0; background:var(--el-fill-color-light);border:1px solid var(--el-border-color);border-radius:8px;padding:12px; }
  nav button { display:block;text-align:start;width:100%;padding:8px;background:transparent;color:inherit;border:1px solid transparent;cursor:pointer; } button[aria-pressed=true] { border-color:var(--el-color-primary); } nav small { display:block; }
  textarea { box-sizing:border-box; width:100%;padding:10px;margin:6px 0 12px;color:inherit;background:var(--el-bg-color);border:1px solid var(--el-border-color);font:inherit;resize:vertical; } p[role=alert] {color:var(--el-color-danger);}
  @media(max-width:760px){ .columns{grid-template-columns:1fr;} }
}
</style>
