<template>
  <div class="handoffDesk">
    <section v-if="managing || !episodes.length" class="panel manage"><h2>剧集管理</h2><div class="row"><label v-if="episodes.length">当前剧集 <select v-model="episodeId" :disabled="pending"><option v-if="!episode" disabled value="">请选择剧集</option><option v-for="e in episodes" :key="e.id" :value="e.id">{{e.name}}</option></select></label>
      <form class="row" @submit.prevent="create"><label>新集名称 <input v-model="name" maxlength="80" :disabled="noteDirty" /></label><button class="tool" :disabled="!ready || !name.trim() || noteDirty">建集</button></form></div>
      <div v-if="episode" class="row"><label>未分集镜头 <select v-model="unassignedKey" :disabled="pending"><option value="">选择镜头</option><option v-for="s in available" :key="shotKey(s)" :value="shotKey(s)">{{s.label}} · {{s.canvasPath}}</option></select></label><button class="tool" :disabled="!ready || pending || !availableShot" @click="assign">归入本集</button><button v-if="member" class="ghost danger" :disabled="!ready || pending" @click="confirmDetach">移出本集</button></div>
    </section>
    <template v-if="episode"><section v-if="live" class="hero"><div class="heroBody"><small class="kicker">ACTIVE SHOT / 当前镜头</small><h2>{{live.label}}</h2><div class="meta">{{episode.name}} <span>交给　<b>{{phase.owner}}</b></span></div></div><div class="heroFrame"><template v-if="adoptedVersion"><projectImage :key="refreshId" :directory="directory" :path="snapshotPath(adoptedVersion)" :digest="adoptedVersion.digest" :alt="live.label+' · 已采用画面'"/><small>已采用 / V{{member!.versions.indexOf(adoptedVersion)+1}}</small></template><span v-else>尚无采用画面</span></div></section>
    <phaseRail numbersOnly :selected="phaseIndex" :captions="productionPhases.map(p=>episode?.handoffs[p.id]?'已登记':'未登记')" :disabled="pending" @select="choosePhase" />
    <div class="two"><section class="panel"><div class="panelHead"><h2>{{phase.label}}交接单</h2><span class="chip" :class="{ok:saved}">{{saved?'已保存':'未登记'}}</span></div><template v-if="saved"><small class="quiet">上次已保存 · {{savedRow?.label}} · {{saved.canvasPath}}</small><p class="receipt">{{saved.note || '未填写说明'}}</p><p v-if="!savedUsable" class="alert" role="status">原交接镜头已失效或移出本集。记录保留，不打开其他镜头。</p></template><p v-else>本环节尚无已保存的交接。</p>
      <div class="line"></div><div class="panelHead"><h3>本镜依据</h3><label v-if="members.length" class="quiet">交接镜头 <select v-model="target" :disabled="noteDirty || !!name.trim()"><option v-if="!member" :value="target" disabled>请重选</option><option v-for="s in members" :key="shotKey(s)" :value="shotKey(s)">{{liveMap.get(shotKey(s))?.label??s.label}}{{liveMap.has(shotKey(s))?'':'（已失效）'}}</option></select></label></div>
      <p v-if="!members.length">本集尚未排镜，请从剧集管理归入镜头。</p><p v-else-if="!live" role="status">镜头已失效或已移出，请重选本集镜头。</p>
      <template v-if="live"><div v-if="phase.id==='subjects' && member?.subjectIds.length" class="row"><button v-for="sub in linked" :key="sub.id" class="refButton" :disabled="pending || !ready" @click="emit('work',episode.id,phase.id,live,sub.id)">{{sub.kind}}　{{sub.name}} ↗</button></div>
        <template v-else><p class="evidence" role="status">{{evidence}}</p><button v-if="phase.id!=='preview'" class="ghost" :disabled="pending || !ready" @click="emit('work',episode.id,phase.id,live)">{{phase.action}} ↗</button></template></template>
      <p v-if="phase.id==='preview'" class="quiet">09 时间线尚未启用。只登记准备，不播放、不派任务。</p></section>
      <section v-if="live" class="panel"><div class="panelHead"><h2>本次交接说明</h2><small v-if="noteDirty" class="dirty">● 未保存</small></div><textarea v-model="note" class="field" aria-label="本次交接说明" rows="4" maxlength="2000" :disabled="!!name.trim()"/><div class="actions"><button class="primary" :disabled="!ready || !!name.trim() || !changed" @click="commit">保存交接</button></div></section></div></template>
    <section v-else class="panel"><h2>{{episodes.length?'尚未选择剧集':'项目尚未建集'}}</h2><p>在剧集管理中选择或建立剧集；不会自动归入现有镜头。</p></section>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import projectImage from './projectImage.vue';
