import { applyCatalogChange, isInterface, simulatedModels, type CatalogChange, type CatalogModel, type CatalogSnapshot, type InterfaceId } from "../../../../../../../packages/modelCatalog/catalog";
export * from "../../../../../../../packages/modelCatalog/catalog";

type Bridge = { request(action: string, payload?: unknown, signal?: AbortSignal): Promise<unknown> };
const bridge = (window as Window & { evideoModelCatalog?: Bridge }).evideoModelCatalog;
export const nativeCatalog = !!bridge;
let preview: CatalogSnapshot = { revision: 0, providers: [], defaults: {} };
export async function readCatalog() { return bridge ? await bridge.request("read") as CatalogSnapshot : structuredClone(preview); }
export async function saveCatalog(change: CatalogChange) {
  // Vue drafts contain reactive proxies; the bridge uses plain JSON and never caches the secret.
  const request = JSON.parse(JSON.stringify(change)) as CatalogChange;
  if (bridge) return await bridge.request("save", request) as CatalogSnapshot;
  if (request.kind === "provider" && request.key === "replace") throw new Error("浏览器预览不保存 API Key。");
  if (request.revision !== preview.revision) throw new Error("预览目录已改变，请重新读取。");
  preview = { ...applyCatalogChange(preview, request).catalog, revision: preview.revision + 1 };
  return structuredClone(preview);
}
export async function inspectCatalog(action: "discover" | "test", api: InterfaceId, signal: AbortSignal) {
  if (bridge) return await bridge.request(action, api, signal) as { models?: CatalogModel[]; output?: string };
  signal.throwIfAborted();
  if (!isInterface(api)) throw new Error("无效协议。");
  return action === "discover" ? { models: simulatedModels(api, false) } : { output: "浏览器预览示例，未进行回环连接。" };
}
