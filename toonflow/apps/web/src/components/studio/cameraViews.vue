<template>
  <div class="cameraViews" :class="{showPlan:tab==='plan'}">
    <div class="viewTabs" role="group" aria-label="白模视图"><button :aria-pressed="tab==='monitor'" @click="tab='monitor'">取景</button><button :aria-pressed="tab==='plan'" @click="tab='plan'">俯视</button></div>
    <section class="viewCard monitor"><header><div><small class="kicker">VIEWFINDER　/　16:9</small><h3>取景监视器</h3></div><button class="tool" :aria-pressed="guides" @click="guides=!guides">三分线</button></header>
      <div class="picture"><div class="filmGate"><canvas ref="monitor" width="800" height="450" aria-label="当前机位白模取景，亦可在取景对象列表中选择" @click="pick($event,false)"/><i v-if="guides" class="guides"/><span class="frameTag">C0{{active+1}}　{{poses[active].mm}} mm</span></div></div>
      <footer>{{partial || '本地白模'}}<span>水平视角 {{horizontal}}°</span></footer></section>
    <section class="viewCard plan"><header><div><small class="kicker">FLOOR PLAN　/　XZ</small><h3>俯视摆位</h3></div><small>正交视图</small></header>
      <div class="picture"><div class="plotGate"><canvas ref="map" width="480" height="360" aria-label="场景俯视摆位" @click="pick($event,true)"/><svg viewBox="0 0 480 360" aria-hidden="true"><polygon :points="cone" fill="#d5b87933" stroke="#e8cb8f"/><circle :cx="aim.x" :cy="aim.y" r="4" fill="#ecd292"/><text :x="aim.x+7" :y="aim.y-5" fill="white" font-size="12" stroke="#263531" stroke-width="2" paint-order="stroke">{{aimLabel}}</text></svg>
        <button v-for="(p,i) in markers" :key="i" class="mapPin" :style="{left:`${p.x/4.8}%`,top:`${p.y/3.6}%`}" :aria-label="`俯视选择 C${i+1}`" :aria-pressed="active===i" @click="emit('camera',i)">{{i+1}}</button></div></div>
      <footer>{{partial || '本地白模'}}<span>点机位标记切换</span></footer></section>
  </div>
