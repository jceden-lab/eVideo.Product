/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（WP1）：首页「最近选择的项目文件夹」的本机记忆。
 *
 * 只保存用户上一次在首页选中的项目文件夹路径（设备级持久化，见 devicePreferenceStorage；D-02 起不再依赖
 * 随机回环端口 origin 的 localStorage），用于下次打开应用时恢复选择；
 * 恢复前仍会调用既有 /api/workspaces/check 校验目录是否仍然可用，不可用就清除记录。
 * 不写项目文件、不写服务端、不代表项目列表本身（项目列表仍由既有 store 持久化）。
 */

import { defaultPreferenceStorage, type PreferenceStorage } from "./devicePreferenceStorage";

export type { PreferenceStorage } from "./devicePreferenceStorage";

export const homeDirectoryStorageKey = "evideo.home.directory.v1";

function defaultStorage(): PreferenceStorage | null {
  return defaultPreferenceStorage();
}

export function normalizeHomeDirectory(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 4096) return "";
  if (/[\u0000-\u001f]/.test(trimmed)) return "";
  return trimmed;
}

export function loadHomeDirectory(storage: PreferenceStorage | null = defaultStorage()) {
  if (!storage) return "";
  try {
    return normalizeHomeDirectory(storage.getItem(homeDirectoryStorageKey));
  } catch {
    return "";
  }
}

export function saveHomeDirectory(directory: string, storage: PreferenceStorage | null = defaultStorage()) {
  const value = normalizeHomeDirectory(directory);
  if (!storage) return value;
  try {
    if (value) storage.setItem(homeDirectoryStorageKey, value);
    else storage.removeItem(homeDirectoryStorageKey);
  } catch {
    // 存储被禁用时只影响下次启动的默认选择，不影响本次使用。
  }
  return value;
}

export function clearHomeDirectory(storage: PreferenceStorage | null = defaultStorage()) {
  return saveHomeDirectory("", storage);
}
