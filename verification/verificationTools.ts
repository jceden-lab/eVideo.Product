import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";

export async function hashPlainFile(path: string) {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error("检查目标必须是普通文件");
  const bytes = await readFile(path);
  return { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
}

export function workspaceHash(workspace: string) {
  const identity = process.platform === "win32" ? resolve(workspace).toLowerCase() : resolve(workspace);
  return createHash("sha256").update(identity).digest("hex");
}

function addManifestNameIsValid(name: string) {
  return /^[A-Za-z0-9._-]+$/.test(name) && name !== "." && name !== "..";
}

async function plainDirectory(directory: string) {
  const normalized = resolve(directory);
  const info = await lstat(normalized);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("证据目录必须是非符号链接目录");
  const actual = await realpath(normalized);
  if (process.platform === "win32" ? actual.toLowerCase() !== normalized.toLowerCase() : actual !== normalized) {
    throw new Error("证据目录必须使用规范路径");
  }
  return normalized;
}

export function evidenceDirectoryAllowed(directory: string, projectRoot: string) {
  const normalized = resolve(directory);
  const evidenceRoot = resolve(projectRoot, "verification", "evidence");
  const tempRoot = resolve(tmpdir());
  const insideEvidence = normalized.startsWith(`${evidenceRoot}${sep}`);
  const insideTemp = normalized.startsWith(`${tempRoot}${sep}`) && basename(normalized).startsWith("evideo-verify-");
  return insideEvidence || insideTemp;
}

async function walkFiles(root: string, prefix = ""): Promise<{ path: string; bytes: number; sha256: string }[]> {
  const result: { path: string; bytes: number; sha256: string }[] = [];
  const entries = await readdir(prefix ? join(root, prefix) : root, { withFileTypes: true });
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    const fullPath = join(root, relativePath);
    const info = await lstat(fullPath);
    if (info.isSymbolicLink()) throw new Error(`证据目录不能包含符号链接：${relativePath}`);
    if (info.isDirectory()) {
      result.push(...await walkFiles(root, relativePath));
    } else if (info.isFile()) {
      const hashed = await hashPlainFile(fullPath);
      result.push({ path: relativePath, ...hashed });
    } else {
      throw new Error(`证据目录包含不支持的文件类型：${relativePath}`);
    }
  }
  return result;
}

export type EvidenceManifest = {
  version: 1;
  generatedAt: string;
  files: { path: string; bytes: number; sha256: string }[];
};

