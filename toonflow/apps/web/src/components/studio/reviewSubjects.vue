<template>
  <section class="subjectDesk">
    <div class="workTools"><div role="group" aria-label="资产类型" class="switchBar"><button v-for="(tab,i) in ['主体资产', '普通素材']" :key="tab" :aria-pressed="ui.assetTab===i" @click="ui.assetTab=i">{{ tab }}</button></div><button class="backLink" @click="session.story()">← 返回原镜头：{{ source.label }}</button></div>
    <subjectLayout v-if="!ui.assetTab">
      <template #index><small class="eyebrow">资产索引 / {{ template.subjects.length }} 项</small>
        <button v-for="(label,i) in template.subjects" :key="label" :aria-pressed="ui.asset===i" @click="ui.asset=i"><small>{{ subjectKinds[i] }}</small><b>{{ label }}</b></button>
      </template>
      <small class="eyebrow">{{ subjectKinds[ui.asset] }} / 主体档案</small><h2>{{ template.subjects[ui.asset] }}</h2>
        <p class="muted">来源镜头：{{ source.label }}</p><h3>引用此主体的镜头 · {{ references.length }}</h3>
        <ul class="references"><li v-for="s in references" :key="s.nodeId"><div><small class="eyebrow">镜头 0{{ s.take+1 }}{{ s.nodeId===source.nodeId?' · 进入时的位置':'' }}</small><b>{{ s.label }}</b></div><button :disabled="missing" @click="session.story(s.nodeId)">打开此镜头</button></li></ul>
        <label class="simulate"><input type="checkbox" v-model="missing" /> 模拟此主体来源缺失</label><p v-if="missing" class="warn" role="status">主体来源缺失，不能从此引用打开镜头。名称与引用关系仍保留，可以返回原镜头。</p>
      </subjectLayout>
    <div v-else class="material"><img :src="frameUrl(template.id)" :alt="template.input" /><div><small class="eyebrow">普通素材 / 原始输入</small><h2>{{ template.input }}</h2><p>此文件是模板首帧，不是角色、场景或道具档案。</p></div></div>
  </section>
</template>
<script setup lang="ts">
import subjectLayout from './subjectLayout.vue';
import { computed } from 'vue';
import { frameUrl } from './studioArtwork';
import { subjectKinds, type ReviewSession } from './reviewSession';
const { session } = defineProps<{ session: ReviewSession }>();
const { template, source, rows, ui, missingSubjects } = session;
const references = computed(() => rows.value.filter(s => s.subjectIds.includes(ui.asset)));
const missing = computed({ get: () => missingSubjects.value.includes(ui.asset), set: (value: boolean) => {
  missingSubjects.value = missingSubjects.value.filter(id => id !== ui.asset);
  if (value) missingSubjects.value.push(ui.asset);
} });
</script>
<style scoped lang="scss">
.subjectDesk {
  .references { list-style: none; padding: 0; li { display: flex; gap: 12px; justify-content: space-between; align-items: center; border-top: 1px solid var(--el-border-color); padding: 12px 0; } b { display: block; } }
  .simulate { font-size: .85rem; }
  .material { display: flex; gap: 18px; flex-wrap: wrap; img { max-width: min(100%,320px); object-fit: contain; } }
}
</style>
