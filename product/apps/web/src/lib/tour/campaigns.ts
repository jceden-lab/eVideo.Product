import { msg } from "@toonflow/i18n";
import type { TourCampaign } from "./types";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D4）：首批交互式新手导览 campaign。
 *
 * 四个 campaign 分别对应首次进入（home）、项目工作区（workspace）、创作计划（plan）与剪辑成片（edit）。
 * 每个 campaign 有独立 ID、revision 与步骤；revision 只在“需要重新介绍”时递增，
 * 普通 bugfix 与普通版本升级不改 revision，因此不会触发自动导览。
 *
 * 文案全部通过 msg`` 标记，渲染时由 TourHost 交给 @toonflow/i18n 翻译。
 */

const chatFallback = '[data-tour="drawer-tabs"]';

export const tourCampaigns: readonly TourCampaign[] = [
  {
    id: "home",
    revision: 1,
    kind: "firstRun",
    title: msg`新手导览 · 首次进入`,
    description: msg`认识首页的创作入口、项目选择和模型选择。`,
    autoStart: true,
    requiresProject: false,
    steps: [
      {
        id: "welcome",
        title: msg`从这里开始创作`,
        body: msg`在上面写下你想做的内容，选好项目文件夹和对话模型后发送。AI 会先给你一份创作计划，确认之后才会写入项目。`,
        anchors: ['[data-tour="home-composer"]'],
        placement: "top",
        route: "/home",
      },
      {
        id: "project",
        title: msg`先选择项目文件夹`,
        body: msg`AI 创作的内容保存在你选择的项目文件夹里。点这里可以挑选空文件夹新建项目，或从已有项目中继续创作。`,
        anchors: ['[data-tour="home-project-picker"]'],
        placement: "top",
        route: "/home",
      },
      {
        id: "model",
        title: msg`确认对话模型`,
        body: msg`这里显示当前使用的对话模型。如果还没有可用的对话模型，请先到「设置 → 模型」添加一个连接，再回来选择。`,
        anchors: ['[data-tour="home-model"]'],
        placement: "top",
        route: "/home",
      },
      {
        id: "canvas",
        title: msg`进入工作区`,
        body: msg`选好项目后点「打开画布」进入工作区，在那里查看项目内容、管理素材并继续 AI 创作。`,
        anchors: ['[data-tour="home-open-canvas"]'],
        placement: "bottom",
        route: "/home",
      },
    ],
  },
  {
    id: "workspace",
    revision: 1,
    kind: "firstRun",
    title: msg`新手导览 · 项目工作区`,
    description: msg`认识项目内容导航、内容详情、视图切换与 AI 创作面板。`,
    autoStart: true,
    requiresProject: true,
    steps: [
      {
        id: "content-nav",
        title: msg`项目内容导航`,
        body: msg`左侧按故事、角色、场景、镜头、素材和成片列出项目里的真实内容，点一下就能查看详情。`,
        anchors: ['[data-tour="content-nav"]'],
        placement: "right",
        route: "/workspace",
        panel: "content",
      },
      {
        id: "detail",
        title: msg`内容详情与下一步`,
        body: msg`这里显示你选中的内容。回到「工程概览」时，会按当前进度告诉你下一步最适合做什么。`,
        anchors: ['[data-tour="content-detail"]'],
        placement: "left",
        route: "/workspace",
        panel: "content",
      },
      {
        id: "switch",
        title: msg`项目内容与画布`,
        body: msg`这里可以切换「项目内容」和「画布」。项目内容显示 AI 创作写入的工程内容；画布是独立的节点画布，两者不会自动同步。`,
        anchors: ['[data-tour="main-view-switch"]'],
        placement: "bottom",
        route: "/workspace",
      },
      {
        id: "chat",
        title: msg`AI 创作面板`,
        body: msg`右侧的「AI 创作」是对话入口：提出要求、查看创作计划、确认执行都在这里进行；「文档」面板可以查看项目文件。`,
        anchors: ['[data-tour="drawer-tabs"]'],
        placement: "left",
        route: "/workspace",
      },
      {
        id: "return",
        title: msg`返回与离开`,
        body: msg`左上角可以返回首页或项目列表。AI 正在生成时离开会先征求你的确认，确认之后才会停止本次生成。`,
        anchors: ['[data-tour="workspace-return"]'],
        placement: "right",
        route: "/workspace",
      },
    ],
  },
  {
    id: "plan",
    revision: 1,
    kind: "firstRun",
    title: msg`新手导览 · 创作计划`,
    description: msg`认识创作计划的步骤、确认与“修改计划”的真实含义。`,
    autoStart: true,
    requiresProject: true,
    steps: [
      {
        id: "card",
        title: msg`创作计划`,
        body: msg`AI 会先把要做的事整理成一份创作计划。确认之前不会写入项目，也不会生成任何素材。`,
        anchors: ['[data-tour="creative-plan-card"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "steps",
        title: msg`计划里的步骤`,
        body: msg`每一步都会说明要做什么、当前状态，以及失败或受限的原因。受限的步骤会如实说明没有执行。`,
        anchors: ['[data-tour="plan-steps"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "actions",
        title: msg`确认或拒绝`,
        body: msg`看过后点「确认并执行」，AI 才会按步骤写入项目；如果不满意，可以「拒绝」，再在对话里说明想要什么。`,
        anchors: ['[data-tour="plan-actions"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "edit",
        title: msg`修改计划与修改内容`,
        body: msg`「修改计划」只能调整计划的标题、目标和步骤说明，不会改动故事正文、角色设定、场景或镜头内容；要改这些内容，请在对话里重新提交一份新计划。`,
        anchors: ['[data-tour="plan-edit"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
    ],
  },
  {
    id: "edit",
    revision: 1,
    kind: "firstRun",
    title: msg`新手导览 · 剪辑与成片`,
    description: msg`认识剪辑计划、片段预览、批准生成成片与成片交付。`,
    autoStart: true,
    requiresProject: true,
    steps: [
      {
        id: "card",
        title: msg`剪辑计划`,
        body: msg`剪辑计划列出成片使用哪些片段、每段裁剪多长。确认并批准之前不会开始生成成片。`,
        anchors: ['[data-tour="edit-plan-card"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "clips",
        title: msg`片段与预览`,
        body: msg`每一段都显示缩略图和时长，可以先预览再决定裁剪区间。修改之后需要重新确认并批准。`,
        anchors: ['[data-tour="edit-clips"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "actions",
        title: msg`批准与生成成片`,
        body: msg`点「确认并批准」，再点「开始生成成片」。渲染过程会显示进度，失败或中断时会说明原因，你可以显式重试。`,
        anchors: ['[data-tour="edit-actions"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
      {
        id: "output",
        title: msg`成片与交付`,
        body: msg`成片生成后会保存为项目素材：可以在这里预览、另存到电脑，或导出整个项目 ZIP。项目内容的「成片」也会同步显示。`,
        anchors: ['[data-tour="edit-output"]', chatFallback],
        placement: "left",
        route: "/workspace",
        panel: "chat",
      },
    ],
  },
];

/**
 * 功能更新导览的独立登记表。本轮不自动发布任何具体功能更新 campaign（列表为空），
 * 只提供登记与管理机制：新增功能需要显式登记 id、递增 revision 并设置 autoStart。
 */
const featureCampaigns: TourCampaign[] = [];

export function registerFeatureCampaign(campaign: TourCampaign) {
  if (campaign.kind !== "featureUpdate") throw new Error("功能更新导览必须使用 featureUpdate 类型");
  if (!campaign.id || campaign.revision < 1 || campaign.steps.length === 0) throw new Error("功能更新导览缺少 ID、revision 或步骤");
  if (allTourCampaigns().some(item => item.id === campaign.id)) throw new Error("导览 campaign ID 不能重复");
  featureCampaigns.push(campaign);
}

export function allTourCampaigns(): TourCampaign[] {
  return [...tourCampaigns, ...featureCampaigns];
}

export function findTourCampaign(id: string): TourCampaign | undefined {
  return allTourCampaigns().find(campaign => campaign.id === id);
}

/** 只用于验证与调试：清空已登记的功能更新导览。 */
export function resetFeatureCampaigns() {
  featureCampaigns.length = 0;
}
