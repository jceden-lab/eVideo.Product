import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE 定向验证。
 *
 * 覆盖本轮 M5 核心缺陷的最小修复：
 *   D-01 全新工程第一次登记本机视频（服务端写入边界初始化目标目录、独占写入、同名策略、并发、失败不改工程）
 *   D-02 导览状态与首页文件夹记忆的设备级持久化（跨进程稳定、旧 localStorage 兼容迁移、语义不变）
 *   D-03 首页同时缺少文件夹与模型时两条原因都可见
 *   D-04 重新提交新计划后旧计划卡立即刷新（不改变 M2 计划生命周期）
 *   D-05 停止生成语义（只调查，不改产品代码；用真实 Local Server + 慢回复桩验证）
 *   D-07 首页需求送达工作区会话（导览不抢刚打开的 AI 创作面板）
 *
 * 只读源码 + 隔离临时目录 + 合成输入；不启动正式桌面、不联网、不调用真实模型、不改动既有工程数据。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-m5-defect-closure-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;
// Local Server 只允许操作服务器数据目录下的工作区（与真实部署一致）。
const workspacesRoot = join(dataDirectory, "workspaces");
await mkdir(workspacesRoot, { recursive: true });

const repo = resolve(import.meta.dir, "..");
const read = (path: string) => readFile(resolve(repo, path), "utf8");

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const devicePref = await import("../toonflow/apps/web/src/lib/devicePreferenceStorage.ts");
const tourState = await import("../toonflow/apps/web/src/lib/tour/state.ts");
const tourCampaigns = await import("../toonflow/apps/web/src/lib/tour/campaigns.ts");
const tourResume = await import("../toonflow/apps/web/src/lib/tour/resume.ts");
const homePref = await import("../toonflow/apps/web/src/lib/homeDirectoryPreference.ts");
const planSync = await import("../toonflow/apps/web/src/lib/creativePlanSync.ts");
const videoReg = await import("../toonflow/apps/web/src/lib/localVideoRegistration.ts");
const { setModelExecutionMode } = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { applyCatalogChange } = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
const { validateCatalogV2 } = await import("../toonflow/packages/modelCatalog/catalogV2.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } = await import("./serverLicenseTestKit.ts");

const servers: ReturnType<typeof Bun.serve>[] = [];

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  await Promise.all(servers.map(server => server.stop(true)));
  if (!resolve(root).startsWith(resolve(tmpdir()))) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

type MemoryStorage = {
  data: Map<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function memoryStorage(): MemoryStorage {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

async function exists(path: string) {
  return stat(path).then(() => true, () => false);
}

async function bootApp() {
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const webRoot = join(root, "web");
  await mkdir(webRoot, { recursive: true });
  const app = await createApp({ webRoot, dataDirectory, productIdentity: createProductIdentity("v2", "2.0.0"), licenseAuthority: authorizedLicenseAuthority() });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise<void>(resolvePromise => server.close(() => resolvePromise())) };
}

async function putWorkspaceFile(base: string, directory: string, path: string, bytes: Uint8Array, exclusive: boolean) {
  const query = `directory=${encodeURIComponent(directory)}&path=${encodeURIComponent(path)}${exclusive ? "&exclusive=true" : ""}`;
  const response = await fetch(`${base}/api/workspaces/files/write?${query}`, {
    method: "PUT",
    headers: { "x-toonflow-workspace": "1", "content-type": "application/octet-stream" },
    body: bytes,
  });
  const text = await response.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = undefined; }
  return { status: response.status, body, text };
}

async function postJson(base: string, path: string, payload: unknown) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = undefined; }
  return { status: response.status, body, text };
}

const mp4 = (seed: number) => new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, seed, seed + 1]);

