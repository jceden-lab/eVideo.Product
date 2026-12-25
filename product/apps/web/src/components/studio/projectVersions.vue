<template>
  <section><div v-if="managing" class="panel manage"><h2>从项目图片建立版本</h2><projectImagePicker v-model="image" :directory="directory"/><button class="tool" :disabled="!ready || !image" @click="add">建立候选版本</button><small class="quiet"> 不会自动采用，也不覆盖原图。</small></div>
    <div v-if="!versions.length" class="panel"><h2>本镜尚无版本</h2><p>选择「添加版本」，从项目内已有图片建立独立快照。</p></div>
    <template v-else><div class="versionBar"><div><small class="kicker">{{shot.label}}</small><h2>画面版本 <small>/ {{versions.length}} 版</small></h2></div><div class="selector" role="group" aria-label="查看版本"><button v-for="(v,i) in versions" :key="v.id" :aria-label="`查看 V${i+1}`" :aria-pressed="v.id===viewed" @click="inspect=v.id">V{{i+1}}</button></div></div>
      <div class="frames"><figure v-for="id in pair" :key="id" class="frame" :class="{inspecting:id===viewed}"><header><b>V{{number(id)}}</b><div class="meta"><span class="chip" :class="{view:id===viewed}">{{id===viewed?'正在查看':'对照版'}}</span><span v-if="id===record?.adopted" class="chip ok">✓ 已采用</span></div></header><projectImage :key="refreshId" :directory="directory" :path="snapshotPath(byId.get(id)!)" :digest="byId.get(id)!.digest" :alt="`${shot.label} · V${number(id)}`"/><figcaption><span>{{byId.get(id)!.source}}</span><small>项目内快照</small></figcaption></figure></div>
      <div class="compareFoot"><div><strong role="status">正在查看 V{{number(viewed)}} · {{record?.adopted?`已采用 V${number(record.adopted)}`:'未采用'}}</strong><div class="quiet">查看不更改采用结果。</div></div><div class="row"><label v-if="versions.length>2" class="desktopOnly">对照 <select v-model="compareTo"><option value="">自动</option><option v-for="v in versions.filter(v=>v.id!==viewed)" :key="v.id" :value="v.id">V{{number(v.id)}}</option></select></label><button class="primary" :disabled="!ready || !viewed || viewed===record?.adopted || !!image" @click="adopt">{{viewed===record?.adopted?'已采用':'采用'}} V{{number(viewed)}}</button></div></div>
    </template>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import projectImage from './projectImage.vue';
import projectImagePicker from './projectImagePicker.vue';
import { snapshotPath, type ShotRecord, type createProjectStudio } from './projectStudio';
import type { StudioShot } from './studioCatalog';
const props=defineProps<{directory:string; studio:ReturnType<typeof createProjectStudio>; shot:StudioShot; record?:ShotRecord; managing:boolean; refreshId:number; change:(fn:()=>Promise<void>)=>Promise<boolean>}>();
const emit=defineEmits<{back:[]}>();
const {ready}=props.studio, image=ref(''), inspect=ref(''), compareTo=ref(''), failed=ref(false);
const versions=computed(()=>props.record?.versions ?? []), byId=computed(()=>new Map(versions.value.map(v=>[v.id,v])));
const viewed=computed(()=>byId.value.has(inspect.value)?inspect.value:props.record?.adopted || versions.value[0]?.id || '');
watch(viewed, id=>{if(compareTo.value===id)compareTo.value='';});
const pair=computed(()=>{
  const other=[compareTo.value,props.record?.adopted,...byId.value.keys()].find(id=>id && id!==viewed.value && byId.value.has(id));
  return other ? [other,viewed.value] : [viewed.value];
});
function number(id:string){return versions.value.findIndex(v=>v.id===id)+1;}
async function add(){failed.value=!await props.change(async()=>{inspect.value=await props.studio.addVersion(props.shot,image.value);image.value='';});}
async function adopt(){const v=byId.value.get(viewed.value);if(v)failed.value=!await props.change(()=>props.studio.adopt(props.shot,v));}
const pending=computed(()=>!!image.value || failed.value);
function discard(){image.value=''; failed.value=false;}
defineExpose({pending,discard});
</script>
