<template>
  <section v-if="visible" ref="desk" class="shotDeskWorkspace" aria-label="镜头工作台">
    <header class="topbar"><div class="crumb"><button class="ghost" @click="emit('canvas')"><icon-folder :size="16"/> {{projectName}}</button><i>/</i><span>{{episodeName}}</span><i>/</i><b>{{contextShot?.label || '尚未选镜'}}</b></div><button class="ghost" @click="emit('canvas')">返回画布</button></header>
    <div class="content"><div v-if="fromHandoff && page!=='handoff' || page==='story' && subjectOrigin" class="returnBar">
      <button v-if="fromHandoff" class="ghost" @click="openPage('handoff',undefined,true)">← 返回剧集交接</button>
      <button v-if="page==='story' && subjectOrigin" class="ghost" @click="returnOrigin">← 返回出发镜头：{{subjectOrigin.label}}</button></div>
      <header class="pageHead"><div><div class="kicker">{{shotDeskPages[page].caption}}</div><h1 ref="heading" tabindex="-1">{{shotDeskPages[page].label}}</h1></div>
        <button v-if="page==='story'" class="tool mobileToggle" :aria-expanded="expanded" @click="expanded=!expanded">镜头索引</button>
        <select v-else-if="page==='camera' && rows.length" aria-label="切换镜头" :value="selected?shotKey(selected):''" @change="cameraShot($event)"><option disabled value="">选择镜头</option><option v-for="s in rows" :key="shotKey(s)" :value="shotKey(s)">{{s.label}}</option></select>
        <button v-else-if="page!=='camera' && (page==='handoff' || selected)" class="tool" :aria-expanded="managing" :disabled="busy" @click="toggleManage">{{managing?'收起管理':({handoff:'剧集管理',subjects:'管理主体',versions:'添加版本'} as const)[page]}}</button></header>
      <div v-if="error || !ready || child?.pending" class="notice" role="status"><span v-if="error" role="alert">{{error}}</span><span v-else-if="!ready">{{busy?'正在读取项目…':'项目索引不可用。'}}</span><span v-else>本次操作尚未保存。</span>
        <button v-if="error || !ready" :disabled="busy" @click="reload">重新读取索引</button><button v-if="child?.pending || error && storyDirty" :disabled="busy" @click="discard">放弃未保存的操作</button></div>
      <fieldset :disabled="busy" :aria-busy="busy" aria-label="当前镜头工作页">
        <projectHandoff v-if="page==='handoff' && (ready || handoffOpened)" ref="handoff" :studio="studio" :directory="directory" :rows="rows" :initial="seat" :initialShot="selected" :managing="managing" :refreshId="refreshId" :readText="readText" :run="handoffChange" @work="handoffWork" />
        <div v-else-if="page==='story'" class="workGrid"><nav class="panel index storyIndex" :class="{expanded}" aria-label="分镜索引"><header><small class="kicker">SHOT INDEX</small><h3>项目镜头 <small>/ {{rows.length}}</small></h3></header>
          <button v-for="(row,i) in rows" :key="shotKey(row)" class="item" :aria-pressed="!!selected && shotKey(row)===shotKey(selected)" @click="choose(row)"><small class="num">{{ordinal(i)}}</small><span><b>{{row.label}}</b><small>{{episodeFor(row)}}</small></span></button></nav>
          <article v-if="selected" class="panel"><div class="panelHead"><small class="kicker">SHOT {{shotNumber}} / 镜头正文</small><span v-if="storyDirty" class="dirty">● 未保存</span></div><h2>{{selected.label}}</h2>
            <div class="storyMeta"><span class="chip">手编分镜</span><span v-if="ready" class="chip" :class="{ok:record?.adopted}">{{adoption}}</span></div>
            <div class="scriptSheet"><div class="sheetHead"><span>SCREENPLAY / 分镜手稿</span><span>SH–{{shotNumber}}</span></div><textarea v-model="draft" aria-label="镜头正文" class="scriptField" rows="4"/><div class="sheetFoot"><span>{{projectName}}</span><span>{{selected.canvasPath}}</span></div></div>
            <div class="actions"><button class="ghost" @click="focus">定位到画布 ↗</button><button class="primary" :disabled="!storyDirty" @click="save">保存正文</button></div>
            <template v-if="ready"><div class="line"></div><small class="kicker">IN THIS SHOT / 本镜关联</small><button v-for="s in subjects" :key="s.id" class="linkRow" @click="openPage('subjects',s.id)"><span>{{s.kind}}</span><b>{{s.name}}</b><span>↗</span></button>
              <button v-if="!subjects.length" class="linkRow" @click="openPage('subjects')"><b>尚未关联主体</b><span>管理主体 →</span></button><button class="linkRow" @click="openPage('versions')"><span>版本</span><b>{{record?.versions.length || 0}} 个画面版本</b><span>→</span></button></template><button class="linkRow" @click="openPage('camera')"><span>构图</span><b>机位与白模</b><span>→</span></button>
          </article><div v-else class="panel"><h2>{{rows.length?'请选择有效镜头':'尚无可编辑镜头'}}</h2><p>可以返回画布添加文本节点。</p></div></div>
        <projectSubjects v-else-if="page==='subjects' && selected" ref="panel" :directory="directory" :studio="studio" :shot="selected" :rows="rows" :initialId="initialId" :refreshId="refreshId" :managing="managing" :change="change" @open="reverse" @back="returnOrigin" @warn="m=>error=m" />
        <projectCamera v-else-if="page==='camera' && selected" :key="shotKey(selected)" ref="camera" :directory="directory" :shot="selected" :scenes="scenes" :record="record" :referenceReady="ready" :rescan="rescanCamera" :verify="verifyCamera"/>
        <projectVersions v-else-if="page==='versions' && selected" ref="panel" :directory="directory" :studio="studio" :shot="selected" :record="record" :refreshId="refreshId" :managing="managing" :change="change" />
        <div v-else-if="page!=='handoff'" class="panel"><h2>没有选中的有效镜头</h2><button class="tool" @click="openPage('story')">到故事板选择镜头</button></div>
      </fieldset><footer class="foot"><span>eVideo　/　镜头工作台</span><span>本地项目</span></footer>
    </div>
  </section>
