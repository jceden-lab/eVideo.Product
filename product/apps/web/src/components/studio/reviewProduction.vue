<template>
  <section v-if="sheet===3" class="phaseDesk">
    <div class="workTools"><div><small class="eyebrow">制片 / 交接板</small><h2>{{name}}</h2></div><label>当前剧集 <select v-model="ui.episode"><option :value="0">第一集</option><option :value="1">第二集</option></select></label></div>
    <phaseRail :selected="ui.phase" :captions="phases.map(p=>ui.episode?'无记录':p.owner)" @select="i=>ui.phase=i" />
    <div v-if="ui.episode" class="emptyPanel" role="status"><h3>第二集还没有交接单</h3><p>没有镜头可进入，不沿用第一集的资料。</p><button @click="ui.episode=0">返回第一集</button></div>
    <div v-else class="deskSplit"><div><small class="eyebrow">第一集 / 交接内容</small><h2>{{phase.label}}交接单</h2><p>{{phase.task}}</p><div class="dataLine"><b>交给</b><span>{{phase.owner}}</span></div><div class="dataLine"><b>本镜依据</b><span>{{evidence}}</span></div></div><div><label>交接镜头 <select v-model="activeId"><option v-for="s in rows" :key="s.nodeId" :value="s.nodeId">{{s.label}}</option></select></label><p class="muted">下一步只打开示例工作页，不派发任务。</p><button class="primaryAction" @click="handoff">{{phase.action}}</button></div></div>
  </section>
  <section v-else-if="sheet===5" class="graphDesk">
    <div class="workTools"><label>画布焦点 <select v-model="activeId" @change="ui.node='text'"><option v-for="s in rows" :key="s.nodeId" :value="s.nodeId">{{s.label}}</option></select></label><button @click="session.story(current.nodeId)">返回本镜故事板</button></div>
    <div class="graphBoard" role="group" aria-label="本镜节点关系"><button v-for="n in nodes" :key="n.key" :aria-pressed="node.key===n.key" @click="ui.node=n.key"><small>{{n.type}}</small><b>{{n.label}}</b></button></div>
    <div class="deskSplit"><div><small class="eyebrow">所选节点 / {{node.type}}</small><h2>{{node.label}}</h2><p v-if="missing" class="warn" role="status">引用已失效，保留节点名称，不打开或替换其来源。</p><template v-else><p v-if="node.key==='text'">{{current.text}}</p><img v-else-if="node.key==='frame'" class="nodeFrame" :src="frameUrl(template.id,current.take)" :alt="current.label+' · 本镜原画'"/><p v-else>此主体被 {{rows.filter(s=>s.subjectIds.includes(node.asset)).length}} 个镜头引用。</p></template></div><div><label><input type="checkbox" v-model="missing"/> 模拟此节点引用失效</label><div class="actionLine"><button :disabled="missing" class="primaryAction" @click="openNode">{{node.action}} →</button></div><button @click="session.follow(8)">查看本镜机位</button> <button @click="session.follow(10)">用助手校阅本镜</button></div></div>
  </section>
  <section v-else class="stageDesk">
    <div class="workTools"><div><small class="eyebrow">{{current.label}} / 二维摆位</small><h2>机位监看</h2></div><button @click="session.follow(5)">回到本镜画布</button></div>
    <div class="deskSplit"><div><small class="eyebrow">俯视图 / {{template.subjects[1]}}</small><div class="floor"><span class="target">◎ 主体</span><button v-for="(c,i) in cameras" :key="c.label" :style="{left:c.x,top:c.y}" :aria-pressed="current.camera===i" :aria-label="'选择机位 '+(i+1)+' '+c.label" @click="current.camera=i">C{{i+1}}</button></div><label>当前机位 <select v-model="current.camera"><option v-for="(c,i) in cameras" :key="c.label" :value="i">{{c.label}} · {{c.mm}} mm</option></select></label></div>
    <div><small class="eyebrow">取景监视器 / 同镜原画</small><div class="viewfinder"><img :src="frameUrl(template.id,current.take)" :alt="current.label+' · '+camera.label" :style="{transform:`scale(${camera.scale})`,transformOrigin:camera.origin}"/></div><h3>{{camera.label}} · {{camera.mm}} mm</h3><p>{{camera.note}}；仅取景示意，不修改镜头采用的 V{{current.version}}。</p><button @click="session.follow(9)">对照已采用的预演版本 →</button></div></div>
  </section>
