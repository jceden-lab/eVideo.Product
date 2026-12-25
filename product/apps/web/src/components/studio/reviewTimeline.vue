<template>
  <section class="timelineDesk">
    <div class="workTools"><small class="eyebrow">序列 01 / 本地静帧预演</small><button class="backLink" @click="session.story()">← 返回故事板：{{ source.label }}</button></div>
    <div class="monitor"><div class="picture"><reviewFrame :templateId="template.id" :shot="clip" :version="clip.version" /></div>
      <div class="inspector"><small class="eyebrow">当前片段 / {{ position+1 }} OF {{ sequence.length }}</small><h2>{{ clip.label }}</h2><span class="stamp">预演采用 V{{ clip.version }}</span><p>{{ clip.text }}</p>
        <label>片段时长　<b>{{ clip.seconds }} 秒</b><input type="range" min="1" max="8" step="1" :value="clip.seconds" @input="resize" /></label>
        <div class="actionGroup"><button :disabled="position===0" @click="shift(-1)">前移一位</button><button :disabled="position===sequence.length-1" @click="shift(1)">后移一位</button></div>
      </div></div>
    <div class="timeline"><div class="workTools"><div class="actionGroup"><button class="primaryAction" @click="toggle">{{ playing?'暂停':second===total?'重播':'播放' }}</button><button @click="seek(sequence[0]!.nodeId)">回到片头</button><button :aria-label="`切换速度，当前 ${speed} 倍`" @click="changeSpeed">{{speed}}×</button></div><output>{{ clock(second) }} / {{ clock(total) }}</output></div>
      <div class="track" :style="{gridTemplateColumns:sequence.map(s=>`minmax(0,${s.seconds}fr)`).join(' ')}" role="group" aria-label="按播放顺序排列的片段">
        <button v-for="(s,i) in sequence" :key="s.nodeId" :aria-pressed="clip.nodeId===s.nodeId" :aria-label="`定位第 ${i+1} 段：${s.label}，${s.seconds} 秒，V${s.version}`" @click="seek(s.nodeId)"><small>0{{i+1}} / V{{s.version}}</small><b>{{s.label}}</b><span>{{s.seconds}}s</span></button>
        <i aria-hidden="true" :style="{left:`${100*second/total}%`}"></i>
      </div><div class="ruler"><span>00:00</span><span>总时长 {{total}} 秒</span></div></div>
  </section>
</template>
<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import reviewFrame from './reviewFrame.vue';
import type { ReviewSession } from './reviewSession';
const { session } = defineProps<{session: ReviewSession}>();
const { template, sequence, current, source } = session;
const total = computed(() => sequence.value.reduce((sum,s) => sum+s.seconds,0));
function startOf(id: string) { let offset = 0; for (const s of sequence.value) { if(s.nodeId===id) return offset; offset+=s.seconds; } return offset; }
// The playhead is local. Watching another shot never changes the editing or return target.
const second = ref(startOf(current.value.nodeId)), playing = ref(false), speed = ref(1);
const clip = computed(() => { let end = 0; return sequence.value.find(s => second.value < (end += s.seconds)) ?? sequence.value[sequence.value.length-1]!; });
const position = computed(() => sequence.value.findIndex(s => s.nodeId===clip.value.nodeId));
const clock = (value: number) => `00:${String(value).padStart(2,'0')}`;
let timer: number | undefined;
function stop() { window.clearInterval(timer); playing.value = false; }
function seek(id: string) { stop(); second.value = startOf(id); }
function toggle() {
  if (playing.value) { stop(); return; }
  if (second.value >= total.value) second.value = 0;
  playing.value = true;
  timer = window.setInterval(() => { second.value++; if(second.value >= total.value) stop(); },1000/speed.value);
}
function changeSpeed() { const resume = playing.value; stop(); speed.value = speed.value===1?2:1; if(resume) toggle(); }
function shift(delta: -1 | 1) { const id = clip.value.nodeId; session.move(id,delta); seek(id); }
function resize(event: Event) { const s = clip.value; s.seconds = Number((event.target as HTMLInputElement).value); seek(s.nodeId); }
onUnmounted(stop);
</script>
<style scoped lang="scss">
.timelineDesk { .monitor { display: grid; grid-template-columns: minmax(0,2fr) minmax(195px,1fr); align-items: stretch; border: 1px solid var(--el-border-color); }
  .picture { display: grid; align-content: center; min-width: 0; background: #141617; }
  .inspector { min-width: 0; padding: 16px; h2 { margin: 6px 0 10px; } p { color: var(--el-text-color-regular); } label,input { display:block; width:100%; } input { margin: 8px 0 12px; accent-color: var(--el-color-primary); } }
  output, .ruler { font-variant-numeric: tabular-nums; } .timeline { margin-top: 20px; }
  .track { display: grid; position: relative; button { display: block; min-width: 0; overflow: hidden; text-align: start; border-radius: 0; padding: 9px 5px; } small,b,span { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } i { position: absolute; top:-4px; bottom:0; width:2px; background:var(--el-text-color-primary); pointer-events:none; transform:translateX(-1px); } }
  .ruler { display:flex; justify-content:space-between; color:var(--el-text-color-secondary); font-size:12px; margin-top:5px; }
  @media(max-width:760px) { .monitor { grid-template-columns:1fr; } }
}
</style>