</template>
<script setup lang="ts">
import { defineAsyncComponent, computed, nextTick, ref, shallowRef, watch } from 'vue';
import { ElMessageBox } from 'element-plus';
import { IconFolder } from '@tabler/icons-vue';
import projectHandoff from './projectHandoff.vue';
import projectSubjects from './projectSubjects.vue';
import projectVersions from './projectVersions.vue';
import { createProjectStudio, studioError } from './projectStudio';
import { shotKey, type StudioShot } from './studioCatalog';
import { shotDeskPages,type HandoffPosition,type ShotDeskPage,type ShotDeskPosition } from './shotDeskPages';
import type { PhaseId } from './productionPhases';
const projectCamera=defineAsyncComponent(()=>import('./projectCamera.vue'));
const camera=ref<InstanceType<typeof projectCamera>>(), scenes=shallowRef<StudioShot[]>([]);
const props=defineProps<{projectName:string;directory:string;list:(d:string,options?:{canvasPath:string})=>Promise<(StudioShot & {nodeType?:string})[]>; read:(d:string,p:string,n:string)=>Promise<{outputs:{id:string;text:string}[]}>; write:(d:string,p:string,n:string,h:string,t:string,expected:string)=>Promise<void>; focusNode:(d:string,p:string,n:string)=>Promise<void>; flushNodes:()=>Promise<void>}>();
const emit=defineEmits<{canvas:[]}>();
const studio=createProjectStudio(props.directory),{data,ready}=studio;
const visible=ref(false), page=ref<ShotDeskPage>('story'), busy=ref(false), error=ref(''), refreshId=ref(0), managing=ref(false), expanded=ref(false);
const desk=ref<HTMLElement>(),heading=ref<HTMLElement>(),rows=shallowRef<StudioShot[]>([]),selected=shallowRef<StudioShot>();
const original=ref(''),draft=ref(''),storyDirty=computed(()=>draft.value!==original.value);
const handoff=ref<InstanceType<typeof projectHandoff>>(), panel=ref<{pending:boolean;discard:()=>void; chosen?:string}>();
const child=computed(()=>page.value==='handoff'?handoff.value:page.value==='story'?undefined:panel.value);
const seat=ref<HandoffPosition>(),fromHandoff=ref(false),subjectOrigin=shallowRef<StudioShot>(),initialId=ref<string>(),handoffOpened=ref(false);
const records=computed(()=>new Map(data.value.shots.map(s=>[shotKey(s),s])));
const episodeNames=computed(()=>new Map(data.value.episodes?.map(e=>[e.id,e.name])));
const record=computed(()=>selected.value && records.value.get(shotKey(selected.value)));
const subjects=computed(()=>data.value.subjects.filter(s=>record.value?.subjectIds.includes(s.id)));
const adoption=computed(()=>record.value?.adopted?`已采用 V${record.value.versions.findIndex(v=>v.id===record.value!.adopted)+1}`:'未采用版本');
const ordinal=(i:number)=>String(i+1).padStart(2,'0');
const shotNumber=computed(()=>selected.value?ordinal(rows.value.findIndex(r=>shotKey(r)===shotKey(selected.value!))):'—');
function episodeFor(s:StudioShot){return episodeNames.value.get(records.value.get(shotKey(s))?.episodeId??'') || '未分集';}
const contextShot=computed(()=>page.value==='handoff'?handoff.value?.live:selected.value);
const episodeName=computed(()=>page.value==='handoff'?(handoff.value?.episode?.name||'未分集'):(contextShot.value?episodeFor(contextShot.value):'未分集'));
function position():ShotDeskPosition{return {page:page.value,shot:contextShot.value,handoff:handoff.value?.position()??seat.value,fromHandoff:fromHandoff.value,subjectOrigin:subjectOrigin.value,subjectId:panel.value?.chosen??initialId.value};}
function discard(){if(storyDirty.value)draft.value=original.value;child.value?.discard();error.value='';}
async function canLeave(){if(page.value==='camera')return guardCamera();if(!child.value?.pending&&!storyDirty.value)return true;
  const drop=await ElMessageBox.confirm('未保存的修改仍属于当前镜头。可留在本页保存，或明确放弃后继续。','本页尚未保存',{confirmButtonText:'放弃修改并继续',cancelButtonText:'留在本页',type:'warning',closeOnClickModal:false}).then(()=>true,()=>false);
  if(drop)discard();return drop;
}
async function toggleManage(){if(busy.value)return;if(managing.value && child.value?.pending && !await canLeave())return;managing.value=!managing.value;}
async function act(fn:()=>Promise<void>){if(busy.value)return false;busy.value=true;error.value='';try{await fn();return true;}catch(e){error.value=studioError(e);return false;}finally{busy.value=false;}}
async function scan(){const list=await props.list(props.directory);rows.value=list.filter(s=>s.nodeType==='remote-textNode');scenes.value=list.filter(s=>s.nodeType==='remote-trumanMap');}
async function rescanCamera(){await scan();if(selected.value)live(selected.value);await readIndex();}
async function verifyCamera(scene:StudioShot){
  const shot=selected.value;if(!shot)throw new Error('原镜头已失效。');
  // 保存只复核本次镜头和场景，其他画布或附属文件不参与本次修订检查。
  for(const [ref,type] of [[shot,'remote-textNode'],[scene,'remote-trumanMap']] as const){
    const nodes=await props.list(props.directory,{canvasPath:ref.canvasPath});
    if(!nodes.some(n=>n.nodeType===type && shotKey(n)===shotKey(ref)))throw new Error(`节点「${ref.label}」已失效，请手动重新选择。`);
  }
}
async function cameraShot(event:Event){const input=event.target as HTMLSelectElement,s=rows.value.find(r=>shotKey(r)===input.value);if(selected.value)input.value=shotKey(selected.value);if(s)await choose(s);}
async function guardCamera(){return await camera.value?.guard()??true;}
function live(s:StudioShot){const r=rows.value.find(item=>shotKey(item)===shotKey(s));if(!r)throw new Error(`镜头「${s.label}」已失效，请手动重选。`);return r;}
async function readText(s:StudioShot){const doc=await props.read(props.directory,s.canvasPath,s.nodeId);const output=doc.outputs.find(o=>o.id==='text');if(!output)throw new Error('镜头正文输出已失效');return output.text;}
async function load(s?:StudioShot){if(!s){selected.value=undefined;original.value=draft.value='';return;}const r=live(s),text=await readText(r);selected.value=r;original.value=draft.value=text;}
async function readIndex(){await studio.read();refreshId.value++;}
async function persist(){const s=selected.value;if(!s||!storyDirty.value)return;const text=draft.value;await props.write(props.directory,s.canvasPath,s.nodeId,'text',text,original.value);await props.flushNodes();original.value=text;}
function save(){return act(persist);}
async function flushSave(){if(busy.value)throw new Error('镜头工作台正在操作，请稍后重试');if(page.value==='camera' && !await guardCamera())throw new Error('本镜机位未保存，已留在原镜头。');if(child.value?.pending || storyDirty.value)throw new Error('请先保存或放弃当前镜头的修改。');}
async function updateHeading(){await nextTick();desk.value?.scrollTo(0,0);heading.value?.focus({preventScroll:true});}
async function transition(target:ShotDeskPage,s?:StudioShot,id?:string,episodeId?:string){
  await scan();
  try{await readIndex();}catch(e){if(episodeId)throw e;error.value=studioError(e);}
  if(episodeId && (!s || records.value.get(shotKey(s))?.episodeId!==episodeId))throw new Error('该镜头已不属于本集，请重新选择。');
  await load(s);
  if(target==='subjects'){subjectOrigin.value=selected.value;initialId.value=id??record.value?.subjectIds[0];}
  managing.value=false;expanded.value=false;page.value=target;if(target==='handoff')handoffOpened.value=ready.value;
  await updateHeading();
}
function openPage(target:ShotDeskPage,id?:string,returning=false){return act(async()=>{
  if(!await canLeave())return;let s=selected.value;
  if(page.value==='handoff' && handoff.value){seat.value=handoff.value.position();s=handoff.value.live;fromHandoff.value=true;}
  if(target==='handoff'){if(!returning)seat.value=undefined;fromHandoff.value=false;subjectOrigin.value=undefined;}
  await transition(target,target==='handoff' && returning?undefined:s,id);
  if(target==='story' && subjectOrigin.value && selected.value && shotKey(subjectOrigin.value)===shotKey(selected.value))subjectOrigin.value=undefined;
});}
async function show(target:ShotDeskPage,prev?:ShotDeskPosition){
  if(visible.value){if(target!==page.value)await openPage(target);return;}
  await act(async()=>{
    seat.value=prev?.handoff;fromHandoff.value=prev?.fromHandoff??false;subjectOrigin.value=prev?.subjectOrigin;
    try {
      await scan();const shot=prev?prev.shot:(selected.value??rows.value[0]);
      if(shot && !rows.value.some(r=>shotKey(r)===shotKey(shot))){await load();page.value='story';throw new Error('原镜头已失效，请手动选择。');}
      await transition(target,shot,prev?.subjectId);if(prev?.subjectOrigin)subjectOrigin.value=prev.subjectOrigin;
    } finally {visible.value=true;await updateHeading();}
  });
}
async function leave(){let left=false;await act(async()=>{if(!await canLeave())return;visible.value=false;handoffOpened.value=false;left=true;});return left;}
function choose(s:StudioShot){return act(async()=>{if(!await canLeave())return;await scan();await load(s);subjectOrigin.value=undefined;expanded.value=false;await updateHeading();});}
function reverse(s:StudioShot){return act(async()=>{if(!await canLeave())return;const origin=subjectOrigin.value??selected.value;await transition('story',s);subjectOrigin.value=origin&&shotKey(origin)!==shotKey(s)?origin:undefined;});}
function returnOrigin(){return act(async()=>{if(!await canLeave())return;const s=subjectOrigin.value??selected.value;await transition('story',s);subjectOrigin.value=undefined;});}
function reload(){return act(async()=>{await scan();await readIndex();if(page.value==='handoff')handoffOpened.value=true;
  if(page.value==='story' && selected.value){const s=live(selected.value);const text=await readText(s);if(!storyDirty.value)draft.value=text;original.value=text;}
});}
function handoffChange(fn:()=>Promise<void>,verify?:StudioShot){return act(async()=>{await scan();if(verify)await readText(live(verify));await fn();refreshId.value++;});}
function change(fn:()=>Promise<void>){return handoffChange(fn,selected.value);}
function handoffWork(episodeId:string,phase:PhaseId,s:StudioShot,id?:string){return act(async()=>{
  if(!await canLeave()||phase==='preview')return;
  seat.value=handoff.value?.position();await transition(phase==='script'?'story':phase,s,id,episodeId);fromHandoff.value=true;
});}
async function focus(){const s=selected.value;if(!s || !await leave())return;try{await nextTick();await props.focusNode(props.directory,s.canvasPath,s.nodeId);}catch(e){visible.value=true;error.value=studioError(e);}}
watch(()=>ready.value,r=>{if(r&&page.value==='handoff')handoffOpened.value=true;});
defineExpose({guardCamera,show,leave,flushSave,position,page,selected,visible,busy});
</script>
<style lang="scss" src="./shotDeskWorkspace.scss"></style>
