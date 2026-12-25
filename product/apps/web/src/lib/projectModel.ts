import axios from "axios";

export type ProjectState = { initialized: boolean; project: Record<string, unknown> | null };
const client = axios.create({ baseURL: "/api/project", headers: { "x-toonflow-workspace": "1" } });

export async function getProjectState(directory: string, signal?: AbortSignal) {
  const { data } = await client.get<{ data: ProjectState }>("/get", { params: { directory }, signal });
  return data.data;
}

export async function initializeProject(directory: string, signal?: AbortSignal) {
  const { data } = await client.post<{ data: ProjectState }>("/initialize", { directory }, { signal });
  return data.data;
}

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D2）：登记项目内的一个文件为项目素材。
 * 复用既有 POST /api/project/registerAsset：项目范围、revision 并发校验、素材类型与哈希都由服务端决定，
 * 前端只提交项目内相对路径，不提交类型、哈希或来源。
 */
export async function registerProjectAsset(directory: string, baseRevision: number, path: string, signal?: AbortSignal) {
  const { data } = await client.post<{ data: ProjectState }>("/registerAsset", { directory, baseRevision, path }, { signal });
  return data.data;
}