import type { HandoffPosition } from './shotDeskPages';
import { ElMessageBox } from 'element-plus';
import phaseRail from './phaseRail.vue';
import { productionPhases, type PhaseId } from './productionPhases';
import { shotKey, type StudioShot } from './studioCatalog';
import { snapshotPath, studioError, type createProjectStudio } from './projectStudio';
const props = defineProps<{
  studio: ReturnType<typeof createProjectStudio>; rows: StudioShot[]; directory:string; managing:boolean; initial?:HandoffPosition; initialShot?:StudioShot; refreshId:number;
  readText:(s:StudioShot)=>Promise<string>; run:(fn:()=>Promise<void>, verify?:StudioShot)=>Promise<boolean>;
}>();
const emit = defineEmits<{back:[]; work:[episode:string, phase:PhaseId, shot:StudioShot, subjectId?:string]}>();
const {data,ready} = props.studio;
const episodes = computed(()=>data.value.episodes ?? []);
const initialKey=props.initialShot && shotKey(props.initialShot);
const initialEpisode=initialKey && data.value.shots.find(s=>shotKey(s)===initialKey)?.episodeId;
const episodeId = ref(props.initial?.episodeId ?? (props.initialShot ? initialEpisode || '' : episodes.value[0]?.id || '')), phaseIndex = ref(props.initial?.phase ?? 0), selection=ref(props.initial?.target ?? (initialEpisode?initialKey:'') ?? ''), unassignedKey=ref('');
const episode=computed(()=>episodes.value.find(e=>e.id===episodeId.value)), phase=computed(()=>productionPhases[phaseIndex.value]!);
const liveMap=computed(()=>new Map(props.rows.map(s=>[shotKey(s),s])));
const records=computed(()=>new Map(data.value.shots.map(s=>[shotKey(s),s])));
const available=computed(()=>props.rows.filter(s=>!records.value.get(shotKey(s))?.episodeId));
const availableShot=computed(()=>available.value.find(s=>shotKey(s)===unassignedKey.value));
const members=computed(()=>episode.value ? data.value.shots.filter(s=>s.episodeId===episode.value!.id) : []);
const saved=computed(()=>episode.value?.handoffs[phase.value.id]);
const savedRow=computed(()=>saved.value && records.value.get(shotKey(saved.value)));
const savedUsable=computed(()=>savedRow.value?.episodeId===episodeId.value && !!saved.value && liveMap.value.has(shotKey(saved.value)));
const target=computed({ get:()=>selection.value || (saved.value ? shotKey(saved.value) : members.value[0] ? shotKey(members.value[0]) : ''), set:(v:string)=>{selection.value=v;} });
const member=computed(()=>members.value.find(s=>shotKey(s)===target.value));
const live=computed(()=>member.value && liveMap.value.get(target.value));
const name=ref(''), draft=ref<string>(), failed=ref(false);
const note=computed({ get:()=>draft.value ?? saved.value?.note ?? '', set:(v:string)=>{selection.value=target.value;draft.value=v;} });
const noteDirty=computed(()=>note.value!==(saved.value?.note ?? ''));
const changed=computed(()=>!saved.value || target.value!==shotKey(saved.value) || noteDirty.value);
const pending=computed(()=>!!name.value.trim() || noteDirty.value || failed.value);
function discard(){name.value=''; draft.value=undefined; selection.value=''; failed.value=false;}

watch(episodeId,()=>{selection.value='';unassignedKey.value='';draft.value=undefined;},{flush:'sync'});
function choosePhase(index:number){
  if(index===phaseIndex.value || pending.value)return;
  const previous=target.value;
  phaseIndex.value=index;
  // 已登记环节以自己的交接镜头为准；尚无记录时沿用刚查看的本集镜头。
  selection.value=!saved.value && members.value.some(s=>shotKey(s)===previous) ? previous : '';
  draft.value=undefined;
}
const scriptText=ref('');
watch(()=>[phase.value.id, target.value, !!live.value, props.refreshId] as const, async (_,__,cleanup)=>{
  let current=true;cleanup(()=>{current=false;});scriptText.value='';const s=live.value;
  if(!s || phase.value.id!=='script')return;
  scriptText.value='正在读取镜头正文…';
  try { const text=await props.readText(s);if(current)scriptText.value=text.trim() || '正文尚为空。'; }
  catch(e){if(current)scriptText.value=`正文不可读：${studioError(e)}`;}
},{immediate:true});
const evidence=computed(()=>{
  const row=member.value;if(!row)return '';
  if(phase.value.id==='script')return scriptText.value;
  if(phase.value.id==='subjects')return data.value.subjects.filter(s=>row.subjectIds.includes(s.id)).map(s=>`${s.kind} · ${s.name}`).join('、') || '本镜尚未关联主体。';
  const adopted=row.adopted ? `已采用 V${row.versions.findIndex(v=>v.id===row.adopted)+1}` : '未采用版本';
  return phase.value.id==='versions' ? `${row.versions.length} 个版本 · ${adopted}` : `预演准备依据：${adopted}（不代表预演完成）`;
});
async function create(){const title=name.value;failed.value=!await props.run(async()=>{episodeId.value=await props.studio.createEpisode(title);name.value='';});}
async function assign(){const s=availableShot.value,id=episodeId.value;if(!s)return;failed.value=!await props.run(async()=>{await props.studio.assignShot(id,s,true);unassignedKey.value='';selection.value=shotKey(s);},s);}
async function detach(){const s=member.value,id=episodeId.value;if(!s)return;failed.value=!await props.run(async()=>{await props.studio.assignShot(id,s,false);selection.value='';});}
async function commit(){const s=live.value,id=episodeId.value,phaseId=phase.value.id,text=note.value;if(!s)return;
  // 即使重新读取时他人已更换交接镜头，当前草稿仍归原镜头。
  selection.value=shotKey(s);draft.value=text;failed.value=!await props.run(async()=>{await props.studio.saveHandoff(id,phaseId,s,text);draft.value=undefined;},s);}
const linked=computed(()=>data.value.subjects.filter(s=>member.value?.subjectIds.includes(s.id)));
const adoptedVersion=computed(()=>member.value?.versions.find(v=>v.id===member.value?.adopted));
function position():HandoffPosition{return {episodeId:episodeId.value,phase:phaseIndex.value,target:target.value};}
async function confirmDetach(){if(await ElMessageBox.confirm('只解除本镜归属，交接记录、主体和版本保留。','移出本集',{confirmButtonText:'确认移出',cancelButtonText:'取消'}).then(()=>true,()=>false))await detach();}
defineExpose({pending,discard,position,episode,live});
</script>
