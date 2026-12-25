import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { lstat, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";

export function desktopLaunchEnv(root: string) {
  const normalized = resolve(root);
  return {
    WEBVIEW2_USER_DATA_FOLDER: join(normalized, "webview2"),
    TOONFLOW_DATA_DIR: join(normalized, "data"),
    TMP: join(normalized, "temp"),
    TEMP: join(normalized, "temp"),
    LOCALAPPDATA: join(normalized, "localappdata"),
    APPDATA: join(normalized, "appdata"),
  };
}

async function assertFreshAcceptanceRoot(root: string) {
  const normalized = resolve(root);
  if (!/^[A-Za-z]:\\/.test(normalized) || normalized.length < 4) throw new Error("隔离根必须是绝对路径，不能是盘符根目录");
  const lower = normalized.toLowerCase();
  const forbidden = [
    resolve(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local")),
    resolve(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming")),
    resolve(homedir(), "AppData"),
    resolve(import.meta.dirname, "..", "toonflow"),
  ];
  if (forbidden.some(parent => lower === parent.toLowerCase() || lower.startsWith(`${parent.toLowerCase()}${sep}`))) {
    throw new Error("隔离根不能位于正式应用数据目录或产品仓库内");
  }
  if (existsSync(normalized)) throw new Error("隔离根已存在，拒绝覆盖；请使用新的目录");
  await mkdir(normalized, { recursive: false });
  return normalized;
}

function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function writeIsolatedSettings(root: string, workspace: string, projectName: string, synthetic?: { connectionId: string; modelId: string; endpoint: string }) {
  const now = Date.now();
  const project = { directory: workspace, name: projectName, lastOpenedAt: now };
  const settings = {
    mediaGenerationDisabledOnce: true,
    settings: {
      multiTenantEnabled: false,
      helloCompleted: true,
      customProviders: [],
      mediaProviderConfigs: {},
      toonflowProvider: null,
      stores: {
        "toonflow.projectList": {
          project,
          projectList: [project],
          sceneList: [],
          lastChatSessionByDirectory: {},
          ...(synthetic ? { lastChatModelByDirectory: { [workspace]: JSON.stringify([synthetic.connectionId, synthetic.modelId]) } } : {}),
        },
      },
    },
  };
  await writeFile(join(root, "data", "settings.json"), `${JSON.stringify(settings, null, 2)}\n`, "utf8");
  const { localUserProfileUserId } = await import("../toonflow/packages/assets/userProfile.ts");
  await writeFile(join(root, "data", "user-profile.json"), `${JSON.stringify({
    schemaVersion: 1,
    userId: localUserProfileUserId,
    name: "验收用户",
    email: "acceptance@example.invalid",
    organization: "eVideo 隔离验收",
    jobTitle: "验收",
    userType: "LOCAL",
  }, null, 2)}\n`, "utf8");
}

async function seedSyntheticChat(root: string, port: number) {
  const endpoint = `http://127.0.0.1:${port}/v1`;
  const connectionId = `eVideo${createHash("sha256").update(`wp07:${root}:${port}`).digest("hex").slice(0, 32)}`;
  const modelId = "wp07-synthetic-chat";
  const catalogDirectory = join(root, "data", "localModelCatalog");
  const helperPath = join(root, "app", "eVideo", "Resources", "app", "modelCatalogAcl.exe");
  const { openModelCatalog } = await import("../toonflow/apps/desktop/src/modelCatalogStore.ts");
  const { openModelCredentialProtection } = await import("../toonflow/apps/desktop/src/modelCredential.ts");
  const store = openModelCatalog(catalogDirectory, () => openModelCredentialProtection(), {
    buildScope: "production",
    security: {
      helperPath,
      scope: "custom",
      userDataRoot: join(root, "data"),
      localAppDataRoot: join(root, "localappdata"),
      userDataDirectoryName: "eVideo",
    },
  });
  try {
    let snapshot = store.read();
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId,
      connection: {
        name: "WP07 合成 Chat",
        protocolId: "openai-completions",
        endpoint,
        enabled: true,
        config: { timeout: 60, retries: 0, headers: [], organization: "" },
      },
      models: [{
        id: modelId,
        remoteModelId: modelId,
        displayName: "WP07 合成 Chat",
        enabled: true,
        capabilities: [{ id: "chat" }],
      }],
      credentialAction: "replace",
      secret: "wp07-synthetic-local-key",
    });
    snapshot = store.save({
      kind: "default",
      revision: snapshot.revision,
      capabilityId: "chat",
      model: { connectionId, modelId },
    });
    if (snapshot.credentialStatus[connectionId] !== "stored") throw new Error("合成 Chat 凭据未保存到隔离模型目录");
  } finally {
    store.close();
  }
  return { connectionId, modelId, endpoint };
}

export async function prepareDesktopIsolation(options: { root: string; archive: string; projectName?: string; syntheticChatPort?: number }) {
  const root = await assertFreshAcceptanceRoot(options.root);
  const archive = resolve(options.archive);
  const archiveInfo = await lstat(archive);
  if (!archiveInfo.isFile() || archiveInfo.isSymbolicLink()) throw new Error("构建归档必须是普通文件");
  const archiveBytes = await readFile(archive);
  const metadataPath = join(dirname(archive), "eVideo-Setup.metadata.json");
  const metadata = await readFile(metadataPath, "utf8").then(text => JSON.parse(text) as { hash?: string }).catch(() => undefined);
  for (const directory of ["app", "data", "localappdata", "appdata", "temp", "webview2", "logs"]) {
    await mkdir(join(root, directory), { recursive: false });
  }
  const projectName = options.projectName ?? basename(root);
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(projectName)) throw new Error("项目名只能包含字母、数字、下划线和连字符");
  const workspace = join(root, "workspaces", projectName);
  await mkdir(join(root, "workspaces"));
  await mkdir(workspace);
  const extracted = spawnSync("tar", ["-xf", archive, "-C", join(root, "app")], { encoding: "utf8", windowsHide: true });
  if (extracted.error || extracted.status !== 0) throw new Error(`解包构建归档失败：${extracted.stderr || extracted.error?.message || extracted.status}`);
  const launcher = join(root, "app", "eVideo", "bin", "launcher.exe");
  const launcherInfo = await stat(launcher).catch(() => undefined);
  if (!launcherInfo?.isFile()) throw new Error("解包后的桌面启动器不存在");
  if (options.syntheticChatPort !== undefined) {
    if (!Number.isSafeInteger(options.syntheticChatPort) || options.syntheticChatPort < 1 || options.syntheticChatPort > 65535) {
      throw new Error("synthetic-chat-port 必须是 1–65535 的整数");
    }
  }
  const syntheticChat = options.syntheticChatPort === undefined ? undefined : await seedSyntheticChat(root, options.syntheticChatPort);
  await writeIsolatedSettings(root, workspace, projectName, syntheticChat);
  const env = desktopLaunchEnv(root);
  await writeFile(join(root, "logs", "launch-env.json"), `${JSON.stringify(env, null, 2)}\n`, "utf8");
  return {
    root, archive, archiveBytes: archiveBytes.length, archiveSha256: sha256(archiveBytes), buildHash: metadata?.hash ?? null,
    project: projectName, workspace, dataDirectory: join(root, "data"), launcher,
    launchEnvPath: join(root, "logs", "launch-env.json"),
    ...(syntheticChat ? { syntheticChat } : {}),
  };
}