test("D-01 全新工程第一次登记本机视频：服务端写入边界初始化 assets/videos，独占写入、哈希一致、不改工程文件", async () => {
  const directory = join(workspacesRoot, "d01-fresh");
  await mkdir(directory, { recursive: true });
  const created = await project.initializeProject(directory);
  assert.equal(created.revision, 1);
  // 全新空工程：没有 assets/videos 目录（D-01 的复现前提）。
  assert.equal(await exists(join(directory, "assets", "videos")), false);
  const projectBefore = await readFile(join(directory, "project.json"), "utf8");

  const app = await bootApp();
  try {
    const bytes = mp4(1);
    const written = await putWorkspaceFile(app.base, directory, "assets/videos/旅行.mp4", bytes, true);
    assert.equal(written.status, 200, written.text.slice(0, 300));
    assert.equal(await exists(join(directory, "assets", "videos")), true, "服务端写入边界应初始化缺失的目标目录");
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "videos", "旅行.mp4"))), bytes);
    // 写入本身不动 project.json（登记是下一步，由 registerAsset 负责）。
    assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);

    const registered = await postJson(app.base, "/api/project/registerAsset", { directory, baseRevision: 1, path: "assets/videos/旅行.mp4" });
    assert.equal(registered.status, 200, registered.text.slice(0, 300));
    const projectState = registered.body.data.project;
    assert.equal(projectState.revision, 2);
    assert.equal(projectState.assets.length, 1);
    const asset = projectState.assets[0];
    assert.equal(asset.kind, "video");
    assert.equal(asset.mimeType, "video/mp4");
    assert.equal(asset.origin, "original");
    assert.equal(asset.path, "assets/videos/旅行.mp4");
    // 哈希与磁盘内容一致。
    assert.equal(asset.sha256, createHash("sha256").update(bytes).digest("hex"));
    assert.equal(createHash("sha256").update(await readFile(join(directory, asset.path))).digest("hex"), asset.sha256);

    // 已登记原始素材受保护：再次独占写入同名路径被拒绝（不覆盖），原文件字节不变，工程文件不变。
    const registeredBefore = await readFile(join(directory, "project.json"), "utf8");
    const conflict = await putWorkspaceFile(app.base, directory, "assets/videos/旅行.mp4", mp4(9), true);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.data.code, "PROJECT_ORIGINAL_ASSET_PROTECTED");
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "videos", "旅行.mp4"))), bytes);
    assert.equal(await readFile(join(directory, "project.json"), "utf8"), registeredBefore);

    // 未登记但磁盘上已有的同名文件：独占写入同样被拒绝（EEXIST），原文件不被覆盖。
    const onDiskBytes = mp4(5);
    await writeFile(join(directory, "assets", "videos", "新片.mp4"), onDiskBytes);
    const existsConflict = await putWorkspaceFile(app.base, directory, "assets/videos/新片.mp4", mp4(6), true);
    assert.equal(existsConflict.status, 409);
    assert.equal(existsConflict.body.data.code, "EEXIST");
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "videos", "新片.mp4"))), onDiskBytes);

    // 同名冲突递增策略：下一个不重复的名字（-2）与同名不同扩展名（.mov）各自独立。
    const second = await putWorkspaceFile(app.base, directory, "assets/videos/旅行-2.mp4", mp4(2), true);
    assert.equal(second.status, 200, second.text.slice(0, 300));
    const otherExtension = await putWorkspaceFile(app.base, directory, "assets/videos/旅行.mov", mp4(3), true);
    assert.equal(otherExtension.status, 200, otherExtension.text.slice(0, 300));
    assert.equal(videoReg.videoAssetTargetPath("旅行.mp4", ["assets/videos/旅行.mp4", "assets/videos/旅行-2.mp4"]), "assets/videos/旅行-3.mp4");
    assert.equal(videoReg.videoAssetTargetPath("旅行.MP4", ["assets/videos/旅行.mp4"]), "assets/videos/旅行-2.mp4");
    assert.equal(videoReg.videoAssetTargetPath("旅行.mov", ["assets/videos/旅行.mp4"]), "assets/videos/旅行.mov");
    // Windows 文件系统大小写不敏感：换大小写也算同名，独占写入不会覆盖。
    if (process.platform === "win32") {
      const cased = await putWorkspaceFile(app.base, directory, "assets/videos/新片.MP4", mp4(4), true);
      assert.equal(cased.status, 409, cased.text.slice(0, 200));
      assert.equal(cased.body.data.code, "EEXIST");
      assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "videos", "新片.mp4"))), onDiskBytes);
    }
    // 100 MB 上限与独占写入语义不变。
    assert.equal(videoReg.localVideoMaxBytes, 100 * 1024 * 1024);
    const writeRoute = await read("toonflow/apps/server/src/routes/workspaces/files/write.ts");
    assert.match(writeRoute, /if \(exclusive\) await u\.workspaceFile\.ensureWorkspaceDirectory\(directory, path\)/);
    assert.match(writeRoute, /await u\.workspaceFile\.writeWorkspaceFile\(path, bytes, exclusive\)/);
  } finally { await app.close(); }
});