</template>
<script setup lang="ts">
import phaseRail from './phaseRail.vue';
import { productionPhases as phases } from './productionPhases';
import { computed } from 'vue';
import { subjectKinds, type ReviewSession } from './reviewSession';
import { frameUrl } from './studioArtwork';
const {session}=defineProps<{session:ReviewSession}>();
const {sheet,name,ui,template,rows,current,activeId}=session;
const phase=computed(()=>phases[ui.phase]!);
const evidence=computed(()=>[current.value.text,current.value.subjectIds.map(i=>template.value.subjects[i]).join('、'),`预演已采用 V${current.value.version}`,`片段 ${current.value.seconds} 秒 · 序列第 ${session.sequence.value.findIndex(s=>s.nodeId===activeId.value)+1} 位`][ui.phase]);
function handoff(){if(ui.episode)return;if(phase.value.page===6)ui.asset=current.value.subjectIds[0]!;session.follow(phase.value.page);}
const nodes=computed(()=>[{key:'text',type:'脚本',label:current.value.label,asset:-1,action:'打开镜头正文'},{key:'frame',type:'画面',label:'分镜构图',asset:-1,action:'比较画面版本'},...current.value.subjectIds.map(i=>({key:`subject${i}`,type:subjectKinds[i]!,label:template.value.subjects[i]!,asset:i,action:'追溯主体来源'}))]);
const node=computed(()=>nodes.value.find(n=>n.key===ui.node)??nodes.value[0]!);
const missing=computed({get:()=>current.value.missingNodes.includes(node.value.key),set:(value:boolean)=>{const s=current.value;s.missingNodes=s.missingNodes.filter(k=>k!==node.value.key);if(value)s.missingNodes.push(node.value.key);}});
function openNode(){if(missing.value)return;const n=node.value;if(n.asset>=0)ui.asset=n.asset;session.follow(n.key==='text'?4:n.key==='frame'?7:6);}
const cameras=[{label:'平视远景',mm:28,x:'18%',y:'74%',scale:1,origin:'center',note:'保留环境边界'},{label:'贴近主体',mm:65,x:'48%',y:'64%',scale:1.42,origin:'58% 52%',note:'收紧主体周围的留白'},{label:'偏侧取景',mm:40,x:'80%',y:'33%',scale:1.23,origin:'18% 50%',note:'偏移主体在画面中的位置'}];
const camera=computed(()=>cameras[current.value.camera]!);
</script>
<style scoped lang="scss">
.graphBoard { display:flex; flex-wrap:wrap; gap:8px; button { flex:1 1 105px; text-align:start; min-width:0; b,small,span {display:block;} b {margin:5px 0;} } }
.graphBoard,.floor { background:radial-gradient(var(--el-border-color) 1px,transparent 1px) 0 0 / 14px 14px,var(--el-bg-color); border:1px solid var(--el-border-color); }
.graphBoard { padding:24px 14px; gap:16px; button { position:relative; } button:not(:last-child)::after {content:'→'; position:absolute; inset-inline-end:-16px; top:38%; color:var(--el-text-color-secondary);} }
.nodeFrame { max-width:min(100%,390px);display:block; } .floor { position:relative; min-height:174px; margin:8px 0; .target,button {position:absolute; transform:translate(-50%,-50%);} .target {left:54%;top:35%;} }
.viewfinder {margin-top:8px;overflow:hidden; aspect-ratio:640 / 330;img{width:100%;display:block;}}
</style>
