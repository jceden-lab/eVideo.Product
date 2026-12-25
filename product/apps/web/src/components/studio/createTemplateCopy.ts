import useWorkspaceFiles from "@/lib/workspaceFiles";
import { initializeProject } from "@/lib/projectModel";
import { studioCatalog } from "./studioCatalog";
import { frameUrl } from "./studioArtwork";

// Trusted catalogue only: no ZIP, user-supplied URL, executable node definition or remote artwork.
export async function createTemplateCopy(parent: string, templateId: string, name: string) {
  const template = studioCatalog.find(entry => entry.id === templateId && entry.editable);
  if (!template || !name.trim() || name !== name.trim() || name.length > 60 || /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) throw new Error("模板或副本名称无效");
  const files = useWorkspaceFiles(parent);
  const {directory, empty} = await files.list();
  if (!empty) throw new Error("所选目录不为空，请选择空目录；原文件不会被覆盖。");
  const image = new Image(); image.src = frameUrl(template.id); await image.decode();
  const raster = document.createElement("canvas"); raster.width = 800; raster.height = 413;
  const ctx = raster.getContext("2d"); if (!ctx) throw new Error("首帧渲染不可用"); ctx.drawImage(image, 0, 0, 800, 413);
  const png = await new Promise<Blob>((resolve,reject) => raster.toBlob(b => b?.size ? resolve(b) : reject(new Error("首帧准备失败")), "image/png"));
  const texts = template.shots.map((label,i) => {
    const id = crypto.randomUUID(); return {id, type:"remote-textNode", initialized:false, position:{x:60+i*360,y:140}, data:{label:`镜头 0${i+1} · ${label}`, textPath:`assets/${id}/content.md`, handles:[{id:"in",type:"target",dataType:["VIDEO","IMAGE","STRING","FILE"],label:"输入"},{id:"text",type:"source",dataType:"STRING",label:"文本输出"}], outputs:{}, promptModel:[[{type:"Write",text:""}]],model:""}};
  });
  const id = crypto.randomUUID(), url=`assets/${id}/frame.png`;
  const firstFrame={id,type:"remote-imageNode",initialized:false,position:{x:60,y:480},data:{label:template.input,outputs:{image:{dataType:"IMAGE",value:{url,mimeType:"image/png"}}},handles:[{id:"in",type:"target",dataType:"IMAGE",label:"来源图片"},{id:"image",type:"source",dataType:"IMAGE",label:"图片输出"}]}};
  const canvas={toonflowCanvas:true,nodes:[...texts,firstFrame],edges:[],viewport:{x:0,y:0,zoom:.82}};
  const stage=`.evideoDraft${crypto.randomUUID()}`;
  await files.mkdir(stage);
  try {
    await files.mkdir(`${stage}/assets`);
    for (const [i,node] of texts.entries()) { await files.mkdir(`${stage}/assets/${node.id}`); await files.write(`${stage}/${node.data.textPath}`,new TextEncoder().encode(template.lines[i]!).buffer,true); }
    await files.mkdir(`${stage}/assets/${id}`); await files.write(`${stage}/${url}`,png,true);
    await files.writeJson(`${stage}/画布1.json`,canvas,true);
    await initializeProject(`${directory.replace(/[\\/]+$/,"")}/${stage}`);
    const root = await files.list(); if(root.entries.some(e=>e.name!==stage)) throw new Error("目录内容已变化，请另选空目录");
    await files.rename(stage,name);
  } catch(error) {
    // No recursive cleanup inside a user-selected directory; a foreign file could have appeared concurrently.
    throw new Error(`${error instanceof Error ? error.message : '复制失败'}。未登记项目；临时目录 ${stage} 留供核对。`,{cause:error});
  }
  return `${directory.replace(/[\\/]+$/,"")}/${name}`;
}
