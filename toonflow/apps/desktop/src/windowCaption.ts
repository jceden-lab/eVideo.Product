import { dlopen, ptr } from 'bun:ffi';
import type { BrowserWindow } from 'electrobun/main';

// The fixed SDK strips the caption but does not restore the system/minimize/maximize style bits.
// A WM_NCLBUTTONDOWN on HTCAPTION enters the native move loop, unlike the SDK's raw-input drag.
export default function registerWindowCaption(window: BrowserWindow) {
  const handle = window.ptr;
  if (!handle) throw new Error('主窗口句柄不可用');
  const user32 = dlopen('user32.dll', {
    GetWindowLongPtrW: { args: ['ptr', 'i32'], returns: 'i64' },
    SetWindowLongPtrW: { args: ['ptr', 'i32', 'i64'], returns: 'i64' },
    SetWindowPos: { args: ['ptr', 'ptr', 'i32', 'i32', 'i32', 'i32', 'u32'], returns: 'bool' },
    GetCursorPos: { args: ['ptr'], returns: 'bool' },
    GetAsyncKeyState: { args: ['i32'], returns: 'i16' },
    GetForegroundWindow: { args: [], returns: 'ptr' },
    PostMessageW: { args: ['ptr', 'u32', 'u64', 'i64'], returns: 'bool' },
  });
  const native = user32.symbols;
  const styleIndex = -16; // GWL_STYLE
  const systemActions = 0x000b0000n; // WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX
  const refreshFrame = 0x37; // FRAMECHANGED | NOACTIVATE | NOZORDER | NOMOVE | NOSIZE
  try {
    const style = BigInt(native.GetWindowLongPtrW(handle, styleIndex));
    native.SetWindowLongPtrW(handle, styleIndex, style | systemActions);
    if ((BigInt(native.GetWindowLongPtrW(handle, styleIndex)) & systemActions) !== systemActions
      || !native.SetWindowPos(handle, null, 0, 0, 0, 0, refreshFrame)) throw new Error('无法设置 Windows 窗口边框');
  } catch (error) {
    user32.close();
    throw error;
  }
  let closed = false;
  window.on('close', () => { closed = true; user32.close(); });
  return {
    drag() {
      if (closed || native.GetForegroundWindow() !== handle || !(native.GetAsyncKeyState(1) & 0x8000)) return;
      const point = new Int32Array(2);
      if (!native.GetCursorPos(ptr(point))) return;
      const coordinates = ((point[1]! & 0xffff) << 16) | (point[0]! & 0xffff);
      native.PostMessageW(handle, 0xa1, 2n, BigInt(coordinates)); // WM_NCLBUTTONDOWN, HTCAPTION
    },
  };
}
