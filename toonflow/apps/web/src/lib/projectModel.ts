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
