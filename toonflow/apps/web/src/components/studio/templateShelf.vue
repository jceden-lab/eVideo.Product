<template>
  <section class="templateShelf" aria-label="精品与模板">
    <header><label>题材 <select v-model="category"><option>全部</option><option>叙事短片</option><option>商品广告</option></select></label><input v-model="query" type="search" placeholder="搜索作品或用途" aria-label="搜索模板" /></header>
    <div v-if="visible.length" class="cards"><button v-for="d in visible" :key="d.id" type="button" :aria-pressed="d.id === selected.id" @click="choose(d)"><img :src="frameUrl(d.id)" alt="" /><b>{{ d.name }}</b><small>{{ d.category }} · {{ d.editable ? '可编辑模板' : '只读示例' }}</small></button></div>
    <p v-else role="status">没有匹配的案例。<el-button text @click="query = ''; category = '全部'">清空筛选</el-button></p>
    <article v-if="visible.length"><div class="stage"><video v-if="selected.id === 'harbor' && !failed && showVideo && active!==false" :key="selected.id" controls playsinline preload="metadata" :poster="frameUrl(selected.id)" :src="previewUrl" aria-label="潮汐来信，八秒静音分镜预演" @error="failed = true" /><img v-else :src="frameUrl(selected.id)" :alt="selected.input" /></div>
      <div class="copy"><small>精品放映室　 /　原创示例</small><h2>{{ selected.name }}</h2><p>{{ selected.purpose }}</p><small v-if="!selected.editable">仅供观摩 · 不创建项目副本</small><p>{{ selected.input }} · 三个镜头</p><p v-if="selected.id === 'harbor'" class="hint">{{ failed ? '预演不可用，已切回原创首帧。' : '8 秒静音分镜预演 · 非模型生成' }}</p><el-button v-if="selected.editable" type="primary" @click="emit('fork', selected)">从模板建项目</el-button></div></article>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { studioCatalog, type StudioTemplate } from "./studioCatalog";
import { frameUrl } from "./studioArtwork";
withDefaults(defineProps<{ showVideo: boolean; active?: boolean }>(), {active:true});
const emit = defineEmits<{ fork: [template: StudioTemplate]; select: [template: StudioTemplate] }>();
const previewUrl = "/studioMedia/harborPreview.mp4";
const selected = ref<StudioTemplate>(studioCatalog[0]); const category = ref("全部"); const query = ref(""); const failed = ref(false);
const visible = computed(() => studioCatalog.filter(d => (category.value === "全部" || d.category === category.value) && (d.name+d.purpose+d.category).includes(query.value.trim())));
function choose(d: StudioTemplate) { if (selected.value.id !== d.id) failed.value = false; selected.value = d; emit("select", d); }
watch(visible, list => { if (list.length && !list.some(d => d.id === selected.value.id)) choose(list[0]!); });
</script>
<style scoped lang="scss">
.templateShelf {color:var(--el-text-color-primary); header,.cards {display:flex;flex-wrap:wrap;gap:9px;margin-bottom:12px} input,select {background:var(--el-bg-color);color:inherit;padding:7px;border:1px solid var(--el-border-color);border-radius:6px} input{max-width:100%} .cards button{cursor:pointer;flex:1 1 110px;text-align:start;min-width:0;padding:6px;color:inherit;background:var(--el-fill-color-light);border:1px solid var(--el-border-color);border-radius:8px;display:grid;grid-template-columns:58px 1fr;gap:0 8px;align-items:center;img{width:58px;height:42px;object-fit:cover;grid-row:span 2}small{font-size:.7rem} &[aria-pressed=true]{border-color:var(--el-color-primary)}}article{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(190px,1fr);overflow:hidden;border:1px solid var(--el-border-color);border-radius:12px;background:#202625;color:#f2efdf}.stage{align-self:center;line-height:0;img,video{width:100%;aspect-ratio:640/330;object-fit:cover}} .copy{padding:clamp(16px,3vw,38px);align-self:center;h2{font:600 clamp(30px,4vw,54px)/1.2 SimSun,serif;margin:.25em 0}p{margin:.4em 0}small,.hint{color:#c4d1c7}.el-button{margin-top:12px}} @media(max-width:800px){article{grid-template-columns:1fr}.cards button{grid-template-columns:1fr;img{width:100%;height:48px}}}}
</style>