export async function sealEvidenceDirectory(directory: string, options: { projectRoot: string; manifestName?: string }) {
  const root = await plainDirectory(directory);
  if (!evidenceDirectoryAllowed(root, options.projectRoot)) {
    throw new Error("证据清单只能操作 verification/evidence 下的目录，或 evideo-verify-* 临时目录");
  }
  const manifestName = options.manifestName ?? "evidence-manifest.json";
  if (!addManifestNameIsValid(manifestName)) throw new Error("清单文件名无效");
  const files = (await walkFiles(root)).filter(item => item.path !== manifestName);
  const manifest: EvidenceManifest = { version: 1, generatedAt: new Date().toISOString(), files };
  await writeFile(join(root, manifestName), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { directory: root, manifestName, manifestPath: join(root, manifestName), files: files.length };
}

export async function verifyEvidenceManifest(directory: string, options: { projectRoot: string; manifestName?: string }) {
  const root = await plainDirectory(directory);
  if (!evidenceDirectoryAllowed(root, options.projectRoot)) {
    throw new Error("证据清单只能操作 verification/evidence 下的目录，或 evideo-verify-* 临时目录");
  }
  const manifestName = options.manifestName ?? "evidence-manifest.json";
  if (!addManifestNameIsValid(manifestName)) throw new Error("清单文件名无效");
  const manifest = JSON.parse(await readFile(join(root, manifestName), "utf8")) as EvidenceManifest;
  if (manifest?.version !== 1 || !Array.isArray(manifest.files)) throw new Error("证据清单格式无效");
  const seen = new Set<string>();
  const missing: string[] = [];
  const mismatched: { path: string; expected: string; actual?: string }[] = [];
  for (const file of manifest.files) {
    if (!file || typeof file.path !== "string" || typeof file.bytes !== "number" || typeof file.sha256 !== "string"
      || isAbsolute(file.path) || file.path.split(/[\\/]/).some(part => !part || part === "." || part === ".." || part.includes(":"))) {
      throw new Error("证据清单包含无效路径");
    }
    if (seen.has(file.path)) throw new Error(`证据清单包含重复路径：${file.path}`);
    seen.add(file.path);
    if (file.path === manifestName) throw new Error("证据清单不能列出自身");
    const actual = await hashPlainFile(join(root, file.path)).catch(() => undefined);
    if (!actual) { missing.push(file.path); continue; }
    if (actual.bytes !== file.bytes || actual.sha256 !== file.sha256) {
      mismatched.push({ path: file.path, expected: file.sha256, actual: actual.sha256 });
    }
  }
  const current = (await walkFiles(root)).filter(item => item.path !== manifestName);
  const extra = current.map(item => item.path).filter(path => !seen.has(path));
  return { directory: root, manifestName, ok: missing.length === 0 && mismatched.length === 0 && extra.length === 0, checked: seen.size, missing, mismatched, extra };
}

type PlanStep = {
  id: string;
  index: number;
  action: "localWrite" | "generateImage" | "generateVideo";
  state: string;
  taskId?: string;
  artifacts: { path: string; mediaType: string; mimeType?: string; sha256: string }[];
  request?: { providerId?: string; modelId?: string; prompt?: string };
  originalPrompt?: string;
  promptSkill?: { name: string; version?: string; sha256: string };
};
type PlanRecord = {
  id: string;
  revision: number;
  status: string;
  title?: string;
  adoptedPath?: string;
  adoptions?: { path: string; mediaType: string; stepId: string; sha256: string; adoptedAt: number }[];
  steps: PlanStep[];
};
type TaskRecord = {
  taskId: string;
  cwd?: string;
  mediaType?: string;
  state: string;
  request?: { providerId?: string; modelId?: string; prompt?: string };
  result?: { code: number; data: { path: string; mimeType: string; mediaType: string }[] | null; message: string };
  checkpoint?: { files?: { path: string; sha256?: string }[]; providerData?: { providerTaskId?: unknown } };
};

function workspaceRelativePath(workspace: string, path: string) {
  if (!path || isAbsolute(path) || path.split(/[\\/]/).some(part => !part || part === "." || part === "..")) {
    throw new Error("产物路径必须是工作区内的相对路径");
  }
  const target = resolve(workspace, path);
  const prefix = `${workspace}${sep}`;
  if (!target.startsWith(prefix)) throw new Error("产物路径超出工作区");
  return target;
}

function taskStateForPlan(state: string) {
  if (state === "succeeded") return "succeeded";
  if (state === "failed" || state === "cancelled") return "failed";
  if (state === "unknown" || state === "interrupted") return state;
  return "running";
}

export async function inspectPlanData(options: { dataDirectory: string; workspace: string; planId: string; tasks?: boolean }) {
  const dataDirectory = resolve(options.dataDirectory);
  const workspace = await realpath(options.workspace);
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(options.planId)) throw new Error("计划 ID 无效");
  const hash = workspaceHash(workspace);
  const planPath = join(dataDirectory, "creativeRuns", `workspace${hash}`, `plan${options.planId.replaceAll("-", "").toLowerCase()}.json`);
  const record = JSON.parse(await readFile(planPath, "utf8")) as PlanRecord;
  if (record.id !== options.planId) throw new Error("计划文件标识不一致");

  const artifacts = [];
  for (const step of record.steps) {
    for (const artifact of step.artifacts) {
      const target = workspaceRelativePath(workspace, artifact.path);
      const actual = await hashPlainFile(target).catch(() => undefined);
      artifacts.push({
        stepIndex: step.index, path: artifact.path, mediaType: artifact.mediaType,
        expected: artifact.sha256, actual: actual?.sha256 ?? null, match: actual?.sha256 === artifact.sha256,
      });
    }
  }
  const adoptions = [];
  for (const adoption of record.adoptions ?? []) {
    const step = record.steps.find(item => item.id === adoption.stepId);
    const artifact = step?.artifacts.find(item => item.path === adoption.path);
    const actual = artifact ? await hashPlainFile(workspaceRelativePath(workspace, adoption.path)).catch(() => undefined) : undefined;
    adoptions.push({
      path: adoption.path, mediaType: adoption.mediaType, stepIndex: step?.index ?? null, stepId: adoption.stepId,
      expected: adoption.sha256, actual: actual?.sha256 ?? null,
      match: !!artifact && adoption.sha256 === artifact.sha256 && actual?.sha256 === adoption.sha256,
    });
  }
  let legacyAdoption: { path: string; expected: string | null; actual: string | null; match: boolean } | undefined;
  if (record.adoptedPath) {
    const artifact = record.steps.flatMap(step => step.artifacts).find(item => item.path === record.adoptedPath);
    const actual = await hashPlainFile(workspaceRelativePath(workspace, record.adoptedPath)).catch(() => undefined);
    legacyAdoption = {
      path: record.adoptedPath, expected: artifact?.sha256 ?? null, actual: actual?.sha256 ?? null,
      match: !!artifact && actual?.sha256 === artifact.sha256,
    };
  }

  const taskChecks = [];
  if (options.tasks) {
    for (const step of record.steps) {
      if (step.action === "localWrite") continue;
      if (!step.taskId) {
        if (step.state !== "pending") {
          taskChecks.push({ stepIndex: step.index, taskId: null, ok: false, error: "步骤缺少媒体任务 ID" });
        }
        continue;
      }
      const taskPath = join(dataDirectory, "mediaTasks", `workspace${hash}`, `task${step.taskId.replaceAll("-", "").toLowerCase()}.json`);
      const task = await readFile(taskPath, "utf8").then(text => JSON.parse(text) as TaskRecord).catch(() => undefined);
      if (!task) { taskChecks.push({ stepIndex: step.index, taskId: step.taskId, ok: false, error: "媒体任务记录不存在" }); continue; }
      const expectedMediaType = step.action === "generateImage" ? "image" : "video";
      const stateMatch = task.state === "unknown"
        ? step.state === "unknown"
        : step.state === "running"
          ? ["submitted", "running", "reconciling"].includes(task.state)
          : taskStateForPlan(task.state) === step.state;
      const mediaTypeMatch = task.mediaType === expectedMediaType && task.taskId === step.taskId;
      const promptMatch = task.request?.prompt === step.request?.prompt
        && task.request?.providerId === step.request?.providerId && task.request?.modelId === step.request?.modelId;
      const resultPaths = new Set((task.result?.data ?? []).map(item => item.path));
      const artifactsMatch = task.state === "succeeded"
        ? step.artifacts.every(artifact => resultPaths.has(artifact.path))
        : step.artifacts.length === 0;
      const checkpointFiles = task.checkpoint?.files ?? [];
      const checkpointHashMatch = step.artifacts.every(artifact => {
        const checkpoint = checkpointFiles.find(item => item.path === artifact.path);
        return !checkpoint || !checkpoint.sha256 || checkpoint.sha256 === artifact.sha256;
      });
      const providerTaskId = typeof task.checkpoint?.providerData?.providerTaskId === "string"
        ? task.checkpoint.providerData.providerTaskId : null;
      taskChecks.push({
        stepIndex: step.index, taskId: step.taskId, ok: stateMatch && mediaTypeMatch && promptMatch && artifactsMatch && checkpointHashMatch,
        state: task.state, expectedStepState: step.state, stateMatch, mediaType: task.mediaType, mediaTypeMatch,
        promptMatch, artifactsMatch, checkpointHashMatch, hasProviderTaskId: !!providerTaskId, providerTaskId,
      });
    }
  }

  const ok = artifacts.every(item => item.match)
    && adoptions.every(item => item.match)
    && (!legacyAdoption || legacyAdoption.match)
    && taskChecks.every(item => item.ok);
  return {
    planId: record.id, revision: record.revision, status: record.status, title: record.title ?? null,
    adoptedPath: record.adoptedPath ?? null, adoptions, ...(legacyAdoption ? { legacyAdoption } : {}),
    steps: record.steps.map(step => ({
      index: step.index, action: step.action, state: step.state, taskId: step.taskId ?? null,
      ...(step.originalPrompt ? { originalPromptLength: step.originalPrompt.length } : {}),
      ...(step.promptSkill ? { promptSkill: step.promptSkill } : {}),
      artifacts: step.artifacts.map(item => item.path),
    })),
    artifacts, tasks: taskChecks, ok,
  };
}
