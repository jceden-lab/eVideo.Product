<template>
  <div class="cameraDesk">
    <fieldset :disabled="working" :aria-busy="working">
      <div class="bindingBar"><label>本镜布景 <select aria-label="本镜布景" :value="requested?shotKey(requested):''" @change="selectScene(($event.target as HTMLSelectElement).value)"><option disabled value="">选择项目内已有白模</option><option v-if="requested && !scenes.some(s=>shotKey(s)===shotKey(requested!))" :value="shotKey(requested)">已失效 · {{requested.label}}</option><option v-for="s in scenes" :key="shotKey(s)" :value="shotKey(s)">{{s.label}} · {{s.canvasPath}}</option></select></label>
        <label v-if="model && draft">取景对象 <select aria-label="取景对象" :value="draft.objectId??''" @change="focusObject(($event.target as HTMLSelectElement).value || null)"><option value="">场景注视点</option><option v-if="missingObject" :value="draft.objectId!">原对象已失效，请重选</option><option v-for="o in stage?.objects" :key="o.id" :value="o.id">{{o.name}}</option></select></label>
        <button class="ghost" @click="reload">重新读取</button></div>
      <p v-if="error" class="notice" role="alert">{{error}}</p>
      <section v-if="changed" class="emptyStage"><small class="kicker">STAGE REVISION</small><h2>原布景已修改</h2><p>已记下的机位数值保留；未自动套用到新布景。</p><button class="tool" @click="applyRevision">在新版布景中试摆</button></section>
      <template v-else-if="model && draft && stage">
        <cameraViews :key="viewKey" :model="model" :poses="draft.poses" :active="draft.active" :partial="partial" :aimLabel="stage.objects.find(o=>o.id===draft?.objectId)?.name??'场景注视点'" @object="focusObject" @camera="activate" @rendered="s=>renderProblem=s"/>
        <p v-if="renderProblem || missingObject" class="notice" role="status">{{missingObject?'取景对象已消失，请明确重选；不会自动跟随同名物体。':renderProblem}}</p>
        <div class="controlGrid"><section class="controlCard"><div class="panelHead"><h3>机位方案</h3><small>同一镜头 · 三处站位</small></div><div class="presetList"><button v-for="(c,i) in presets" :key="i" :aria-pressed="draft.active===i" :aria-label="`C${i+1} ${c.label}`" @click="activate(i)"><span><b>C0{{i+1}}</b><small>{{draft.poses[i].mm}} mm</small></span><strong>{{c.label}}</strong></button></div></section>
          <section class="controlCard"><div class="panelHead"><h3>微调取景</h3><button class="ghost" @click="reset">还原当前机位</button></div><label v-for="k in knobs" :key="k.key" class="knob">{{k.name}}<input type="range" :min="k.min" :max="k.max" step="1" :aria-label="k.name" :value="draft.poses[draft.active][k.key]" @input="adjust(k.key,Number(($event.target as HTMLInputElement).value))"/><output>{{draft.poses[draft.active][k.key]}}{{k.unit}}</output></label></section></div>
        <label v-if="partial" class="partialAck"><input v-model="ack" type="checkbox"/> 已核对缺项，按当前可见布景记下</label>
      </template>
      <section v-else class="emptyStage"><small class="kicker">LOCAL STAGE　/　本镜布景</small><h2>{{working?'正在读取…':!requested?'本镜尚未绑定白模':stage?'没有可显示的白模物体':'布景不可用'}}</h2><p v-if="!working">{{partial || (requested?'可从上方重新选择项目内的布景。':scenes.length?'从上方选择场景，在本镜试摆后再保存。':'当前项目没有已保存的白模节点。')}}</p></section>
      <div class="cameraStatus"><div class="cameraReference"><projectImage v-if="adopted" :key="referenceRead" :directory="directory" :path="snapshotPath(adopted)" :digest="adopted.digest" alt="本镜已采用版本"/><div><small>项目版本 · 只读</small><b>{{!referenceReady?'版本索引不可用':adopted?`已采用 V${versionNumber}`:'未采用参考'}}</b></div></div><div class="actions"><span class="quiet" role="status">{{reading?'正在读取本镜方案…':pending?'试摆未记下':disk?'本镜方案已记下':'本镜暂无方案'}}</span><button class="primary" :disabled="!canSave" @click="save">记下本镜方案</button></div></div>
      <div v-if="disk" class="diskNote"><small class="kicker">已存记录</small> {{disk.scene.label}} · C0{{disk.active+1}} · {{disk.poses[disk.active].mm}} mm · 环绕 {{disk.poses[disk.active].orbit}}° <span v-if="pending && !reading">／上方是尚未保存的本镜草稿</span></div>
    </fieldset>
    <Teleport to="body"><dialog ref="dialog" class="cameraLeave" aria-labelledby="leaveCameraTitle" @cancel="settle(false)"><h3 id="leaveCameraTitle">本镜试摆尚未保存</h3><p>修改只属于「{{shot.label}}」。</p><div><button autofocus @click="settle(false)">留在本镜</button><button @click="dropAndLeave">放弃并继续</button><button :disabled="!canSave" @click="saveAndLeave">记下并继续</button></div></dialog></Teleport>
  </div>
