import { Box3, BoxGeometry, BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry } from "three";
import { capsuleHipHeight, capsuleJointNames, capsuleRigName } from "./capsuleRig";
import { createRiggedPerson } from "./riggedPerson";
import { measureCollisionBounds } from "./sceneCollision";
import type { SceneAsset, SceneObject, SceneTerrain } from "./sceneDocument";

export function getSceneObjectHeight(object: SceneObject, bounds: Box3) {
  return object.height ?? bounds.min.y;
}

export function applySceneObjectPlacement(group: Group, object: SceneObject, terrain?: SceneTerrain | null) {
  group.position.copy(object.position);
  group.rotation.set(...[object.rotation.x, object.rotation.y, object.rotation.z].map(MathUtils.degToRad) as [number, number, number]);
  group.scale.copy(object.scale); group.visible = object.visible;
  group.updateMatrixWorld(true);
  const bounds = measureCollisionBounds(group, new Box3());
  const height = getSceneObjectHeight(object, bounds);
  if (!bounds.isEmpty() && Number.isFinite(height)) group.position.y += height - bounds.min.y;
  group.updateMatrixWorld(true);
}

export function createPrimitive(asset: SceneAsset, color: string) {
  if (asset.shape === "riggedPerson") return createRiggedPerson(color);
  const group = new Group();
  const material = new MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.05 });
  // ACT: 胶囊人头部正面一条深色“眼带”标出朝向（白模预演惯例），截图里一眼分得清正面还是后脑勺；改衣色时不跟着变（fixedColor）。
  function addEyes(y: number, z: number) {
    const eyes = new Mesh(new BoxGeometry(0.17, 0.035, 0.05), new MeshStandardMaterial({ color: "#2b2f36", roughness: 0.6, metalness: 0.05 }));
    (eyes.material as MeshStandardMaterial).userData.fixedColor = true;
    eyes.position.set(0, y, z);
    eyes.castShadow = false;
    group.add(eyes);
  }
  function add(geometry: BufferGeometry, x = 0, y = 0, z = 0) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (asset.shape === "person") {
    // 胶囊人只有头、身子、脚三段：球头 + 单个胶囊身子 + 单个竖直脚胶囊，不生成手臂和双腿。
    // 三段挂在关节上（髋、身子、头、腿，见capsuleRig.ts），能坐、蹲、跪、弯腰、点头、倒地、走路摆腿；站着时位置和原来一样。
    const rig = new Group(); rig.name = capsuleRigName; group.add(rig);
    const joint = (name: string, parent: Object3D, y: number) => { const node = new Object3D(); node.name = name; node.position.y = y; parent.add(node); return node; };
    const hips = joint(capsuleJointNames.hips, rig, capsuleHipHeight);
    const torso = joint(capsuleJointNames.torso, hips, 0);
    const neck = joint(capsuleJointNames.head, torso, 1.44 - capsuleHipHeight);
    const leg = joint(capsuleJointNames.leg, hips, 0);
    const part = (parent: Object3D, geometry: BufferGeometry, y: number) => { add(geometry, 0, y); const mesh = group.children.at(-1)!; parent.attach(mesh); };
    part(neck, new SphereGeometry(0.15, 24, 16), 1.59);
    part(torso, new CapsuleGeometry(0.24, 0.44, 8, 24), 1.02);
    part(leg, new CapsuleGeometry(0.09, 0.44, 6, 16), 0.31);
    addEyes(1.6, 0.13);
    neck.attach(group.children.at(-1)!);
  } else if (asset.shape === "seatedPerson") {
    // ACT: 坐着的胶囊人（坐席群演）：头、身子坐在约0.45米高的座面上，大腿朝正面（+Z）平伸、小腿垂到地面；头顶约1.3米。
    add(new SphereGeometry(0.15, 24, 16), 0, 1.16, -0.06);
    add(new CapsuleGeometry(0.22, 0.22, 8, 24), 0, 0.76, -0.08);
    add(new CapsuleGeometry(0.1, 0.32, 6, 16).rotateX(Math.PI / 2), 0, 0.5, 0.14);
    add(new CapsuleGeometry(0.085, 0.3, 6, 16), 0, 0.24, 0.38);
    addEyes(1.17, 0.07);
  } else if (asset.shape === "kneelingPerson") {
    // ACT: 跪坐的胶囊人（书院、和室、灵堂跪拜、蒲团打坐）：小腿平贴地面往后，臀部坐在脚跟上，身子坐直，头顶约1.17米，正面朝+Z。
    add(new CapsuleGeometry(0.08, 0.36, 6, 16).rotateX(Math.PI / 2), 0, 0.08, -0.08);
    add(new CapsuleGeometry(0.1, 0.24, 6, 16).rotateX(Math.PI / 2), 0, 0.24, 0.06);
    add(new CapsuleGeometry(0.22, 0.2, 8, 24), 0, 0.6, -0.1);
    add(new SphereGeometry(0.15, 24, 16), 0, 1.02, -0.08);
    addEyes(1.03, 0.06);
  } else if (asset.shape === "sphere") {
    add(new SphereGeometry(0.75, 32, 20), 0, 0.75);
  } else if (asset.shape === "cylinder") {
    add(new CylinderGeometry(0.6, 0.6, 1.8, 32), 0, 0.9);
  } else if (asset.shape === "cuboid") {
    add(new BoxGeometry(2.4, 1.2, 1.2), 0, 0.6);
  } else if (asset.shape === "cone") {
    add(new ConeGeometry(0.75, 1.8, 32), 0, 0.9);
  } else if (asset.shape === "frustum") {
    add(new CylinderGeometry(0.4, 0.75, 1.5, 32), 0, 0.75);
  } else if (asset.shape === "torus") {
    add(new TorusGeometry(0.65, 0.2, 16, 48), 0, 0.85);
  } else if (asset.shape === "disc") {
    add(new CylinderGeometry(0.9, 0.9, 0.08, 48), 0, 0.04);
  } else if (asset.shape === "pyramid") {
    add(new ConeGeometry(1.5 / Math.sqrt(2), 1.5, 4).rotateY(Math.PI / 4), 0, 0.75);
  } else if (asset.shape === "capsule") {
    add(new CapsuleGeometry(0.4, 1, 8, 24), 0, 0.9);
  } else if (asset.shape === "backdrop") {
    // ACT: 活动墙（影棚第四面墙）：6×3.4米单面背景板，正面朝本地+Z。景里朝外拍的镜头看得到它；从背面（景外往里拍）看是透明的，射线也穿得过去，不挡全景。
    const panel = new Mesh(new PlaneGeometry(6, 3.4), material);
    panel.position.set(0, 1.7, 0);
    panel.receiveShadow = true;
    panel.userData.backdrop = true;
    group.add(panel);
  } else if (asset.shape === "plane") {
    add(new BoxGeometry(3, 0.08, 3), 0, 0.04);
  } else {
    add(new BoxGeometry(1.5, 1.5, 1.5), 0, 0.75);
  }
  return group;
}
