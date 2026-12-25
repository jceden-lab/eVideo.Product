/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D4）：导览期间的交互锁。
 *
 * 交互锁是核心安全要求：引导期间不允许操作任何业务功能，高亮区域仅用于展示，不透传业务点击。
 * 这里组合四层机制，不依赖单一手段：
 *   1. 遮罩与高亮层在 TourHost 中位于业务界面之上，并接收指针事件（不会穿透到下面的按钮）；
 *   2. inert + aria-hidden：把导览宿主之外的整棵 DOM 子树标记为不可交互、不可聚焦；
 *   3. focus trap：Tab / Shift+Tab 只在导览气泡内循环，外部获得焦点会被拉回；
 *   4. capture guard：在 window 捕获阶段拦下指针、滚轮、触摸、拖放、键盘与输入事件。
 * 结束、跳过或异常退出时 release() 立即移除监听、清除 inert 并恢复原焦点。
 */

const guardEvents = [
  "pointerdown", "pointerup", "pointermove", "mousedown", "mouseup", "click", "dblclick", "auxclick",
  "contextmenu", "wheel", "touchstart", "touchmove", "touchend", "dragstart", "drag", "drop",
  "selectstart", "keydown", "keyup", "keypress", "beforeinput", "input", "paste", "cut", "copy",
  "submit", "reset", "focusin",
] as const;

const focusableSelector = [
  "button:not([disabled])",
  "a[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export type TourLockOptions = {
  /** 按 Esc：宿主用它来跳过当前导览。 */
  onEscape?: () => void;
  /** 被拦下的输入类型（仅用于诊断/测试，不暴露业务数据）。 */
  onBlocked?: (type: string) => void;
};

export type TourLock = {
  /** 立即解除全部拦截、清除 inert 并恢复原焦点。可重复调用。 */
  release(): void;
  /** 气泡内的可聚焦元素（按 DOM 顺序）。 */
  focusables(): HTMLElement[];
  /** 供测试与诊断：当前被拦下的输入次数。 */
  blockedCount(): number;
};

type InertRecord = { element: Element; hadInert: boolean; ariaHidden: string | null };

function markInert(host: HTMLElement): InertRecord[] {
  const records: InertRecord[] = [];
  let node: Element | null = host;
  while (node && node !== document.body && node.parentElement) {
    const parent: Element = node.parentElement;
    for (const sibling of Array.from(parent.children)) {
      // data-tour-keep：退出确认弹窗等应用生命周期控件保持可用（窗口正常关闭不受导览影响）。
      if (sibling === node || sibling.hasAttribute("data-tour-keep") || sibling.querySelector("[data-tour-keep]")) continue;
      records.push({ element: sibling, hadInert: sibling.hasAttribute("inert"), ariaHidden: sibling.getAttribute("aria-hidden") });
      sibling.setAttribute("inert", "");
      sibling.setAttribute("aria-hidden", "true");
    }
    node = parent;
  }
  return records;
}

function restoreInert(records: InertRecord[]) {
  for (const record of records) {
    if (!record.hadInert) record.element.removeAttribute("inert");
    if (record.ariaHidden === null) record.element.removeAttribute("aria-hidden");
    else record.element.setAttribute("aria-hidden", record.ariaHidden);
  }
}

export function createTourLock(host: HTMLElement, options: TourLockOptions = {}): TourLock {
  const records = markInert(host);
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let blocked = 0;
  let released = false;

  function focusables(): HTMLElement[] {
    return Array.from(host.querySelectorAll<HTMLElement>(focusableSelector))
      .filter(element => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true");
  }

  function cycleFocus(event: KeyboardEvent) {
    const items = focusables();
    if (!items.length) {
      host.focus({ preventScroll: true });
      event.preventDefault();
      return;
    }
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const index = active ? items.indexOf(active) : -1;
    const next = event.shiftKey
      ? items[(index <= 0 ? items.length : index) - 1]!
      : items[(index + 1) % items.length]!;
    next.focus({ preventScroll: true });
    event.preventDefault();
  }

  function inside(target: EventTarget | null) {
    if (!(target instanceof Node)) return false;
    if (host.contains(target)) return true;
    const element = target instanceof Element ? target : target.parentElement;
    return !!element?.closest("[data-tour-keep]");
  }

  function guard(event: Event) {
    if (released) return;
    if (event.type === "keydown") {
      const key = (event as KeyboardEvent).key;
      if (key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        options.onEscape?.();
        return;
      }
      if (key === "Tab") {
        if (inside(event.target)) return; // 气泡内由宿主的 Tab 处理函数循环。
        cycleFocus(event as KeyboardEvent);
        return;
      }
    }
    if (event.type === "focusin") {
      if (inside(event.target)) return;
      blocked += 1;
      options.onBlocked?.("focusin");
      const items = focusables();
      (items[0] ?? host).focus({ preventScroll: true });
      return;
    }
    if (inside(event.target)) return;
    blocked += 1;
    options.onBlocked?.(event.type);
    event.stopPropagation();
    if (event.cancelable) event.preventDefault();
  }

  for (const type of guardEvents) window.addEventListener(type, guard, { capture: true, passive: false });

  return {
    focusables,
    blockedCount: () => blocked,
    release() {
      if (released) return;
      released = true;
      for (const type of guardEvents) window.removeEventListener(type, guard, { capture: true });
      restoreInert(records);
      const target = previousFocus && previousFocus.isConnected && !host.contains(previousFocus) ? previousFocus : null;
      if (target) target.focus({ preventScroll: true });
    },
  };
}

/** Tab 键在气泡内循环：由 TourHost 在气泡自身的 keydown 上调用。 */
export function trapTabInside(host: HTMLElement, event: KeyboardEvent, focusables: () => HTMLElement[]) {
  if (event.key !== "Tab") return;
  const items = focusables();
  if (!items.length) {
    host.focus({ preventScroll: true });
    event.preventDefault();
    return;
  }
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const index = active ? items.indexOf(active) : -1;
  const next = event.shiftKey ? items[(index <= 0 ? items.length : index) - 1]! : items[(index + 1) % items.length]!;
  next.focus({ preventScroll: true });
  event.preventDefault();
}