test("D-01 并发与失败边界：并发独占写只有一个成功、并发建目录都成功、失败不改工程文件、非独占保存不凭空建目录", async () => {
  const directory = join(workspacesRoot, "d01-concurrency");
  await mkdir(directory, { recursive: true });
  await project.initializeProject(directory);
  const projectBefore = await readFile(join(directory, "project.json"), "utf8");
  const app = await bootApp();
  try {
    // 同一个新路径的并发独占写：只有一个成功，另一个被拒绝，磁盘内容等于成功那一份。
    const [left, right] = await Promise.all([
      putWorkspaceFile(app.base, directory, "assets/videos/并发.mp4", mp4(11), true),
      putWorkspaceFile(app.base, directory, "assets/videos/并发.mp4", mp4(12), true),
    ]);
    const statuses = [left.status, right.status].sort();
    assert.deepEqual(statuses, [200, 409], `${left.text.slice(0, 120)} | ${right.text.slice(0, 120)}`);
    const loser = left.status === 409 ? left : right;
    assert.ok(["EEXIST", "EBUSY"].includes(loser.body.data.code), `并发拒绝码 ${loser.body.data.code}`);
    const winnerBytes = left.status === 200 ? mp4(11) : mp4(12);
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "videos", "并发.mp4"))), winnerBytes);

    // 同一个还不存在的目录里并发写两个不同文件：两个都成功（目录创建对并发友好）。
    const [first, second] = await Promise.all([
      putWorkspaceFile(app.base, directory, "assets/newdir/a.mp4", mp4(21), true),
      putWorkspaceFile(app.base, directory, "assets/newdir/b.mp4", mp4(22), true),
    ]);
    assert.equal(first.status, 200, first.text.slice(0, 200));
    assert.equal(second.status, 200, second.text.slice(0, 200));
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "newdir", "a.mp4"))), mp4(21));
    assert.deepEqual(new Uint8Array(await readFile(join(directory, "assets", "newdir", "b.mp4"))), mp4(22));

    // 写入失败（目标路径被同名文件占用）：不写文件、不改 project.json。
    await writeFile(join(directory, "assets", "blocker"), "x");
    const blocked = await putWorkspaceFile(app.base, directory, "assets/blocker/x.mp4", mp4(31), true);
    assert.equal(blocked.status, 409, blocked.text.slice(0, 200));
    assert.equal(blocked.body.data.code, "EPATHBLOCKED");
    assert.equal(await exists(join(directory, "assets", "blocker", "x.mp4")), false);
    assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);

    // 越界路径仍然被拒绝。
    const traversal = await putWorkspaceFile(app.base, directory, "../escape.mp4", mp4(41), true);
    assert.equal(traversal.status, 400);

    // 非独占保存（覆盖已有文件的场景）不改变原有行为：缺失目录不会被凭空创建。
    const nonExclusive = await putWorkspaceFile(app.base, directory, "assets/missing-dir/x.mp4", mp4(51), false);
    assert.notEqual(nonExclusive.status, 200);
    assert.equal(await exists(join(directory, "assets", "missing-dir")), false);

    // 登记失败（过期 revision）同样不改 project.json。
    const stale = await postJson(app.base, "/api/project/registerAsset", { directory, baseRevision: 7, path: "assets/videos/并发.mp4" });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.data.code, "PROJECT_REVISION_CONFLICT");
    assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);

    // 并发登记同一份文件：只有一个成功，另一个是 revision 冲突。
    const [regA, regB] = await Promise.all([
      postJson(app.base, "/api/project/registerAsset", { directory, baseRevision: 1, path: "assets/videos/并发.mp4" }),
      postJson(app.base, "/api/project/registerAsset", { directory, baseRevision: 1, path: "assets/videos/并发.mp4" }),
    ]);
    assert.deepEqual([regA.status, regB.status].sort(), [200, 409]);
    const stored = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(stored.assets.length, 1);
    assert.equal(stored.assets[0].sha256, createHash("sha256").update(winnerBytes).digest("hex"));
  } finally { await app.close(); }
});