</template>
<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref,shallowRef} from 'vue';
import {disposeObject} from '../../../../../packages/nodes/trumanMap/src/sceneResources';
import {cameraNotebook,readCameraStage,type CameraNote,type CameraStage,type ViewPose} from './cameraNotebook';
import {buildCameraSet,orbitPose,presets,type CameraSet} from './cameraGeometry';
import {shotKey,type StudioShot} from './studioCatalog';
import {studioError,snapshotPath,type ShotRecord} from './projectStudio';
import cameraViews from './cameraViews.vue';
import projectImage from './projectImage.vue';
const props=defineProps<{directory:string;shot:StudioShot;scenes:StudioShot[];record?:ShotRecord;referenceReady:boolean;rescan:()=>Promise<void>;verify:(scene:StudioShot)=>Promise<void>}>();
const directory=props.directory, shot={canvasPath:props.shot.canvasPath,nodeId:props.shot.nodeId,label:props.shot.label},book=cameraNotebook(directory);
const knobs=[{key:'mm',name:'焦距',min:12,max:200,unit:' mm'},{key:'orbit',name:'环绕',min:-30,max:30,unit:'°'}] as const;
const disk=shallowRef<CameraNote>(), draft=shallowRef<CameraNote>(), requested=shallowRef<StudioShot>(),stage=shallowRef<CameraStage>(), model=shallowRef<CameraSet>();
const working=ref(false),reading=ref(false),ready=ref(false),error=ref(''),renderProblem=ref(''),changed=ref(false),ack=ref(false),viewKey=ref(0),referenceRead=ref(0);let alive=true;
const pending=computed(()=>JSON.stringify(draft.value)!==JSON.stringify(disk.value) || (requested.value?shotKey(requested.value):'')!==(disk.value?shotKey(disk.value.scene):''));
const partial=computed(()=>stage.value?.omitted.length?`部分布景 · 未显示：${stage.value.omitted.join('、')}`:'');
const missingObject=computed(()=>!!draft.value?.objectId && !model.value?.objects.has(draft.value.objectId));
const canSave=computed(()=>ready.value && !working.value && pending.value && !!draft.value && !!model.value && !renderProblem.value && !changed.value && !missingObject.value && (!partial.value || ack.value));
const adopted=computed(()=>props.referenceReady?props.record?.versions.find(v=>v.id===props.record?.adopted):undefined);
const versionNumber=computed(()=>(props.record?.versions.indexOf(adopted.value!)??-1)+1);
function clearStage(){if(model.value)disposeObject(model.value.root);model.value=undefined;stage.value=undefined;changed.value=false;ack.value=false;renderProblem.value='正在准备取景…';viewKey.value++;}
function showStage(value:CameraStage,keep?:CameraNote){stage.value=value;if(!value.objects.length)return;model.value=buildCameraSet(value);
  draft.value=keep?{...keep,revision:value.revision}:{shot,scene:requested.value!,revision:value.revision,objectId:null,poses:model.value.poses(null),active:0};}
