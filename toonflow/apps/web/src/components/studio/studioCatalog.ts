export const studioCatalog = [
  { id: "harbor", name: "潮汐来信", category: "叙事短片", editable: true, input: "港湾黄昏首帧", purpose: "无对白叙事开场", shots: ["港口入暮", "塔下的来信", "灯亮以后"], lines: ["退潮的码头尽头，灯塔留在远景里。", "守灯人将信放上石阶，海风掀起信角。", "灯光越过水面，回应离岸的小船。"], subjects: ["守灯人", "旧港灯塔", "封蜡的信"] },
  { id: "candle", name: "琥珀一刻", category: "商品广告", editable: true, input: "香氛瓶产品首帧", purpose: "新品静物短片", shots: ["午后桌面", "蜡光浮现", "标签定格"], lines: ["午后的窗影落在尚未点燃的香氛瓶上。", "手移开，烛焰照亮瓶身的琥珀色。", "标签在斜光中定格，留出品牌字的位置。"], subjects: ["调香师", "窗边工作台", "琥珀香氛瓶"] },
  { id: "train", name: "午夜站台", category: "叙事短片", editable: false, input: "夜间站台参考图", purpose: "环境建立镜头 · 仅展示", shots: ["月下站台", "末班车入站", "远去的灯"], lines: ["空站台在等一个旅人。", "窗光依次亮起。", "列车驶入弯道。"], subjects: ["旅人", "末班站台", "行李箱"] },
] as const;
export type StudioTemplate = (typeof studioCatalog)[number];
export type StudioShot = { canvasPath: string; nodeId: string; label: string };
export const studioSheets = ["精品与模板", "从模板建项目", "剧集流水线", "剧本与故事板", "镜头画布", "主体与素材", "版本对照", "机位与白模", "剪辑与预演", "创作助手与技能", "多模态生成", "批量制作与任务", "账号与离线入口", "团队与云资产", "媒体处理工具箱"];

export const subjectKinds = ["角色", "场景", "道具"] as const;
export const shotKey = (s: Pick<StudioShot, 'canvasPath' | 'nodeId'>) => JSON.stringify([s.canvasPath.replaceAll('\\', '/').toLowerCase(), s.nodeId]);
