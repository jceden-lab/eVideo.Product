<template>
  <section><div class="workTools"><div><small class="eyebrow">媒体 / 输入检查台</small><h2>先核对原件，再选择处理</h2></div><span class="stamp">无执行引擎</span></div>
    <div class="switchBar" role="group" aria-label="媒体工具"><button v-for="(t,i) in tools" :key="t.label" :aria-pressed="ui.tool===i" @click="ui.tool=i">{{t.label}}</button></div>
    <div class="deskSplit"><div><small class="eyebrow">处理前 / {{tool.kind}}</small><h3>{{sourceName}}</h3><img v-if="ui.tool===0" class="inputFrame" :src="frameUrl(template.id,current.take)" :alt="sourceName"/><video v-else-if="hasClip" class="inputFrame" controls playsinline preload="metadata" src="/studioMedia/harborPreview.mp4" @error="clipMissing=true"/><p v-else class="emptyPanel">{{ui.tool===2?'没有独立音轨；静音预演不作为声音输入。':'没有可用的本地参考片段，不以静帧代替视频。'}}</p><label>{{tool.param}} <select v-model="ui.parameters[ui.tool]"><option v-for="(v,i) in tool.choices" :key="v" :value="i">{{v}}</option></select></label></div>
    <div><small class="eyebrow">处理后 / 结果区</small><h3>暂无处理结果</h3><p>拟用参数：{{tool.choices[ui.parameters[ui.tool]!]}}</p><p class="warn" role="status">{{ui.tool!==0 && !hasClip?'所需输入缺失。':'来源仅限当前合成示例。'}}未执行处理，不覆盖原件。</p><button disabled>开始处理</button></div></div><div class="actionLine"><button @click="session.follow(12)">查看批量任务样单</button><button @click="session.follow(4)">回到当前镜头 →</button></div>
  </section>
</template>
<script setup lang="ts">
import {computed,ref} from 'vue';import {frameUrl} from './studioArtwork';import type {ReviewSession} from './reviewSession';
const {session}=defineProps<{session:ReviewSession}>(),{ui,current,template}=session;
const tools=[{label:'画质修整',kind:'静帧',param:'裁切边界',choices:['保留全幅','限定主体区域']},{label:'动作参考',kind:'视频',param:'参考区间',choices:['完整片段','前半段','后半段']},{label:'声音整理',kind:'音轨',param:'声道意图',choices:['保留声道','单声道参考']}];const tool=computed(()=>tools[ui.tool]!);const clipMissing=ref(false),hasClip=computed(()=>ui.tool===1 && template.value.id==='harbor' && !clipMissing.value);const sourceName=computed(()=>ui.tool===0?current.value.label+' · 镜头原画':ui.tool===1 && hasClip.value?'潮汐来信 · 8 秒静音预演':'缺少'+tool.value.kind+'输入');
</script>
<style scoped>.inputFrame{display:block;width:100%;max-height:230px;object-fit:contain;background:#17191a;margin-bottom:12px;}</style>
