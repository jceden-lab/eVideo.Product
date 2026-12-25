import useWorkspaceFiles, {type TextSnapshot} from '@/lib/workspaceFiles';
import {emptyIndex, parseIndex, safePath, studioError} from './projectStudio';
import {shotKey, type StudioShot} from './studioCatalog';
import {primitiveShapes, type SceneObject, type Vector3Value} from '../../../../../packages/nodes/trumanMap/src/sceneDocument';
import {focalLimits} from '../../../../../packages/nodes/trumanMap/src/framingLens';

export type Point = Vector3Value;
export type ViewPose = { position: Point; target: Point; mm: number; orbit: number };
export type CameraNote = { shot: StudioShot; scene: StudioShot; revision: string; active: number; poses: ViewPose[]; objectId: string | null };
export type CameraStage = { objects: SceneObject[]; omitted: string[]; target: Point; revision: string };
const folder = 'eVideoStudio', file = 'cameraDesk.json', path = `${folder}/${file}`;
const inRange = (v: unknown, min:number, max:number): v is number => typeof v==='number' && Number.isFinite(v) && v>=min && v<=max;
const point = (p: Point | undefined, min=-1e6, max=1e6) => !!p && [p.x,p.y,p.z].every(v=>inRange(v,min,max));
const identifier = (v: unknown): v is string => typeof v==='string' && v.length>0 && v.length<=4096;
const identity = (s: StudioShot) => s && safePath(s.canvasPath) && /\.json$/i.test(s.canvasPath) && safePath(s.nodeId) && !s.nodeId.includes('/') && typeof s.label==='string';
const validNote = (n: CameraNote) => n && identity(n.shot) && identity(n.scene) && typeof n.revision==='string' && /^[a-f0-9]{64}$/.test(n.revision) && Number.isInteger(n.active) && inRange(n.active,0,2) && (n.objectId===null || identifier(n.objectId)) && Array.isArray(n.poses) && n.poses.length===3 && n.poses.every(p=>p && point(p.position) && point(p.target) && Math.hypot(p.position.x-p.target.x,p.position.y-p.target.y,p.position.z-p.target.z)>1e-6 && inRange(p.mm,focalLimits.min,focalLimits.max) && inRange(p.orbit,-30,30));
function parseNotes(text:string): CameraNote[] {
  const data=JSON.parse(text);
  if(data?.format!=='eVideoCameraDesk/1' || !Array.isArray(data.notes) || !data.notes.every(validNote) || new Set(data.notes.map((n:CameraNote)=>shotKey(n.shot))).size!==data.notes.length) throw new Error('机位文件损坏或格式不受支持，未覆盖原件。');
  return data.notes;
}
const serialize=(v:unknown)=>JSON.stringify(v,null,2)+'\n';
async function hash(text:string) {return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
async function readNode(directory:string, ref:StudioShot, type:string) {
  if(!identity(ref)) throw new Error('无效的项目节点标识。');
  const canvas=await useWorkspaceFiles(directory).readJson<{toonflowCanvas?:boolean;nodes?:{id:string;type:string;data:Record<string,unknown>}[]}>(ref.canvasPath);
  const nodes=canvas?.toonflowCanvas===true && Array.isArray(canvas.nodes)?canvas.nodes.filter(n=>n?.id===ref.nodeId):[];
  if(nodes.length!==1 || nodes[0].type!==type || !nodes[0].data) throw new Error(`节点「${ref.label}」已失效，请手动重新选择。`);
  return nodes[0].data;
}
export async function readCameraStage(directory:string, scene:StudioShot): Promise<CameraStage> {
  const node=await readNode(directory,scene,'remote-trumanMap');
  let value, revision:string;
  if(node.trumanMapSnapshot!=null){value=node.trumanMapSnapshot;revision=await hash(JSON.stringify(value));}
  else {
    if(node.trumanMapPath!==`assets/${scene.nodeId}/scene.json`) throw new Error('本节点没有有效的已保存白模场景，不会创建或迁移文件。');
    const snap=await useWorkspaceFiles(directory).readTextSnapshot(node.trumanMapPath as string);
    value=JSON.parse(snap.text);revision=snap.revision;
  }
  if(value?.version!==1 || !Array.isArray(value.objects) || !point(value.view?.target,-10000,10000)) throw new Error('白模文档损坏或版本不受支持。');
  const objects:SceneObject[]=[], omitted:string[]=[], ids=new Set<string>();
  for(const o of value.objects){
    if(!o || !identifier(o.id) || ids.has(o.id) || !identifier(o.name) || typeof o.visible!=='boolean') throw new Error('白模物体标识或可见状态无效。');
    ids.add(o.id);if(!o.visible)continue;
    if(o.asset?.kind!=='primitive' || !primitiveShapes.includes(o.asset.shape) || o.asset.url || o.asset.path || o.asset.model || o.asset.provider || o.asset.recipe || o.asset.blueprint || o.asset.kiln){omitted.push(o.name);continue;}
    if(!point(o.position,-10000,10000)||!point(o.rotation,-10000,10000)||!point(o.scale,0.001,1000)||!/^#[\da-f]{6}$/i.test(o.color)|| (o.height!==undefined&&!inRange(o.height,-10000,10000)))throw new Error(`物体「${o.name}」的摆位无效。`);
    objects.push(o);
  }
  if(value.terrain)omitted.push('地形');
  return {objects,omitted,target:value.view.target,revision};
}
export function cameraNotebook(directory:string) {
  const files=useWorkspaceFiles(directory);
  let notes:CameraNote[]=[], base:TextSnapshot|undefined, exists=false, ready=false;
  async function read(){
    ready=false;
    const entry=(await files.list()).entries.find(e=>e.name.toLowerCase()===folder.toLowerCase());
    exists=!!entry;let next:TextSnapshot|undefined;
    if(entry){
      if(entry.type!=='directory')throw new Error('eVideoStudio 名称被占用。');
      parseIndex((await files.readTextSnapshot(`${folder}/index.json`)).text);
      const target=(await files.list(folder)).entries.find(e=>e.name.toLowerCase()===file.toLowerCase());
      if(target){if(target.type!=='file')throw new Error('机位文件名称被占用。');next=await files.readTextSnapshot(path);}
    }
    notes=next?parseNotes(next.text):[];base=next;ready=true;
  }
  function get(shot:StudioShot){return notes.find(n=>shotKey(n.shot)===shotKey(shot));}
  async function save(note:CameraNote){
    if(!ready)throw new Error('请先重新读取磁盘记录。');
    const next=[...notes.filter(n=>shotKey(n.shot)!==shotKey(note.shot)),note];
    const text=serialize({format:'eVideoCameraDesk/1',notes:next});parseNotes(text);
    await readNode(directory,note.shot,'remote-textNode');
    let retained='';
    try{
      let revision:string;
      if(base){revision=await files.writeTextSnapshot(path,text,base);}
      else {
        revision=await hash(text);
        if(exists){parseIndex((await files.readTextSnapshot(`${folder}/index.json`)).text);await files.write(path,text,true);}
        else {const temp=`.eVideoCameraDraft${crypto.randomUUID()}`;await files.mkdir(temp);retained=temp;await files.writeJson(`${temp}/index.json`,emptyIndex(),true);await files.write(`${temp}/${file}`,text,true);await files.rename(temp,folder);}
      }
      base={text,revision,encoding:base?.encoding??'utf-8'};notes=next;exists=true;
    }catch(e){ready=false;throw new Error(`${studioError(e)}；未更新本镜保存标记，请重新读取。${retained?`保留的暂存目录：${retained}`:''}`);}
  }
  return {read,get,save};
}