function psQuote(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

function desktopProcesses(root: string): { id: number; name: string; path: string }[] {
  const script = `$root=${psQuote(resolve(root))}; Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { [pscustomobject]@{ id=$_.Id; name=$_.ProcessName; path=$_.Path } } | ConvertTo-Json -Compress`;
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { encoding: "utf8", windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`查询隔离进程失败：${result.stderr || result.error?.message || result.status}`);
  const text = result.stdout.trim();
  if (!text) return [];
  const parsed = JSON.parse(text) as { id: number; name: string; path: string } | { id: number; name: string; path: string }[];
  return Array.isArray(parsed) ? parsed : [parsed];
}

export async function startDesktop(options: { root: string }) {
  const root = resolve(options.root);
  const envPath = join(root, "logs", "launch-env.json");
  const stored = JSON.parse(await readFile(envPath, "utf8")) as Record<string, string>;
  const expected = desktopLaunchEnv(root);
  if (JSON.stringify(stored) !== JSON.stringify(expected)) throw new Error("隔离启动环境与目标根不一致，拒绝启动");
  const launcher = join(root, "app", "eVideo", "bin", "launcher.exe");
  if (!existsSync(launcher)) throw new Error("桌面启动器不存在，请先准备隔离根");
  const running = desktopProcesses(root);
  if (running.length) throw new Error(`隔离根已有进程运行：${running.map(item => item.id).join(",")}`);
  const child = spawn(launcher, [], {
    cwd: dirname(launcher),
    env: { ...process.env, ...expected },
    detached: true,
    stdio: "ignore",
    windowsHide: false,
  });
  child.unref();
  if (!child.pid) throw new Error("桌面启动器未返回进程 ID");
  await writeFile(join(root, "logs", "launcher.pid"), `${child.pid}\n`, "utf8");
  return { root, launcher, launcherPid: child.pid };
}

export async function stopDesktop(options: { root: string }) {
  const root = resolve(options.root);
  const running = desktopProcesses(root);
  const stopped = [];
  for (const processInfo of running) {
    try { process.kill(processInfo.id); stopped.push(processInfo); } catch { /* 已退出 */ }
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    if (!desktopProcesses(root).length) break;
    await new Promise(resolveWait => setTimeout(resolveWait, 250));
  }
  const remaining = desktopProcesses(root);
  return { root, stopped, remaining };
}
