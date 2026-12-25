import type { MessageDescriptor } from "@toonflow/i18n";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（WP5）：交互式新手导览的共享类型。
 *
 * 本模块与 state.ts / campaigns.ts / controller.ts 都不依赖 Vue、axios 或 DOM，
 * 可以在 verification 中直接导入验证；DOM 交互只发生在 components/tour/TourHost.vue 与 lock.ts。
 */

/** 气泡相对高亮目标的位置；center 表示没有目标时居中显示。 */
export type TourPlacement = "top" | "bottom" | "left" | "right" | "center";

/**
 * firstRun：首次进入引导，只在新用户尚未完成/跳过该 revision 时自动播放。
 * featureUpdate：独立的功能更新导览，必须由版本发布显式登记 revision 并允许自动播放。
 * 普通 bugfix 与普通版本升级不会改变 campaign.revision，因此不会触发自动导览。
 */
export type TourCampaignKind = "firstRun" | "featureUpdate";

/** 文案既可以是纯中文源键，也可以是 msg`` 生成的描述符（带位置参数）。 */
export type TourText = string | MessageDescriptor;

export type TourStep = {
  id: string;
  title: TourText;
  body: TourText;
  /** 目标选择器，按顺序尝试；全部不可用时由宿主安全跳过本步骤。 */
  anchors: string[];
  placement: TourPlacement;
  /** 需要先打开的工作台面板（由 TourHost 通知工作区完成，例如 AI 创作抽屉）。 */
  panel?: "chat" | "content";
  /** 需要在某个路由下才能展示；宿主会先导航过去。 */
  route?: "/home" | "/workspace";
};

export type TourCampaign = {
  id: string;
  /** 只有引导内容发生“需要重新介绍”的变化时才递增；普通修复不改。 */
  revision: number;
  kind: TourCampaignKind;
  title: TourText;
  description: TourText;
  /** 是否允许自动开始；featureUpdate 只有显式设置为 true 才会自动弹出。 */
  autoStart: boolean;
  /** 是否必须先打开一个项目才能自动开始（home 不需要）。 */
  requiresProject: boolean;
  steps: TourStep[];
};

/** 导览结束原因：只有 completed / skipped 会写入用户的完成或跳过记录。 */
export type TourEndReason = "completed" | "skipped" | "unavailable" | "error" | "cancelled";

export type TourStepAvailability = "ready" | "missing" | "hidden";

/** 恢复自动导览时的落点：上次停留的那一步。 */
export type TourResumePoint = { stepId: string; stepIndex: number };
