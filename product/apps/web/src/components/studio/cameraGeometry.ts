import {Box3, Group, Vector3} from 'three';
import {applySceneObjectPlacement,createPrimitive} from '../../../../../packages/nodes/trumanMap/src/scenePrimitives';
import {disposeObject} from '../../../../../packages/nodes/trumanMap/src/sceneResources';
import type {CameraStage,Point,ViewPose} from './cameraNotebook';
export const presets=[{label:'平视远景',mm:28,yaw:-16,distance:1.55},{label:'贴近主体',mm:65,yaw:-8,distance:.86},{label:'偏侧取景',mm:40,yaw:53,distance:1.22}] as const;
export const xyz=(v:Point)=>({x:v.x,y:v.y,z:v.z});
export function buildCameraSet(stage:CameraStage){
  const root=new Group(), bounds=new Box3(), objects=new Map<string,Box3>();
  try {for(const o of stage.objects){const g=createPrimitive(o.asset,o.color);root.add(g);applySceneObjectPlacement(g,o);g.userData.pickId=o.id;const b=new Box3().setFromObject(g);bounds.union(b);objects.set(o.id,b);}}
  catch(e){disposeObject(root);throw e;}
  const extent=Math.max(1,bounds.getSize(new Vector3()).length());
  function poses(id:string|null){const target=id && objects.has(id)?xyz(objects.get(id)!.getCenter(new Vector3())):xyz(stage.target);
    return presets.map((c,i)=>{const a=c.yaw*Math.PI/180, size=id && i===1?Math.max(.5,objects.get(id)?.getSize(new Vector3()).length()??extent):extent;
      const d=c.distance*(id && i===1?size*4.35:size);return {target:{...target},position:{x:target.x+Math.sin(a)*d,y:target.y+d*(i===0?.12:.07),z:target.z+Math.cos(a)*d},mm:c.mm,orbit:0};});}
  return {root,bounds,objects,extent,poses};
}
export type CameraSet=ReturnType<typeof buildCameraSet>;
export function orbitPose(p:ViewPose, angle:number):ViewPose {
  const a=(angle-p.orbit)*Math.PI/180,x=p.position.x-p.target.x,z=p.position.z-p.target.z;
  return {...p,orbit:angle,position:{x:p.target.x+x*Math.cos(a)+z*Math.sin(a),z:p.target.z+z*Math.cos(a)-x*Math.sin(a),y:p.position.y}};
}