async function open(ref:StudioShot,keep?:CameraNote){clearStage();requested.value={canvasPath:ref.canvasPath,nodeId:ref.nodeId,label:ref.label};draft.value=keep;
  const value=await readCameraStage(directory,ref);if(!alive)return;
  if(keep && value.revision!==keep.revision){stage.value=value;changed.value=true;return;}showStage(value,keep);}
async function run(fn:()=>Promise<void>){if(working.value)return false;working.value=true;error.value='';try{await fn();return true;}catch(e){if(alive)error.value=`机位操作未完成：${studioError(e)}`;return false;}finally{working.value=false;}}
function reload(){return run(async()=>{
  const hadDraft=pending.value,keep=hadDraft?draft.value:undefined,prior=hadDraft?requested.value:undefined;
  reading.value=true;ready.value=false;
  try {
    await book.read();if(!alive)return;
    disk.value=book.get(shot);ready.value=true;
    if(!hadDraft){draft.value=disk.value;requested.value=disk.value?.scene;}
    await props.rescan();if(!alive)return;referenceRead.value++;
    const ref=prior??disk.value?.scene;
    if(ref)await open(ref,prior?keep:disk.value);else{clearStage();requested.value=undefined;draft.value=undefined;}
  }finally{reading.value=false;}
});}
function selectScene(key:string){const s=props.scenes.find(s=>shotKey(s)===key);if(s)void run(()=>open(s,disk.value && shotKey(s)===shotKey(disk.value.scene)?disk.value:undefined));}
function applyRevision(){if(stage.value && draft.value){const s=stage.value,old=draft.value;clearStage();try{showStage(s,old);}catch(e){error.value=studioError(e);}}}
function activate(i:number){if(draft.value)draft.value={...draft.value,active:i};}
function focusObject(id:string|null){const n=draft.value,m=model.value;if(!n||!m||id && !m.objects.has(id))return;
  draft.value={...n,objectId:id,poses:m.poses(id).map((p,i)=>orbitPose({...p,mm:n.poses[i].mm},n.poses[i].orbit))};}
function replacePose(p:ViewPose){const n=draft.value!;draft.value={...n,poses:n.poses.map((prev,i)=>i===n.active?p:prev)};}
function adjust(key:'mm'|'orbit',v:number){const n=draft.value!;replacePose(key==='mm'?{...n.poses[n.active],mm:v}:orbitPose(n.poses[n.active],v));}
function reset(){const n=draft.value!;if(model.value)replacePose(model.value.poses(n.objectId)[n.active]);}
function save(){if(!canSave.value){error.value='请先核对布景和当前取景，再保存。';return Promise.resolve(false);}const n=draft.value!;
  return run(async()=>{await props.verify(n.scene);const fresh=await readCameraStage(directory,n.scene);if(!alive)return;
    if(fresh.revision!==n.revision){clearStage();stage.value=fresh;changed.value=true;throw new Error('布景在试摆后被修改，未写入方案。');}
    try{await book.save(n);}catch(e){ready.value=false;throw e;}if(alive){disk.value=n;draft.value=n;}});}
function discard(){if(working.value)return;return run(async()=>{const n=disk.value;requested.value=n?.scene;draft.value=n;clearStage();if(n)await open(n.scene,n);});}
const dialog=ref<HTMLDialogElement>();let answer:((ok:boolean)=>void)|undefined;
function settle(ok:boolean){dialog.value?.close();answer?.(ok);answer=undefined;}
async function dropAndLeave(){await discard();settle(true);}
async function saveAndLeave(){const ok=await save();settle(ok);}
function guard(){if(working.value || answer)return Promise.resolve(false);if(!pending.value)return Promise.resolve(true);dialog.value!.showModal();return new Promise<boolean>(resolve=>{answer=resolve;});}
function beforeUnload(e:BeforeUnloadEvent){if(pending.value || working.value){e.preventDefault();e.returnValue='';}}
onMounted(()=>{window.addEventListener('beforeunload',beforeUnload);void reload();});onBeforeUnmount(()=>{alive=false;window.removeEventListener('beforeunload',beforeUnload);settle(false);clearStage();});
defineExpose({pending,working,save,discard,guard});
</script>
<style lang="scss" src="./cameraDesk.scss"></style>
