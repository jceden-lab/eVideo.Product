export type WindowAction = 'readState' | 'minimize' | 'toggleMaximize' | 'close' | 'drag';

// Only the primary, local Windows host injects this capability. A query parameter cannot enable it.
export const evideoWindow = (window as Window & { evideoWindow?: Readonly<{ action: (action: WindowAction) => void }> }).evideoWindow;
