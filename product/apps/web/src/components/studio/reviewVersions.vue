<template>
  <section class="versionDesk">
    <div class="workTools"><label>比较镜头 <select v-model="activeId"><option v-for="s in rows" :key="s.nodeId" :value="s.nodeId">0{{ s.take+1 }} · {{ s.label }}</option></select></label><button class="backLink" @click="session.story()">← 返回故事板：{{ source.label }}</button></div>
    <header><small class="eyebrow">同镜对照 / 构图示意</small><h2>{{ current.label }}</h2></header>
    <div class="workTools"><div class="switchBar" role="group" aria-label="查看构图版本"><button v-for="v in versions" :key="v" :aria-pressed="viewed===v" @click="viewed=v">查看 V{{ v }}</button></div><span class="muted">正在查看 V{{ viewed }} · 预演采用 V{{ current.version }}</span></div>
    <versionPair :ids="versions" :viewed="viewed" v-slot="{id:v}">
      <reviewFrame :templateId="template.id" :shot="current" :version="v" /><div class="caption"><div><small class="eyebrow">构图 0{{ v }}</small><h3>{{ v===1?'环境全幅':'收紧取景' }}</h3></div><span v-if="v===current.version" class="stamp">✓ 已用于预演</span></div></versionPair>
    <div class="actionLine"><div><strong role="status">预演参考：{{ current.label }} · V{{ current.version }}</strong><small>查看不会改变选择，也不会覆盖原画。</small></div><div class="actionGroup"><button :disabled="current.version===viewed" @click="current.version=viewed">采用 V{{ viewed }} 用于预演</button><button class="primaryAction" @click="session.open(9)">进入时间线 →</button></div></div>
  </section>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue';
import versionPair from './versionPair.vue';
import reviewFrame from './reviewFrame.vue';
import type { ReviewSession, ReviewVersion } from './reviewSession';
const { session } = defineProps<{session: ReviewSession}>();
const { activeId, rows, template, current, source } = session;
const versions = [1,2] as const, viewed = ref<ReviewVersion>(current.value.version);
watch(activeId, () => { viewed.value = current.value.version; });
</script>
<style scoped lang="scss">
.versionDesk { header { padding-top: 12px; } h2,h3 { margin: 4px 0; }
}
</style>