</template>
<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import {Scene,HemisphereLight,DirectionalLight,PerspectiveCamera,OrthographicCamera,WebGLRenderer,Vector3,Vector2,Raycaster,Box3,GridHelper} from 'three';
import {framingFov} from '../../../../../packages/nodes/trumanMap/src/framingLens';
import type {Object3D} from 'three';
import type {CameraSet} from './cameraGeometry';
import type {ViewPose} from './cameraNotebook';
const props=defineProps<{model:CameraSet;poses:ViewPose[];active:number;partial:string;aimLabel:string}>();
const emit=defineEmits<{camera:[number];object:[string];rendered:[string]}>();
const monitor=ref<HTMLCanvasElement>(),map=ref<HTMLCanvasElement>(),tab=ref('monitor'),guides=ref(true),markers=ref<{x:number;y:number}[]>([]),cone=ref(''),aim=ref({x:0,y:0});
const scene=new Scene(),eye=new PerspectiveCamera(),top=new OrthographicCamera(),ray=new Raycaster(),aspect=16/9;
const horizontal=computed(()=>(2*Math.atan(18/props.poses[props.active].mm)*180/Math.PI).toFixed(1));
let renderer:WebGLRenderer|undefined,grid:GridHelper|undefined,sample:CanvasRenderingContext2D|null;
function report(e:unknown){emit('rendered',`白模渲染失败：${e instanceof Error?e.message:String(e)}`);}
function lost(e:Event){e.preventDefault();report('图形上下文已失效，请重新读取。');}
function draw(){if(!renderer||!monitor.value||!map.value)return;
  try {const {model,poses,active}=props,p=poses[active];if(renderer.getContext().isContextLost())throw new Error('图形上下文不可用');
    const far=Math.max(50,model.extent*20,...poses.map(f=>new Vector3().copy(f.position).distanceTo(model.bounds.getCenter(new Vector3()))*4));
    eye.fov=framingFov(p.mm,aspect);eye.aspect=aspect;eye.near=.01;eye.far=far;eye.position.copy(p.position);eye.lookAt(p.target.x,p.target.y,p.target.z);eye.updateProjectionMatrix();
    if(grid)grid.visible=false;renderer.setSize(800,450,false);renderer.render(scene,eye);
    const ctx=monitor.value.getContext('2d')!;ctx.clearRect(0,0,800,450);ctx.drawImage(renderer.domElement,0,0);
    sample!.clearRect(0,0,80,45);sample!.drawImage(monitor.value,0,0,80,45);const pixels=sample!.getImageData(0,0,80,45).data;
    const visible=pixels.some((v,i)=>i%4===3 && v>0);
    const b=new Box3().copy(model.bounds);poses.forEach(f=>{b.expandByPoint(new Vector3().copy(f.position));b.expandByPoint(new Vector3().copy(f.target));});
    const center=b.getCenter(new Vector3()),size=b.getSize(new Vector3()),h=Math.max(1,size.z,size.x/(4/3))*.64;
    top.left=-h*4/3;top.right=h*4/3;top.top=h;top.bottom=-h;top.near=.01;top.far=far*3+size.y;top.position.set(center.x,b.max.y+far,center.z);top.up.set(0,0,-1);top.lookAt(center);top.updateProjectionMatrix();
    if(grid)grid.visible=true;renderer.setSize(480,360,false);renderer.render(scene,top);const m=map.value.getContext('2d')!;m.clearRect(0,0,480,360);m.drawImage(renderer.domElement,0,0);
    const project=(v:Vector3)=>{v.project(top);return {x:(1+v.x)*240,y:(1-v.y)*180};};aim.value=project(new Vector3().copy(p.target));markers.value=poses.map(f=>project(new Vector3().copy(f.position)));
    const x=p.target.x-p.position.x,z=p.target.z-p.position.z,len=Math.hypot(x,z),d=Math.min(len,h*.9),a=Math.atan2(x,z),fov=Math.atan(18/p.mm);
    cone.value=[markers.value[active],...[-1,1].map(s=>project(new Vector3(p.position.x+Math.sin(a+s*fov)*d,0,p.position.z+Math.cos(a+s*fov)*d)))].map(v=>`${v.x},${v.y}`).join(' ');
    emit('rendered',visible?'':'当前机位没有可见物体，请调整取景对象或还原机位。');
  }catch(e){report(e);}}
function pick(e:MouseEvent,plan:boolean){const r=(e.currentTarget as HTMLCanvasElement).getBoundingClientRect();ray.setFromCamera(new Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),plan?top:eye);let obj:Object3D|undefined=ray.intersectObjects(props.model.root.children,true)[0]?.object;while(obj && !obj.userData.pickId)obj=obj.parent??undefined;if(obj)emit('object',obj.userData.pickId);}
onMounted(()=>{try{renderer=new WebGLRenderer({antialias:true,alpha:true});renderer.domElement.addEventListener('webglcontextlost',lost);renderer.setClearColor(0,0);const tiny=document.createElement('canvas');tiny.width=80;tiny.height=45;sample=tiny.getContext('2d',{willReadFrequently:true});
  scene.add(props.model.root,new HemisphereLight(0xfff6e5,0x718283,2.1));const sun=new DirectionalLight(0xffefcf,2.3);sun.position.set(-5,9,7);scene.add(sun);
  grid=new GridHelper(props.model.extent*4,32,0x66766d,0x46584f);grid.position.copy(props.model.bounds.getCenter(new Vector3()));grid.position.y=props.model.bounds.min.y-.02;scene.add(grid);draw();}catch(e){report(e);}});
watch(()=>[props.poses,props.active],draw,{deep:true,flush:'post'});
onBeforeUnmount(()=>{scene.remove(props.model.root);grid?.dispose();if(renderer){renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.dispose();renderer.forceContextLoss();}});
</script>
