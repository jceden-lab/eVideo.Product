<template>
  <section class="storyDesk">
    <shotSheet v-if="!outline" v-model="current.text" :text="current.text" :shots="rows" :selected="current" @select="s=>session.story(s.nodeId)">
      <template #header><small class="eyebrow">{{ name }} / 分镜索引 · {{ rows.length }} 镜</small><button @click="outline=true">查看剧本拆解草案</button></template>
      <template #context><p class="muted">分镜 0{{current.take+1}}　/　手工编辑 · 仅在本次评审保留</p></template>
      <template #actions><div class="subjectLinks"><small class="eyebrow">本镜引用的主体</small><div class="actionGroup"><button v-for="id in current.subjectIds" :key="id" @click="session.subject(id)"><small>{{subjectKinds[id]}}</small>　查看主体：{{template.subjects[id]}} ↗</button></div></div>
        <p v-if="current.note">助手批注：{{current.note}}</p><div class="actionLine"><button @click="session.follow(5)">定位到画布</button><button class="primaryAction" @click="session.open(7)">比较本镜版本 →</button></div></template>
    </shotSheet>
    <div v-else><div class="workTools"><h2>剧本拆解草案</h2><button @click="outline=false">返回镜头列表</button></div><ol><li v-for="s in rows" :key="s.nodeId">{{ s.text }}</li></ol><button @click="ui.confirmed=!ui.confirmed">{{ui.confirmed?'撤回示例确认':'人工确认三条拆分'}}</button><p class="muted">预设拆分，不使用模型。</p></div>
  </section>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import shotSheet from './shotSheet.vue';
import { subjectKinds, type ReviewSession } from './reviewSession';
const {session}=defineProps<{session:ReviewSession}>();
const {name, current, rows, template, ui}=session;
const outline=ref(false);
</script>
<style scoped lang="scss">
.storyDesk { .subjectLinks { padding:12px 0; border-block-start:1px solid var(--el-border-color); .actionGroup { margin-top:8px; } } li { padding-block:8px; } }
</style>
