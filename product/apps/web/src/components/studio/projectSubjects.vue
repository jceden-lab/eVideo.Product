<template>
  <section><div class="versionBar"><div class="selector" role="group" aria-label="资产类型"><button :aria-pressed="!materials" @click="tab(false)">主体档案</button><button :aria-pressed="materials" @click="tab(true)">普通素材</button></div></div>
    <div v-if="managing" class="panel manage"><h2>管理主体</h2><form class="row" @submit.prevent="create"><label>主体名称 <input v-model="name" maxlength="120"/></label><label>类别 <select v-model="kind"><option v-for="k in subjectKinds" :key="k">{{k}}</option></select></label><button class="tool" :disabled="!ready || !name.trim() || !!image">建档并关联本镜</button></form>
      <template v-if="subject"><h3>{{subject.name}} · 参考图</h3><projectImagePicker v-model="image" :directory="directory"/><div class="row"><button class="tool" :disabled="!ready||!image||!!name.trim()" @click="attach">保存参考图</button><button v-if="linked" class="ghost danger" :disabled="!ready||!!image||!!name.trim()" @click="link">解除本镜关联</button></div></template></div>
    <div v-if="materials" class="panel"><h2>项目内的普通图片</h2><p class="quiet">查看文件不会创建主体或改变引用。</p><projectImagePicker v-model="preview" :directory="directory"/><projectImage v-if="preview" :directory="directory" :path="preview" :alt="preview"/></div>
    <div v-else class="workGrid"><nav class="panel index subjectIndex" aria-label="项目主体"><header><small class="kicker">PROJECT SUBJECTS</small><h3>项目主体 / {{data.subjects.length}}</h3></header><template v-for="k in subjectKinds" :key="k"><small class="category">{{k}}</small><button v-for="s in data.subjects.filter(item=>item.kind===k)" :key="s.id" class="item" :aria-pressed="s.id===chosen" @click="choose(s.id)">{{s.name}}</button></template></nav>
    <article v-if="subject" class="panel"><div class="passport"><div class="monogram" aria-hidden="true"><small>ARCHIVE</small><b>{{subject.name.slice(0,1)}}</b></div><div><small class="kicker">SUBJECT DOSSIER</small><h2>{{subject.name}}</h2><div class="meta"><span class="chip">{{subject.kind}}</span><span class="chip" :class="{ok:linked}">{{linked?'本镜已引用':'本镜未引用'}}</span></div></div></div>
      <template v-if="subject.image"><projectImage :key="refreshId" :directory="directory" :path="subject.image" :alt="subject.name"/><small class="quiet">{{subject.image}}</small></template><p v-else class="placeholder">尚无参考图。主体档案与镜头引用仍然有效。</p>
      <div class="line"></div><div class="panelHead"><h3>引用此主体的镜头</h3><small class="kicker">{{references.length}} REFERENCES</small></div>
      <button v-for="r in references" :key="shotKey(r.record)" class="linkRow" :disabled="!r.live" @click="r.live && emit('open',r.live)"><b>{{r.live?.label??r.record.label}}</b><span>{{r.record.canvasPath}}</span><span v-if="!r.live" class="chip">镜头已失效</span><span v-else-if="shotKey(r.live)===shotKey(shot)" class="chip">出发镜头</span><span>↗</span></button><p v-if="!references.length" class="quiet">尚无引用镜头。</p>
      <div class="actions"><button v-if="!linked" class="primary" :disabled="!ready||pending" @click="link">关联到本镜</button><button class="ghost" @click="emit('back')">← 返回出发镜头：{{shot.label}}</button></div></article><div v-else class="panel"><h2>{{data.subjects.length?'原主体已失效':'尚无主体档案'}}</h2><p>可选择有效主体，或在管理主体中无图建档。</p></div></div>
  </section>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';

import projectImage from './projectImage.vue';
import projectImagePicker from './projectImagePicker.vue';
import type { SubjectKind, createProjectStudio } from './projectStudio';
import { shotKey, subjectKinds, type StudioShot } from './studioCatalog';
const props=defineProps<{directory:string; studio:ReturnType<typeof createProjectStudio>; shot:StudioShot; rows:StudioShot[]; initialId?:string; managing:boolean; refreshId:number; change:(fn:()=>Promise<void>)=>Promise<boolean>}>();
const emit=defineEmits<{open:[shot:StudioShot]; back:[]; warn:[message:string]}>();
const {data,ready}=props.studio, chosen=ref(props.initialId || data.value.subjects[0]?.id), name=ref(''), kind=ref<SubjectKind>('角色'), image=ref(''), preview=ref(''), materials=ref(false), failed=ref(false);
const subject=computed(()=>data.value.subjects.find(s=>s.id===chosen.value));
const references=computed(()=>{const live=new Map(props.rows.map(s=>[shotKey(s),s]));return data.value.shots.filter(s=>s.subjectIds.includes(chosen.value ?? '')).map(record=>({record,live:live.get(shotKey(record))}));});
const linked=computed(()=>references.value.some(r=>shotKey(r.record)===shotKey(props.shot)));
const pending=computed(()=>!!name.value.trim() || !!image.value || failed.value);
function discard(){name.value=''; image.value=''; failed.value=false;}
function canSwitch(){if(!pending.value)return true;emit('warn','请先保存或放弃未保存的操作。');return false;}
function choose(id:string){if(id!==chosen.value && canSwitch()) chosen.value=id;}
function tab(value:boolean){if(value!==materials.value && canSwitch())materials.value=value;}
async function create(){failed.value=!await props.change(async()=>{chosen.value=await props.studio.createSubject(props.shot,name.value,kind.value);name.value='';});}
async function link(){const s=subject.value;if(s)failed.value=!await props.change(()=>props.studio.setReference(props.shot,s.id,!linked.value));}
async function attach(){const s=subject.value;if(s)failed.value=!await props.change(async()=>{await props.studio.setImage(s.id,image.value);image.value='';});}
defineExpose({pending,discard,chosen});
</script>