test("D-02 设备级持久化：跨进程重启仍能读到导览状态与首页文件夹记忆，旧 localStorage 只做兼容迁移", () => {
  const device = memoryStorage();
  const legacy = memoryStorage();
  const campaigns = tourCampaigns.tourCampaigns;
  const home = campaigns.find(campaign => campaign.id === "home")!;
  const workspace = campaigns.find(campaign => campaign.id === "workspace")!;

  // 旧版本留下的同 origin localStorage 状态：设备级存储为空时按原样迁移，旧值保留不删除。
  legacy.setItem(tourState.tourStateStorageKey, JSON.stringify({
    version: 1,
    campaigns: { home: { id: "home", revision: 1, completedRevision: 1, skippedRevision: 0, autoShownRevision: 1, completedAt: 1, manualReplays: 0 } },
  }));
  const firstRun = devicePref.createDevicePreferenceStorage(device, legacy)!;
  const migrated = tourState.loadTourState(firstRun);
  assert.equal(tourState.campaignState(migrated, "home").completedRevision, 1);
  assert.equal(tourState.shouldAutoStart(migrated, home), false);
  assert.ok(device.getItem(tourState.tourStateStorageKey), "旧值应写入设备级存储");
  assert.ok(legacy.getItem(tourState.tourStateStorageKey), "旧 localStorage 值保留");

  // 设备级已有值时不回退到旧 localStorage（设备级优先）。
  legacy.setItem(tourState.tourStateStorageKey, JSON.stringify({ version: 1, campaigns: { home: { id: "home", revision: 1, skippedRevision: 1, manualReplays: 0 } } }));
  assert.equal(tourState.campaignState(tourState.loadTourState(firstRun), "home").completedRevision, 1, "设备级值不被旧值覆盖");
  assert.equal(tourState.campaignState(tourState.loadTourState(firstRun), "home").skippedRevision, 0);

  // 模拟「进程重启」：新的存储实例指向同一份设备级数据（新的 WebView2 origin 读不到旧 localStorage）。
  const nextProcess = devicePref.createDevicePreferenceStorage(memoryStorageView(device), memoryStorage());
  try {
    devicePref.registerDevicePreferenceStorage(firstRun);
    assert.equal(devicePref.defaultPreferenceStorage(), firstRun);
    // 跳过 workspace 导览、并让 plan 导览停在第 2 步（异常中断进度）。
    let state = tourState.loadTourState();
    state = tourState.recordSkipped(state, workspace);
    const plan = campaigns.find(campaign => campaign.id === "plan")!;
    state = tourState.recordAutoShown(state, plan);
    state = tourState.recordProgress(state, plan, { stepId: plan.steps[1]!.id, stepIndex: 1 });
    tourState.saveTourState(state);
    homePref.saveHomeDirectory("E:\\Projects\\纸船");

    // 重启后：已完成 / 已跳过的 campaign 不再自动播放，中断的仍可恢复，文件夹记忆恢复。
    devicePref.registerDevicePreferenceStorage(nextProcess);
    const restarted = tourState.loadTourState();
    assert.equal(tourState.shouldAutoStart(restarted, home), false, "完成后重启不再自动播放");
    assert.equal(tourState.shouldAutoStart(restarted, workspace), false, "跳过后重启不再自动播放");
    const progress = tourState.pendingProgress(restarted, plan);
    assert.equal(progress?.stepId, plan.steps[1]!.id);
    assert.equal(progress?.stepIndex, 1);
    const decision = tourResume.decideAutoStart(restarted, plan, {
      routePath: "/workspace", projectOpen: true, visible: () => true, primaryVisible: () => true,
    });
    assert.equal(decision.action, "start");
    assert.equal(decision.action === "start" ? decision.reason : "", "resume");
    assert.equal(decision.action === "start" ? decision.resume?.stepId : "", plan.steps[1]!.id);
    assert.equal(homePref.loadHomeDirectory(), "E:\\Projects\\纸船");

    // 恢复目标不可见 → 安全回退到起始步骤；起始步骤也不可见 → 暂缓。
    const hidden = tourResume.decideAutoStart(restarted, plan, {
      routePath: "/workspace", projectOpen: true,
      visible: step => step.id === plan.steps[0]!.id, primaryVisible: () => true,
    });
    assert.equal(hidden.action, "start");
    assert.equal(hidden.action === "start" ? hidden.reason : "", "fallback");
    assert.equal(hidden.action === "start" ? hidden.resume : null, null);
    const notReady = tourResume.decideAutoStart(restarted, plan, {
      routePath: "/workspace", projectOpen: true, visible: () => false, primaryVisible: () => false,
    });
    assert.equal(notReady.action, "defer");
    assert.equal(notReady.action === "defer" ? notReady.reason : "", "not-ready");

    // 手动重播不重置自动播放记录（完成 / 跳过 / 进度都不变）。
    const before = tourState.campaignState(restarted, "home");
    const replayed = tourState.recordManualReplay(restarted, home);
    const after = tourState.campaignState(replayed, "home");
    assert.equal(after.completedRevision, before.completedRevision);
    assert.equal(after.skippedRevision, before.skippedRevision);
    assert.equal(after.autoShownRevision, before.autoShownRevision);
    assert.equal(after.manualReplays, before.manualReplays + 1);
    assert.equal(tourState.shouldAutoStart(replayed, home), false);
    // 清空记录只作用于设备级存储。
    tourState.clearTourState();
    assert.equal(device.getItem(tourState.tourStateStorageKey), null);
  } finally {
    devicePref.registerDevicePreferenceStorage(null);
  }

  // 设备级存储不可用（无注册、无 localStorage）时退回空状态，不抛错。
  assert.equal(devicePref.defaultPreferenceStorage(), null);
  assert.equal(tourState.loadTourState().campaigns.home, undefined);
  assert.equal(homePref.loadHomeDirectory(), "");
  assert.equal(devicePref.createDevicePreferenceStorage(null, legacy), legacy);
  const legacyOnly = devicePref.createDevicePreferenceStorage(null, legacy);
  assert.equal(legacyOnly?.getItem(tourState.tourStateStorageKey), legacy.getItem(tourState.tourStateStorageKey));
});

