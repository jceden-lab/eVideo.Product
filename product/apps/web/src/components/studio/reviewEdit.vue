<template>
  <section><div class="workTools"><div><small class="eyebrow">创作辅助 / 本地固定手册</small><h2>镜头校阅台</h2></div><label>目标镜头 <select v-model="activeId"><option v-for="s in rows" :key="s.nodeId" :value="s.nodeId">{{s.label}}</option></select></label></div>
    <div class="switchBar" role="group" aria-label="建议来源"><button v-for="(s,i) in sources" :key="s" :aria-pressed="ui.guide===i" @click="ui.guide=i;ui.skill=0">{{s}}</button></div>
    <div class="deskSplit"><div><small class="eyebrow">{{sources[ui.guide]}} / 选择条目</small><div class="actionGroup"><button v-for="(entry,i) in entries" :key="entry.label" :aria-pressed="ui.skill===i" @click="ui.skill=i">{{entry.label}}</button></div><h3>{{entry.label}}</h3><p>{{entry.text}}</p><small class="muted">来源：内置校阅手册 · {{sources[ui.guide]}}。不安装技能，不调用 Agent。</small></div>
    <div><small class="eyebrow">镜头 0{{current.take+1}} / 已附批注</small><h3>{{current.label}}</h3><blockquote>{{current.note || '尚无批注'}}</blockquote><button :disabled="attached" @click="attach">{{attached?'已附到本镜':'附到本镜批注'}}</button><p role="status">{{attached?'此建议已保留在当前示例镜头。':'不会覆盖已有批注。'}}</p><button class="primaryAction" @click="session.follow(4)">去故事板核对批注 →</button></div></div>
  </section>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import type {ReviewSession} from './reviewSession';
const {session}=defineProps<{session:ReviewSession}>();const {activeId,rows,current,ui}=session;
const sources=['固定技能','专家方案','知识引用'];
const library=[[{label:'景别衔接',text:'保留视线方向，下一镜再收紧景别。'},{label:'角色连续性',text:'相邻镜头沿用同一份主体参考。'},{label:'镜头描述',text:'把主体、动作与景别分别写清。'}],[{label:'场面调度',text:'先交代主体与场景的相对位置，再用近景交接动作。'},{label:'剪辑节奏',text:'给主要动作留足停顿，再以动作终点切镜。'}],[{label:'镜头词表',text:'建立镜头交代空间；反应镜头交代人物的回应。'},{label:'交接检查表',text:'交接前核对正文、主体引用和本镜采用的版本。'}]];
const entries=computed(()=>library[ui.guide]!),entry=computed(()=>entries.value[ui.skill]!),attached=computed(()=>current.value.note.split('\n').includes(entry.value.text));
function attach(){if(!attached.value) current.value.note=[current.value.note,entry.value.text].filter(Boolean).join('\n');}
</script>
<style scoped>blockquote { white-space:pre-line; margin:12px 0; padding-inline-start:12px; border-inline-start:2px solid var(--el-color-primary); }</style>
