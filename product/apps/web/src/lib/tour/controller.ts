import type { TourCampaign, TourEndReason, TourResumePoint, TourStep, TourStepAvailability } from "./types";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（WP5）：导览控制器（与 Vue / DOM 无关）。
 *
 * 职责：当前 campaign、当前步骤、上一步/下一步/跳过/完成，以及目标缺失或不可见时的安全恢复。
 * DOM 解析、面板展开、滚动与遮罩由 TourHost.vue 通过 environment 注入。
 * 交互锁（遮罩 + inert + focus trap + capture guard）在 lock.ts，由宿主在 running 期间持有。
 */

export type TourEnvironment = {
  /** 进入步骤前的准备动作：导航、展开面板。抛错表示这一步无法展示。 */
  prepare(step: TourStep): Promise<void> | void;
  /** 目标是否可用：ready 可高亮；missing 目标不存在；hidden 目标存在但不可见。 */
  locate(step: TourStep): TourStepAvailability;
  /** 控制器内部状态变化（宿主用来同步 DOM）。 */
  changed(): void;
};

export type TourControllerOptions = {
  environment: TourEnvironment;
  onEnd?: (campaign: TourCampaign, reason: TourEndReason) => void;
};

export type TourStartOptions = {
  manual?: boolean;
  /** 异常中断后的恢复落点：上次停留的那一步。 */
  resume?: TourResumePoint | null;
};

export class TourController {
  private readonly environment: TourEnvironment;
  private readonly onEnd?: (campaign: TourCampaign, reason: TourEndReason) => void;
  private campaign: TourCampaign | null = null;
  private index = 0;
  private manual = false;
  private active = false;
  private busy = false;
  private notice = "";

  constructor(options: TourControllerOptions) {
    this.environment = options.environment;
    this.onEnd = options.onEnd;
  }

  get isActive() { return this.active; }
  get currentCampaign() { return this.campaign; }
  get stepIndex() { return this.index; }
  get stepCount() { return this.campaign?.steps.length ?? 0; }
  get currentStep() { return this.active ? this.campaign?.steps[this.index] ?? null : null; }
  get isManual() { return this.manual; }
  get isFirst() { return this.index <= 0; }
  get isLast() { return this.index >= this.stepCount - 1; }
  /** 宿主给出的提示（例如“目标暂时不可见，已跳到下一步”）。 */
  get message() { return this.notice; }

  /**
   * 开始一个 campaign；返回是否真的进入了某一步。
   *
   * 传入 resume 时先尝试回到上次中断的那一步：只有这一步此刻可用才落在这里，
   * 不能跳到它后面的步骤；原步骤无法恢复时安全回退到 campaign 的起始步骤（index 0）。
   * 同一时间只允许一个导览在运行（active 或 busy 时直接拒绝），不会出现第二个控制器实例。
   */
  async start(campaign: TourCampaign, options: TourStartOptions = {}): Promise<boolean> {
    if (this.active || this.busy) return false;
    if (!campaign.steps.length) return false;
    this.campaign = campaign;
    this.manual = options.manual === true;
    this.notice = "";
    this.active = true;
    this.environment.changed();
    const resumeIndex = this.resumeIndex(campaign, options.resume);
    let entered = false;
    if (resumeIndex !== null) entered = await this.enter(resumeIndex);
    if (!entered) entered = await this.run(0, 1);
    if (!entered) {
      // 没有任何可用步骤：直接回到空闲状态，不记录完成或跳过，也不留下遮罩。
      this.active = false;
      this.campaign = null;
      this.index = 0;
      this.manual = false;
      this.environment.changed();
      return false;
    }
    return true;
  }

  async next(): Promise<void> {
    if (!this.active || this.busy) return;
    if (this.isLast) { this.finish("completed"); return; }
    await this.run(this.index + 1, 1);
  }

  async previous(): Promise<void> {
    if (!this.active || this.busy || this.isFirst) return;
    await this.run(this.index - 1, -1);
  }

  /** 跳过当前 campaign：只影响这一个 campaign 的这一个 revision。 */
  skip(): void {
    if (!this.active) return;
    this.end("skipped");
  }

  /** 完整看完：记录完成。 */
  finish(reason: TourEndReason = "completed"): void {
    if (!this.active) return;
    this.end(reason);
  }

  /**
   * 当前步骤的目标在展示期间消失（窗口缩放、面板被关闭、内容被替换）。
   * 先尝试前进到下一个可用步骤；都不行就安全结束，不留下遮罩或 inert。
   */
  async targetLost(): Promise<void> {
    if (!this.active || this.busy) return;
    const campaign = this.campaign;
    const step = this.currentStep;
    if (!campaign || !step) { this.end("unavailable"); return; }
    this.notice = "";
    const entered = await this.run(this.index + 1, 1);
    if (!entered) this.end("unavailable");
  }

  dispose() {
    if (this.active) this.end("cancelled");
    this.campaign = null;
    this.index = 0;
    this.manual = false;
    this.notice = "";
  }

  private end(reason: TourEndReason) {
    const campaign = this.campaign;
    this.active = false;
    this.index = 0;
    this.campaign = null;
    this.manual = false;
    this.notice = "";
    this.environment.changed();
    if (campaign) this.onEnd?.(campaign, reason);
  }

  /** 恢复落点：优先按步骤 id 定位，找不到时退回记录的下标；无效则返回 null（从起始步骤开始）。 */
  private resumeIndex(campaign: TourCampaign, resume?: TourResumePoint | null): number | null {
    if (!resume) return null;
    const byId = campaign.steps.findIndex(step => step.id === resume.stepId);
    if (byId >= 0) return byId;
    const index = resume.stepIndex;
    return Number.isInteger(index) && index >= 0 && index < campaign.steps.length ? index : null;
  }

  /** 只尝试进入指定下标的那一步：目标不可用就返回 false，由调用方决定回退，不会跳过到后面的步骤。 */
  private async enter(index: number): Promise<boolean> {
    const campaign = this.campaign;
    const step = campaign?.steps[index];
    if (!step) return false;
    this.busy = true;
    try {
      try {
        await this.environment.prepare(step);
      } catch {
        return false;
      }
      if (this.environment.locate(step) !== "ready") return false;
      this.index = index;
      this.environment.changed();
      return true;
    } finally {
      this.busy = false;
    }
  }

  private async run(from: number, direction: 1 | -1): Promise<boolean> {
    const campaign = this.campaign;
    if (!campaign) return false;
    this.busy = true;
    try {
      for (let index = from; index >= 0 && index < campaign.steps.length; index += direction) {
        const step = campaign.steps[index]!;
        let prepared = true;
        try {
          await this.environment.prepare(step);
        } catch {
          prepared = false;
        }
        if (!prepared) continue;
        if (this.environment.locate(step) !== "ready") continue;
        this.index = index;
        this.environment.changed();
        return true;
      }
      return false;
    } finally {
      this.busy = false;
    }
  }
}