function memoryStorageView(source: MemoryStorage): MemoryStorage {
  // 同一份设备级数据的另一个「进程」视图：读到的就是上一个进程写入的内容。
  return {
    data: source.data,
    getItem: (key: string) => source.getItem(key),
    setItem: (key: string, value: string) => source.setItem(key, value),
    removeItem: (key: string) => source.removeItem(key),
  };
}

test("D-02 持久化位置：导览与文件夹记忆不再默认 localStorage，改走设备级 settings.stores 且不外发", async () => {
  const state = await read("toonflow/apps/web/src/lib/tour/state.ts");
  assert.match(state, /import \{ defaultPreferenceStorage \} from "\.\.\/devicePreferenceStorage"/);
  assert.match(state, /export function defaultTourStorage\(\): TourStorage \| null \{\s*return defaultPreferenceStorage\(\);/);
  assert.doesNotMatch(state, /localStorage\.|typeof localStorage/);
  const home = await read("toonflow/apps/web/src/lib/homeDirectoryPreference.ts");
  assert.match(home, /function defaultStorage\(\): PreferenceStorage \| null \{\s*return defaultPreferenceStorage\(\);/);
  assert.doesNotMatch(home, /localStorage\.|typeof localStorage/);

  const settings = await read("toonflow/apps/web/src/stores/settings.ts");
  assert.match(settings, /export const devicePreferenceStorage = createStoreBucketStorage\(/);
  assert.match(settings, /\(\) => settingsStores\(\),\s*next => \{ settings\.value\.stores = next; \},/);

  // 设备级桶适配器：原样存取字符串（导览 JSON 文本与首页文件夹路径都必须原样往返），删除只删自己。
  let bucket: Record<string, unknown> = { "toonflow.projectList": { projects: [] } };
  const bucketStorage = devicePref.createStoreBucketStorage(() => bucket, next => { bucket = next; });
  assert.equal(bucketStorage.getItem("evideo.home.directory.v1"), null);
  bucketStorage.setItem("evideo.home.directory.v1", "E:\\Projects\\纸船");
  assert.equal(bucketStorage.getItem("evideo.home.directory.v1"), "E:\\Projects\\纸船");
  assert.equal(bucket["evideo.home.directory.v1"], "E:\\Projects\\纸船");
  const tourText = JSON.stringify({ version: 1, campaigns: { home: { id: "home", revision: 1, completedRevision: 1, skippedRevision: 0, autoShownRevision: 1, manualReplays: 0 } } });
  bucketStorage.setItem(tourState.tourStateStorageKey, tourText);
  assert.equal(bucketStorage.getItem(tourState.tourStateStorageKey), tourText);
  assert.equal(tourState.campaignState(tourState.parseTourState(JSON.parse(bucketStorage.getItem(tourState.tourStateStorageKey)!)), "home").completedRevision, 1);
  assert.deepEqual(bucket["toonflow.projectList"], { projects: [] }, "其它界面状态原样保留");
  bucketStorage.removeItem("evideo.home.directory.v1");
  assert.equal(bucketStorage.getItem("evideo.home.directory.v1"), null);
  assert.equal(bucketStorage.getItem(tourState.tourStateStorageKey), tourText);
  assert.equal(bucketStorage.getItem("toonflow.projectList"), JSON.stringify({ projects: [] }), "非字符串旧值按 JSON 文本读出，不被改写");
  const creation = await read("toonflow/apps/web/src/bootstrap/creation.ts");
  assert.match(creation, /registerDevicePreferenceStorage\(session\.publicWeb \? null : createDevicePreferenceStorage\(devicePreferenceStorage, browserLocalStorage\(\)\)\)/);

  // 设备级存储只读写本机设置桶：不发网络请求、不写项目文件、不带账号信息。
  const adapter = await read("toonflow/apps/web/src/lib/devicePreferenceStorage.ts");
  assert.doesNotMatch(adapter, /axios\.|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  assert.doesNotMatch(adapter, /project\.json|workspace/i);
  // campaign ID、revision 与状态语义保持原样。
  const campaigns = tourCampaigns.tourCampaigns;
  assert.deepEqual(campaigns.map(campaign => campaign.id), ["home", "workspace", "plan", "edit"]);
  assert.deepEqual(campaigns.map(campaign => campaign.revision), [1, 1, 1, 1]);
  assert.equal(tourState.tourStateStorageKey, "evideo.tour.state.v1");
  assert.equal(tourState.tourStateVersion, 1);
  assert.equal(homePref.homeDirectoryStorageKey, "evideo.home.directory.v1");
});

test("D-03 首页同时缺文件夹与模型：两条原因与各自入口同时显示", async () => {
  const composer = await read("toonflow/apps/web/src/components/studio/homeComposer.vue");
  assert.doesNotMatch(composer, /v-else-if="noChatModel"/, "模型原因不能再被文件夹原因的分支隐藏");
  const precheck = composer.slice(composer.indexOf('<div class="precheck"'), composer.indexOf("</div>", composer.indexOf('<div class="precheck"')));
  assert.match(precheck, /<p v-if="!homeDirectory">/);
  assert.match(precheck, /<p v-if="noChatModel">/);
  assert.match(precheck, /selectTarget\('browse'\)/);
  assert.match(precheck, /openModelSettings/);
  assert.match(precheck, /前往模型设置/);
  assert.match(precheck, /还没有选择项目文件夹/);
  assert.match(precheck, /还没有可用的对话模型/);
  // 两个缺失条件都成立时不能允许发送：发送仍依赖已选模型与已选文件夹（未改）。
  assert.match(composer, /if \(!homeDirectory\.value\) \{\s*ElMessage\.warning\("请先选择项目文件夹"\);/);
});

test("D-04 重新提交新计划后旧计划卡立即重新读取并显示已取消（不改变 M2 生命周期）", async () => {
  assert.equal(planSync.creativePlanReplacedEvent, "evideo:creative-plan-replaced");
  const detail = planSync.notifyCreativePlansReplaced(["a", "b", "a", "", 42 as unknown as string]);
  assert.deepEqual(detail.planIds, ["a", "b"]);
  assert.equal(planSync.planReplacedIncludes(detail, "a"), true);
  assert.equal(planSync.planReplacedIncludes(detail, "c"), false);
  assert.equal(planSync.planReplacedIncludes(undefined, "a"), false);
  assert.equal(planSync.planReplacedIncludes(detail, undefined), false);
  assert.deepEqual(planSync.notifyCreativePlansReplaced([]).planIds, []);

  const card = await read("toonflow/apps/web/src/components/agent/creativePlanCard.vue");
  assert.match(card, /import \{ creativePlanReplacedEvent, notifyCreativePlansReplaced, planReplacedIncludes/);
  assert.match(card, /if \(plan\.value\.supersedes\?\.length\) notifyCreativePlansReplaced\(plan\.value\.supersedes\)/);
  assert.match(card, /function onPlanReplaced\(event: Event\) \{\s*if \(planReplacedIncludes\(\(event as CustomEvent<CreativePlanReplacedDetail>\)\.detail, planId\.value\)\) void load\(\);/);
  assert.match(card, /window\.addEventListener\(creativePlanReplacedEvent, onPlanReplaced\)/);
  assert.match(card, /window\.removeEventListener\(creativePlanReplacedEvent, onPlanReplaced\)/);
  assert.match(card, /if \(plan\.value\.status !== "proposed"\) editing\.value = false;/);
  // 只重新读取；确认 / 拒绝 / 保存仍走 M2 既有接口与替代关系，没有新增确认路径。
  assert.match(card, /"\/api\/creative\/plans\/get"/);
  assert.match(card, /"\/api\/creative\/plans\/confirm"/);
  assert.match(card, /"\/api\/creative\/plans\/save"/);
  assert.match(card, /v-if="plan\.status === 'proposed'" class="planActions"/);
  // 服务端计划生命周期 / 确认链路未改：确认仍走既有 confirmPlan。
  const confirmRoute = await read("toonflow/apps/server/src/routes/creative/plans/confirm.ts");
  assert.match(confirmRoute, /u\.creative\.confirmPlan\(cwd, planId, input\)/);
});

test("D-07 首页需求送达：导览在待送达需求存在时暂缓自动开始，面板被收起不再把需求降级为草稿", async () => {
  const state = tourState.emptyTourState();
  const workspace = tourCampaigns.tourCampaigns.find(campaign => campaign.id === "workspace")!;
  const context = { routePath: "/workspace", projectOpen: true, visible: () => true, primaryVisible: () => true };
  assert.equal(tourResume.decideAutoStart(state, workspace, context).action, "start");
  const deferred = tourResume.decideAutoStart(state, workspace, { ...context, pendingDelivery: true });
  assert.equal(deferred.action, "defer");
  assert.equal(deferred.action === "defer" ? deferred.reason : "", "pending-delivery");
  // 需求送达后（pendingDelivery 为假）恢复正常的自动开始判定。
  assert.equal(tourResume.decideAutoStart(state, workspace, { ...context, pendingDelivery: false }).action, "start");
  // 其它前置条件仍然优先：已完成 / 已跳过不受影响。
  const done = tourState.recordCompleted(state, workspace);
  assert.equal(tourResume.decideAutoStart(done, workspace, { ...context, pendingDelivery: false }).action, "defer");

  const host = await read("toonflow/apps/web/src/components/tour/TourHost.vue");
  assert.match(host, /pendingDelivery: !!pending && pending\.directory === workspaceStore\.project\?\.directory/);
  assert.match(host, /watch\(\(\) => workspaceStore\.pendingAgentMessage\?\.state \?\? "", \(\) => \{ scheduleAutoStart\(6\); \}\);/);
  const conversation = await read("toonflow/apps/web/src/components/agent/conversation.vue");
  assert.match(conversation, /if \(!props\.active\) \{\s*\/\/ M5 D-07/);
  assert.match(conversation, /pendingConsuming = false;\s*return;\s*\}\s*if \(!filled \|\| input\.value !== instance/);
  // 待发送需求的判定不能要求画布上下文：默认的「项目内容」视图下画布未激活，getCanvasContext() 为 undefined，
  // 否则首页提交的需求永远不会送达（真实桌面复测发现）。
  assert.doesNotMatch(conversation, /&& !!createCanvasContext\?\.\(\) && \(!\(busy\.value/);
  assert.match(conversation, /return message\?\.state === "queued" && !props\.initialSession\?\.parentFile && props\.active && !locked\.value && !!input\.value\s*&& \(!\(busy\.value \|\| remoteRunning\.value\) \|\| !message\.attachments\?\.length\) \? message : null;/);
  // 首页需求仍然走既有 pendingAgentMessage → 会话提交链路（未新增旁路）。
  const home = await read("toonflow/apps/web/src/pages/home/index.vue");
  assert.match(home, /workspaceStore\.setPendingAgentMessage\(\{ \.\.\.request, directory: workspaceStore\.project!\.directory \}\)/);
  const workspacePage = await read("toonflow/apps/web/src/pages/workspace/index.vue");
  assert.match(workspacePage, /if \(!shouldOpenProjectChat\(\{ embedded: !!props\.embedded, directory, pending, drawerPage: drawerPage\.value \}\)\) return;/);
});

test("D-05 停止生成语义（只调查）：/api/agent/stop 与中止 SSE 连接都能真正取消在途回复", async () => {
  setModelExecutionMode("controlledBeta");
  let revision = 0;
  let catalog: any = { connections: [], models: [], defaults: {} };
  let keys: Record<string, string> = {};
  const snapshot = () => ({
    revision, schemaVersion: 2, writeEpoch: 1,
    catalog: validateCatalogV2(catalog, keys, "production"),
    credentialRefs: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
    credentialStatus: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production" as const,
  });
  const store = {
    read: snapshot,
    readSecret: () => "stub-chat-key",
    save(value: unknown) {
      const change = value as any;
      const result = applyCatalogChange(catalog, keys, { ...change, revision }, {
        now: 1_800_004_000_000, buildScope: "production",
        protectedSecret: change.kind === "connection" && change.credentialAction === "replace" ? `cipher:${change.connectionId}` : undefined,
      });
      catalog = result.catalog; keys = result.keys; revision++;
      return snapshot();
    },
  };
  // 与验收用的合成夹具同样的写法：响应前 sleep，不观察 request.signal（夹具 sleep 本身不可取消）。
  let abortedOnFixture = 0;
  const chat = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/v1/models") return Response.json({ object: "list", data: [{ id: "stub-slow", object: "model" }] });
      if (url.pathname !== "/v1/chat/completions") return new Response("not found", { status: 404 });
      request.signal.addEventListener("abort", () => { abortedOnFixture++; });
      await Bun.sleep(3000);
      const created = Math.floor(Date.now() / 1000);
      const chunk = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({
        id: "chatcmpl-d05", object: "chat.completion.chunk", created, model: "stub-slow",
        choices: [{ index: 0, delta, finish_reason: finish }],
      })}\n\n`;
      return new Response(`${chunk({ role: "assistant", content: "请求已处理。" })}${chunk({}, "stop")}data: [DONE]\n\n`, {
        headers: { "content-type": "text/event-stream; charset=utf-8" },
      });
    },
  });
  servers.push(chat);
  store.save({
    kind: "connection", revision: store.read().revision, connectionId: "eVideoD05StubChat",
    connection: { name: "D-05 回环慢回复桩", protocolId: "openai-completions", endpoint: `http://127.0.0.1:${chat.port}/v1`, enabled: true,
      config: { timeout: 30, retries: 0, headers: [], organization: "" } },
    models: [{ id: "stub-slow", remoteModelId: "stub-slow", displayName: "慢回复桩模型", enabled: true, capabilities: [{ id: "chat" }] }],
    credentialAction: "replace", secret: "stub-chat-key",
  });
  store.save({ kind: "default", revision: store.read().revision, capabilityId: "chat", model: { connectionId: "eVideoD05StubChat", modelId: "stub-slow" } });
  setLocalModelCatalogHost({ read: () => store.read(), readSecret: () => "synthetic-local-key" });

  const app = await bootApp();
  try {
    for (const mode of ["stop", "abort"] as const) {
      const directory = join(workspacesRoot, `d05-${mode}`);
      await mkdir(directory, { recursive: true });
      await project.initializeProject(directory);
      const runId = crypto.randomUUID();
      const clientController = new AbortController();
      const response = await fetch(`${app.base}/api/agent`, {
        method: "POST", headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
        body: JSON.stringify({ prompt: "慢回复计划：停止测试", directory, providerId: "eVideoD05StubChat", modelId: "stub-slow", runId }),
        signal: clientController.signal,
      });
      assert.equal(response.status, 200);
      const reader = response.body!.getReader();
      const pump = (async () => { try { while (!(await reader.read()).done) { /* 读到流结束 */ } } catch { /* 客户端中止属于预期 */ } })();
      await Bun.sleep(600);
      if (mode === "abort") clientController.abort();
      else {
        const stopped = await postJson(app.base, "/api/agent/stop", { directory, runIds: [runId] });
        assert.equal(stopped.status, 200, stopped.text.slice(0, 200));
      }
      await pump;
      await Bun.sleep(300);
      const sessionDirectory = join(directory, ".agent", "sessions");
      const files = await readdir(sessionDirectory);
      assert.equal(files.length, 1);
      const text = await readFile(join(sessionDirectory, files[0]!), "utf8");
      const entries = text.split("\n").filter(Boolean).map(line => JSON.parse(line));
      const assistant = entries.filter(entry => entry.type === "message" && entry.message?.role === "assistant");
      assert.equal(assistant.length, 1, `${mode}: 只应有一条被取消的助手记录`);
      assert.equal(assistant[0]!.message.stopReason, "aborted", `${mode}: 停止后的助手记录必须标记为 aborted`);
      assert.equal(JSON.stringify(assistant[0]!.message.content ?? []), "[]", `${mode}: 停止后不应写入模型正文`);
      assert.equal(text.includes("请求已处理"), false, `${mode}: 夹具 3 秒后的正文不能进入会话`);
      assert.equal(abortedOnFixture >= 1, true, "夹具侧请求应被真正中止（连接被关闭）");
    }
  } finally {
    await app.close();
    setLocalModelCatalogHost();
    setModelExecutionMode("standard");
  }
});
