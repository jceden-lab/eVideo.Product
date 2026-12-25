import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5 定向验证。
 *
 * 覆盖：D1 计划修改语义文案、D2 本机视频登记（前端规则 + 既有服务端登记 API）、
 * D3 设备级导览状态、D4 导览控制器 / campaign / 交互锁与宿主约束、D6/WP3 成片状态、
 * WP1 首次进入、WP4 恢复与中断 UX，以及新增文案的 i18n 覆盖。
 * 收尾（D3 异常中断恢复、D2 同名文件冲突策略）的定向验证同样在本文件末尾。
 * 只读源码 + 隔离临时目录 + 合成文件；不启动桌面、不联网、不调用真实模型、不改动既有工程数据。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-m5-product-maturity-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const repo = resolve(import.meta.dir, "..");
const read = (path: string) => readFile(resolve(repo, path), "utf8");

const tourState = await import("../toonflow/apps/web/src/lib/tour/state.ts");
const tourCampaigns = await import("../toonflow/apps/web/src/lib/tour/campaigns.ts");
const tourResume = await import("../toonflow/apps/web/src/lib/tour/resume.ts");
const { TourController } = await import("../toonflow/apps/web/src/lib/tour/controller.ts");
const videoReg = await import("../toonflow/apps/web/src/lib/localVideoRegistration.ts");
const editOutputs = await import("../toonflow/apps/web/src/lib/projectEditOutputs.ts");
const homePref = await import("../toonflow/apps/web/src/lib/homeDirectoryPreference.ts");
const i18n = await import("../toonflow/packages/i18n/src/index.ts");
const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const workspaceFiles = await import("../toonflow/apps/server/src/utils/workspace/files.ts");

type Stored = Map<string, string>;
function memoryStorage(): Stored & { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void } {
  const data: Stored = new Map();
  return Object.assign(data, {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  });
}

function failureOf(action: Promise<unknown>) {
  return action.then(() => null, (cause: unknown) => cause as { code?: string; status?: number; message?: string });
}

test("D3 导览状态按 campaign 独立记录：手动重播不重置自动播放，跳过不影响未来 campaign，版本升级不触发", () => {
  const campaigns = tourCampaigns.tourCampaigns;
  assert.deepEqual(campaigns.map(item => item.id), ["home", "workspace", "plan", "edit"]);
  for (const campaign of campaigns) {
    assert.ok(campaign.revision >= 1);
    assert.ok(campaign.steps.length >= 4);
    assert.equal(campaign.autoStart, true);
  }

  const storage = memoryStorage();
  let state = tourState.loadTourState(storage);
  for (const campaign of campaigns) assert.equal(tourState.shouldAutoStart(state, campaign), true, `${campaign.id} 首次应自动播放`);

  // 自动弹出只记录“已弹过”，不改写完成/跳过状态；同一个 revision 不会重复自动弹出。
  state = tourState.recordAutoShown(state, campaigns[0]!);
  assert.equal(tourState.shouldAutoStart(state, campaigns[0]!), false);
  assert.equal(tourState.shouldAutoStart(state, campaigns[1]!), true, "其他 campaign 不受影响");
  assert.equal(tourState.campaignState(state, "home").completedRevision, 0);

  state = tourState.recordCompleted(state, campaigns[0]!);
  state = tourState.recordSkipped(state, campaigns[1]!);
  assert.equal(tourState.campaignState(state, "home").completedRevision, 1);
  assert.equal(tourState.campaignState(state, "workspace").completedRevision, 0);
  assert.equal(tourState.campaignState(state, "workspace").skippedRevision, 1);
  assert.equal(tourState.shouldAutoStart(state, campaigns[2]!), true, "跳过当前 campaign 不影响未来 campaign");

  // 手动重播不重置自动播放记录与完成记录。
  const before = tourState.campaignState(state, "home");
  state = tourState.recordManualReplay(state, campaigns[0]!);
  const after = tourState.campaignState(state, "home");
  assert.equal(after.autoShownRevision, before.autoShownRevision);
  assert.equal(after.completedRevision, before.completedRevision);
  assert.equal(after.completedAt, before.completedAt);
  assert.equal(after.manualReplays, 1);

  tourState.saveTourState(state, storage);
  const reread = tourState.loadTourState(storage);
  assert.deepEqual(reread, state);

  // 普通 bugfix / 普通版本升级：campaign revision 不变 → 已完成或已跳过的不会再次自动播放。
  assert.equal(tourState.shouldAutoStart(reread, campaigns[0]!), false);
  assert.equal(tourState.shouldAutoStart(reread, campaigns[1]!), false);
  // 只有显式递增 revision 的重大功能更新才重新触发。
  assert.equal(tourState.shouldAutoStart(reread, { ...campaigns[0]!, revision: 2 }), true);
  assert.equal(tourState.shouldAutoStart(reread, { ...campaigns[0]!, revision: 2, autoStart: false }), false);

  // 坏数据或未知版本退回空状态，不阻断启动。
  assert.deepEqual(tourState.parseTourState({ version: 99, campaigns: { home: { completedRevision: 1 } } }), tourState.emptyTourState());
  assert.deepEqual(tourState.parseTourState(null), tourState.emptyTourState());
  const broken = { getItem: () => "{not json", setItem() {}, removeItem() {} };
  assert.deepEqual(tourState.loadTourState(broken), tourState.emptyTourState());
  assert.equal(tourState.tourStateStorageKey, "evideo.tour.state.v1");
});

test("D4 导览控制器：上一步/下一步/跳过/完成，目标缺失或消失时安全恢复", async () => {
  const campaign = tourCampaigns.tourCampaigns[0]!;
  const log: string[] = [];
  const availability = new Map<string, "ready" | "missing" | "hidden">();
  const controller = new TourController({
    environment: {
      prepare: step => { log.push(`prepare:${step.id}`); },
      locate: step => availability.get(step.id) ?? "ready",
      changed: () => undefined,
    },
    onEnd: (ended, reason) => { log.push(`end:${ended.id}:${reason}`); },
  });

  assert.equal(await controller.start(campaign, { manual: false }), true);
  assert.equal(controller.currentStep?.id, "welcome");
  assert.equal(controller.isFirst, true);
  await controller.next();
  assert.equal(controller.currentStep?.id, "project");
  await controller.previous();
  assert.equal(controller.currentStep?.id, "welcome");
  await controller.previous();
  assert.equal(controller.currentStep?.id, "welcome", "第一步不能再后退");

  // 目标不可见：跳过这一步，不把遮罩留在空目标上。
  availability.set("model", "hidden");
  await controller.next();
  assert.equal(controller.currentStep?.id, "project");
  await controller.next();
  assert.equal(controller.currentStep?.id, "canvas", "不可见的步骤被安全跳过");
  availability.delete("model");

  // 展示期间目标消失：前进到下一个可用步骤；没有可用步骤就结束且不记录完成。
  availability.set("canvas", "missing");
  await controller.targetLost();
  assert.equal(controller.isActive, false);
  assert.equal(log.at(-1), "end:home:unavailable");

  // 跳过当前 campaign。
  assert.equal(await controller.start(campaign, { manual: true }), true);
  assert.equal(controller.isManual, true);
  controller.skip();
  assert.equal(log.at(-1), "end:home:skipped");

  // 最后一步点下一步 = 完成。
  availability.clear();
  assert.equal(await controller.start(campaign, { manual: false }), true);
  for (let index = 0; index < campaign.steps.length - 1; index += 1) await controller.next();
  assert.equal(controller.isLast, true);
  await controller.next();
  assert.equal(controller.isActive, false);
  assert.equal(log.at(-1), "end:home:completed");

  // 全部步骤都不可用时不进入导览，也不产生结束记录。
  for (const step of campaign.steps) availability.set(step.id, "missing");
  const count = log.filter(entry => entry.startsWith("end:")).length;
  assert.equal(await controller.start(campaign, { manual: false }), false);
  assert.equal(controller.isActive, false);
  assert.equal(log.filter(entry => entry.startsWith("end:")).length, count, "没有进入导览就不记录完成或跳过");
  controller.dispose();
});

test("D4 功能更新导览有独立登记机制，本轮不自动发布任何功能更新 campaign", () => {
  assert.equal(tourCampaigns.allTourCampaigns().length, 4);
  assert.throws(() => tourCampaigns.registerFeatureCampaign({ ...tourCampaigns.tourCampaigns[0]!, id: "update-x" }), /featureUpdate/);
  assert.throws(() => tourCampaigns.registerFeatureCampaign({ ...tourCampaigns.tourCampaigns[0]!, id: "home", kind: "featureUpdate", revision: 1 }), /重复/);
  const update = {
    id: "feature-2027-01", revision: 1, kind: "featureUpdate" as const,
    title: "功能更新导览 · 新功能", description: "介绍新功能。", autoStart: true, requiresProject: false,
    steps: [{ id: "only", title: "新功能", body: "这是新功能。", anchors: ['[data-tour="home-composer"]'], placement: "top" as const }],
  };
  tourCampaigns.registerFeatureCampaign(update);
  try {
    assert.equal(tourCampaigns.allTourCampaigns().length, 5);
    assert.equal(tourCampaigns.findTourCampaign("feature-2027-01")?.revision, 1);
    // 新登记的功能更新导览是独立 campaign：未处理过才会自动播放。
    const state = tourState.emptyTourState();
    assert.equal(tourState.shouldAutoStart(state, update), true);
    const handled = tourState.recordSkipped(state, update);
    assert.equal(tourState.shouldAutoStart(handled, update), false);
    assert.equal(tourState.shouldAutoStart(handled, tourCampaigns.tourCampaigns[0]!), true);
  } finally {
    tourCampaigns.resetFeatureCampaigns();
  }
  assert.equal(tourCampaigns.allTourCampaigns().length, 4);
});

test("D4 交互锁：遮罩与高亮层不透传点击，inert + focus trap + capture guard 组合，结束时全部清除", async () => {
  const host = await read("toonflow/apps/web/src/components/tour/TourHost.vue");
  const lock = await read("toonflow/apps/web/src/lib/tour/lock.ts");
  const app = await read("toonflow/apps/web/src/App.vue");
  const quit = await read("toonflow/apps/web/src/components/desktopQuit.vue");
  const pkg = JSON.parse(await read("toonflow/apps/web/package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };

  // 宿主挂在 App 根级，跨路由存活；只有活动时才渲染遮罩与气泡。
  assert.match(app, /<tourHost v-if="windowsInternalAlpha" \/>/);
  assert.match(app, /import tourHost from "@\/components\/tour\/TourHost\.vue"/);
  assert.match(host, /<div v-if="active" ref="host" class="tourHost"/);

  // 遮罩与高亮层都必须接收指针事件：高亮区域只展示，不透传业务点击。
  assert.match(host, /class="tourMask"/);
  assert.match(host, /class="tourSpotlight"/);
  const maskRule = /\.tourMask \{[\s\S]*?pointer-events: auto;/.test(host);
  const spotlightRule = /\.tourSpotlight \{[\s\S]*?pointer-events: auto;/.test(host);
  assert.equal(maskRule, true, "遮罩必须捕获指针事件");
  assert.equal(spotlightRule, true, "高亮层必须捕获指针事件，不能透传点击");
  assert.equal(/\.tourSpotlight \{[\s\S]*?pointer-events: none/.test(host), false);

  // 交互锁四层机制，不只依赖 inert。
  assert.match(host, /createTourLock\(host\.value/);
  assert.match(host, /trapTabInside\(host\.value/);
  assert.match(host, /role="dialog"[\s\S]*?aria-modal="true"/);
  assert.match(lock, /sibling\.setAttribute\("inert", ""\)/);
  assert.match(lock, /if \(!record\.hadInert\) record\.element\.removeAttribute\("inert"\)/);
  assert.match(lock, /window\.addEventListener\(type, guard, \{ capture: true, passive: false \}\)/);
  assert.match(lock, /window\.removeEventListener\(type, guard, \{ capture: true \}\)/);
  assert.match(lock, /function cycleFocus/);
  assert.match(lock, /data-tour-keep/);
  assert.match(lock, /key === "Escape"/);
  assert.match(host, /onEscape: \(\) => skip\(\)/);
  assert.match(lock, /const previousFocus = document\.activeElement/);
  assert.match(lock, /target\.focus\(\{ preventScroll: true \}\)/);

  // 结束/跳过/异常退出都会释放锁并清除遮罩。
  assert.match(host, /lock\?\.release\(\);\s*\n\s*lock = null;/);
  assert.match(host, /controller\.dispose\(\)/);
  assert.match(host, /spotlight\.value = null;/);

  // 目标定位、滚动与缩放恢复。
  assert.match(host, /scrollIntoView\(\{ block: "center", inline: "nearest" \}\)/);
  assert.match(host, /new ResizeObserver/);
  assert.match(host, /window\.addEventListener\("resize", onResize\)/);
  assert.match(host, /controller\.targetLost\(\)/);

  // 正常关闭窗口沿用既有退出确认；退出确认弹窗在导览期间保持可操作。
  assert.match(quit, /data-tour-keep/);
  assert.match(quit, /confirmQuit/);

  // 不引入新的第三方 Tour 框架。
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const name of Object.keys(allDeps)) {
    assert.equal(/driver\.js|intro\.js|shepherd|vue-tour|tourjs|@sjmr|element-plus-tour/i.test(name), false, `不应引入第三方导览框架：${name}`);
  }
  assert.match(host, /import \{ TourController \} from "@\/lib\/tour\/controller"/);
});

test("D1 计划卡明确区分“修改计划说明”与“修改项目内容”", async () => {
  const card = await read("toonflow/apps/web/src/components/agent/creativePlanCard.vue");
  assert.match(card, /这里只调整计划的标题、目标和步骤说明/);
  assert.match(card, /不会修改故事正文、角色设定、场景或镜头内容/);
  assert.match(card, /请在对话里重新提交一份新计划/);
  assert.match(card, /「修改计划」只调整计划本身的标题、目标和步骤说明/);
  assert.match(card, />保存计划说明</);
  assert.match(card, /计划说明已更新，需要重新确认后才会执行；项目里的故事、角色、场景和镜头内容没有被修改。/);
  assert.doesNotMatch(card, />保存修改</);
  // M2 的确认/拒绝/替代与执行链路未被改动。
  assert.match(card, /确认并执行/);
  assert.match(card, /此计划已被后来提交的新计划替代并取消/);
});

test("D2 本机视频登记：前端规则复用既有安全接口，覆盖取消、无效、重复与失败", async () => {
  assert.equal(videoReg.checkLocalVideoFile({ name: "旅行.mp4", type: "video/mp4", size: 1024 }).ok, true);
  assert.equal(videoReg.checkLocalVideoFile({ name: "clip.MOV", type: "", size: 1024 }).ok, true);
  assert.equal(videoReg.checkLocalVideoFile({ name: "笔记.txt", type: "text/plain", size: 10 }).ok, false);
  assert.equal(videoReg.checkLocalVideoFile({ name: "空的.mp4", type: "video/mp4", size: 0 }).ok, false);
  assert.equal(videoReg.checkLocalVideoFile({ name: "巨大.mp4", type: "video/mp4", size: videoReg.localVideoMaxBytes + 1 }).ok, false);
  assert.equal(videoReg.checkLocalVideoFile({ name: "bad|name.mp4", type: "video/mp4", size: 10 }).ok, false);

  assert.equal(videoReg.videoAssetTargetPath("旅行.mp4", []), "assets/videos/旅行.mp4");
  assert.equal(videoReg.videoAssetTargetPath("旅行.mp4", ["assets/videos/旅行.mp4"]), "assets/videos/旅行-2.mp4");
  assert.equal(videoReg.videoAssetTargetPath("..\\..\\evil.mp4", []), "assets/videos/evil.mp4");
  assert.equal(videoReg.videoAssetTargetPath("con.mp4", []), "");
  assert.equal(videoReg.videoAssetTargetPath("", []), "");

  const entries = [
    { name: "a.mp4", path: "assets/videos/a.mp4", type: "file" as const },
    { name: "b.mov", path: "assets/videos/b.mov", type: "file" as const },
    { name: "c.txt", path: "assets/videos/c.txt", type: "file" as const },
    { name: "d.mp4", path: ".agent/d.mp4", type: "file" as const },
    { name: "videos", path: "assets/videos", type: "directory" as const },
  ];
  assert.deepEqual(videoReg.unregisteredProjectVideos(entries, ["assets/videos/a.mp4"]), ["assets/videos/b.mov"]);
  assert.equal(videoReg.registrationFailureMessage({ response: { status: 409, data: { message: "该文件已登记为项目素材" } } }, "x"), "这个视频已经登记为项目素材了，无需重复登记。");
  assert.match(videoReg.registrationFailureMessage({ response: { status: 409, data: { message: "工程已更新（当前 revision 3），请重新读取后再保存" } } }, "x"), /请重新读取后再登记/);
  assert.match(videoReg.registrationFailureMessage({ response: { status: 404, data: { message: "素材文件不存在" } } }, "x"), /素材文件不存在/);
  assert.equal(videoReg.registrationFailureMessage(new Error("boom"), "登记视频失败，请重试。"), "boom");
  assert.equal(videoReg.registrationFailureMessage(undefined, "登记视频失败，请重试。"), "登记视频失败，请重试。");

  // Web 侧只调用既有接口：独占写入项目内路径 + POST /api/project/registerAsset。
  const dialog = await read("toonflow/apps/web/src/pages/workspace/panels/content/localVideoRegisterDialog.vue");
  assert.match(dialog, /useWorkspaceFiles\(props\.directory\)\.write\(target, file, true\)/);
  assert.match(dialog, /registerProjectAsset\(props\.directory, props\.revision, path\)/);
  assert.match(dialog, /登记会把项目里的一个视频文件记录为「项目素材」/);
  assert.match(dialog, /emit\("update:modelValue", false\)/);
  const projectModel = await read("toonflow/apps/web/src/lib/projectModel.ts");
  assert.match(projectModel, /client\.post<\{ data: ProjectState \}>\("\/registerAsset", \{ directory, baseRevision, path \}/);
  const workspace = await read("toonflow/apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue");
  assert.match(workspace, /登记本机视频/);
  assert.match(workspace, /<localVideoRegisterDialog/);
});

test("D2 既有服务端登记 API 端到端：视频登记、重复、过期 revision、缺失与禁止路径", async () => {
  const directory = join(root, "video-project");
  await mkdir(join(directory, "assets", "videos"), { recursive: true });
  const created = await project.initializeProject(directory);
  assert.equal(created.revision, 1);

  const videoPath = "assets/videos/旅行.mp4";
  const bytes = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  await writeFile(join(directory, videoPath), bytes);

  const registered = await project.registerAsset(directory, { baseRevision: 1, path: videoPath });
  assert.equal(registered.revision, 2);
  assert.equal(registered.assets.length, 1);
  const asset = registered.assets[0]!;
  assert.equal(asset.kind, "video");
  assert.equal(asset.mimeType, "video/mp4");
  assert.equal(asset.origin, "original");
  assert.equal(asset.path, videoPath);
  assert.match(asset.sha256 ?? "", /^[a-f0-9]{64}$/);

  // 重复登记
  const duplicate = await failureOf(project.registerAsset(directory, { baseRevision: 2, path: videoPath }));
  assert.equal(duplicate?.code, "PROJECT_ASSET_PATH_EXISTS");
  assert.equal(duplicate?.status, 409);
  // 过期 revision
  const stale = await failureOf(project.registerAsset(directory, { baseRevision: 1, path: "assets/videos/other.mp4" }));
  assert.equal(stale?.code, "PROJECT_REVISION_CONFLICT");
  // 文件不存在
  const missing = await failureOf(project.registerAsset(directory, { baseRevision: 2, path: "assets/videos/other.mp4" }));
  assert.equal(missing?.code, "PROJECT_ASSET_NOT_FOUND");
  // 内部渲染暂存目录与工程文件不能登记为素材
  await mkdir(join(directory, ".evideo-render"), { recursive: true });
  await writeFile(join(directory, ".evideo-render", "tmp.mp4"), bytes);
  const staging = await failureOf(project.registerAsset(directory, { baseRevision: 2, path: ".evideo-render/tmp.mp4" }));
  assert.equal(staging?.code, "PROJECT_ASSET_INVALID");
  const projectFile = await failureOf(project.registerAsset(directory, { baseRevision: 2, path: "project.json" }));
  assert.equal(projectFile?.code, "PROJECT_ASSET_INVALID");

  // 登记的素材写入真实工程文件，重新读取仍然存在。
  const onDisk = JSON.parse(await readFile(join(directory, "project.json"), "utf8")) as { assets: { id: string; kind: string }[] };
  assert.equal(onDisk.assets.length, 1);
  assert.equal(onDisk.assets[0]!.kind, "video");
  const reread = await project.getProjectState(directory);
  assert.equal(reread.initialized, true);
  assert.equal(reread.initialized && reread.project.assets[0]!.id, asset.id);

  // 路由仍使用既有的严格入参与服务端校验（不新增字段、不放开来源）。
  const route = await read("toonflow/apps/server/src/routes/project/registerAsset.ts");
  assert.match(route, /z\.strictObject\(\{/);
  assert.match(route, /u\.workspace\.resolveWorkspace\(req, input\.directory\)/);
  assert.match(route, /u\.project\.registerAsset\(directory, \{/);
});

test("D6/WP3 成片与作品状态：阶段映射、渲染中轮询、结束后自动刷新项目内容", async () => {
  const base = {
    version: 1 as const, id: "11111111-1111-4111-8111-111111111111", revision: 1, title: "成片", status: "draft" as const,
    output: { width: 1920, height: 1080, fps: 30, format: "mp4" as const, videoCodec: "libx264" as const, audioCodec: "aac" as const, fit: "contain" as const },
    clips: [], totalDurationMs: 0, createdAt: 1, updatedAt: 1,
  };
  const withJob = (status: string, extra: Record<string, unknown> = {}) => ({
    ...base,
    status: "rendering" as const,
    renderJob: { renderJobId: "22222222-2222-4222-8222-222222222222", editPlanId: base.id, status, progress: { percent: 42, updatedAt: 1 }, output: { path: "assets/editing/out.mp4", outputAssetId: "asset" }, ...extra },
  }) as never;

  assert.equal(editOutputs.editOutputStage(base as never), "draft");
  assert.equal(editOutputs.editOutputStage({ ...base, status: "pendingApproval" } as never), "pendingApproval");
  assert.equal(editOutputs.editOutputStage({ ...base, status: "approved" } as never), "approved");
  assert.equal(editOutputs.editOutputStage(withJob("running")), "rendering");
  assert.equal(editOutputs.editOutputStage(withJob("queued")), "rendering");
  assert.equal(editOutputs.editOutputStage(withJob("interrupted")), "interrupted");
  assert.equal(editOutputs.editOutputStage({ ...base, status: "succeeded", outputAssetId: "asset" } as never), "succeeded");
  assert.equal(editOutputs.editOutputStage({ ...base, status: "failed" } as never), "failed");
  assert.equal(editOutputs.editOutputStage({ ...base, status: "cancelled" } as never), "cancelled");

  const rendering = editOutputs.summarizeEditOutput(withJob("running"));
  assert.equal(rendering.stage, "rendering");
  assert.match(rendering.detail, /42%/);
  assert.equal(rendering.hasOutput, false);
  const succeeded = editOutputs.summarizeEditOutput({ ...base, status: "succeeded", outputAssetId: "asset" } as never);
  assert.equal(succeeded.hasOutput, true);
  assert.equal(succeeded.outputAssetId, "asset");
  const interrupted = editOutputs.summarizeEditOutput(withJob("interrupted", { error: { code: "EDIT_RENDER_INTERRUPTED", message: "x", at: 1 } }));
  assert.equal(interrupted.stage, "interrupted");
  assert.match(interrupted.detail, /中断/);

  assert.equal(editOutputs.needsRenderWatch([withJob("running")]), true);
  assert.equal(editOutputs.needsRenderWatch([{ ...base, status: "succeeded", outputAssetId: "asset" } as never]), false);
  const summary = editOutputs.currentOutputSummary([
    { ...base, id: "a", status: "cancelled", updatedAt: 5 } as never,
    { ...base, id: "b", status: "succeeded", outputAssetId: "asset", updatedAt: 2 } as never,
  ]);
  assert.equal(summary.latest?.planId, "a");
  assert.equal(summary.output?.planId, "b");

  // 自动刷新：渲染结束后派发工程更新事件；轮询只在渲染中继续。
  const composable = await read("toonflow/apps/web/src/lib/useProjectEditOutputs.ts");
  assert.match(composable, /const pollInterval = 2000;/);
  assert.match(composable, /if \(wasRendering && !needsRenderWatch\(detailed\)\) \{/);
  assert.match(composable, /window\.dispatchEvent\(new CustomEvent\(projectContentUpdatedEvent, \{ detail: \{ directory: target \} \}\)\)/);
  assert.match(composable, /listEditPlans\(target\)/);
  assert.doesNotMatch(composable, /retryEditRender|startEditRender|approveEditPlan|updateEditPlan/, "项目内容视图不得自动批准、重试或改动剪辑计划");

  const workspace = await read("toonflow/apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue");
  assert.match(workspace, /<projectOutputPanel :directory="directory" :assets="project\.assets" \/>/);
  const panel = await read("toonflow/apps/web/src/pages/workspace/panels/content/projectOutputPanel.vue");
  assert.match(panel, /另存成片…/);
  assert.match(panel, /在文件夹中定位/);
  assert.match(panel, /导出项目 ZIP/);
  assert.match(panel, /<projectAssetPreview/);
  assert.match(panel, /不会自动重新生成/);
});

test("WP4 恢复与中断：刷新/重启后的明确提示、离开工作区前的确认，不重做服务端恢复", async () => {
  const conversation = await read("toonflow/apps/web/src/components/agent/conversation.vue");
  assert.match(conversation, /if \(session\.running\) return "running";/);
  assert.match(conversation, /if \(tail\?\.role === "assistant" && tail\.streaming\) return "interrupted";/);
  assert.match(conversation, /上一次回复仍在进行中，界面刷新后无法显示实时进度/);
  assert.match(conversation, /上一次回复没有正常结束（应用刷新或重启导致中断）/);
  assert.match(conversation, /重新读取对话/);
  assert.match(conversation, /"\/api\/agent\/get"/);
  assert.match(conversation, /isRunning: \(\) => busy\.value \|\| submitting\.value \|\| remoteRunning\.value/);
  assert.match(conversation, /class="resumeNotice"/);

  const agent = await read("toonflow/apps/web/src/components/agent/index.vue");
  assert.match(agent, /function isGenerating\(\)/);
  assert.match(agent, /defineExpose\(\{ fillPrompt, isGenerating \}\)/);
  const chat = await read("toonflow/apps/web/src/components/studio/projectChat.vue");
  assert.match(chat, /isGenerating: \(\) => agentView\.value\?\.isGenerating\?\.\(\) \?\? false/);

  const workspace = await read("toonflow/apps/web/src/pages/workspace/index.vue");
  assert.match(workspace, /async function confirmStopGenerating\(toReview: boolean\)/);
  assert.match(workspace, /if \(!await confirmStopGenerating\(toReview\)\) return false;/);
  assert.match(workspace, /AI 正在生成内容。离开工作区会停止本次生成，已经写入项目的内容不会丢失。/);
  assert.match(workspace, /停止生成并离开/);
  assert.match(workspace, /留在工作区/);
  // 既有停止语义不变：仍然由 stopProject / stopAgent 负责。
  assert.match(agent, /function stopProject\(directory = projectDirectory\)/);
  assert.match(agent, /void stopAgent\(directory/);
  // Web 侧不重复实现 renderJob / Creative Plan 对账。
  for (const file of [
    "toonflow/apps/web/src/lib/useProjectEditOutputs.ts",
    "toonflow/apps/web/src/lib/projectEditOutputs.ts",
    "toonflow/apps/web/src/components/agent/conversation.vue",
  ]) {
    const source = await read(file);
    assert.doesNotMatch(source, /reconcileRenderJobs\(|reconcileCreativePlans\(|interruptedByRestart/);
  }
});

test("WP1 首次进入：homeDirectory 本机记忆、模型预检、非空目录与新建项目反馈", async () => {
  const storage = memoryStorage();
  assert.equal(homePref.loadHomeDirectory(storage), "");
  homePref.saveHomeDirectory("  E:\\Projects\\纸船  ", storage);
  assert.equal(homePref.loadHomeDirectory(storage), "E:\\Projects\\纸船");
  homePref.clearHomeDirectory(storage);
  assert.equal(homePref.loadHomeDirectory(storage), "");
  assert.equal(homePref.normalizeHomeDirectory("bad\u0000path"), "");
  assert.equal(homePref.normalizeHomeDirectory("x".repeat(4097)), "");
  assert.equal(homePref.normalizeHomeDirectory(123), "");
  assert.equal(homePref.saveHomeDirectory("E:\\a", null), "E:\\a");
  assert.equal(homePref.loadHomeDirectory(null), "");

  const composer = await read("toonflow/apps/web/src/components/studio/homeComposer.vue");
  assert.match(composer, /data-tour="home-composer"/);
  assert.match(composer, /data-tour="home-project-picker"/);
  assert.match(composer, /data-tour="home-open-canvas"/);
  assert.match(composer, /还没有选择项目文件夹。AI 创作的内容会保存到你选择的项目文件夹里/);
  assert.match(composer, /还没有可用的对话模型。AI 创作需要先在「设置 → 模型」里配置一个对话模型连接。/);
  assert.match(composer, /chatCatalog\.value\?\.state === "empty"/);
  assert.match(composer, /loadHomeDirectory\(\)/);
  assert.match(composer, /saveHomeDirectory\(value\)/);
  assert.match(composer, /clearHomeDirectory\(\)/);
  assert.match(composer, /pickerButton\.value\?\.focus\(\)/);
  const draft = await read("toonflow/apps/web/src/components/studio/draftComposer.vue");
  assert.match(draft, /:data-tour="directory \? undefined : 'home-model'"/);

  const home = await read("toonflow/apps/web/src/pages/home/index.vue");
  assert.match(home, /新建项目需要空文件夹。要直接打开这个文件夹里的现有项目吗？/);
  assert.match(home, /已创建新项目：/);
  assert.match(home, /confirmButtonText: "打开这个文件夹"/);
});

test("i18n：M5 新增的导览与界面文案有完整英文，其他语言回退英文，简体中文保持原文", async () => {
  const en = JSON.parse(await read("toonflow/packages/i18n/src/locales/en.json")) as Record<string, string>;
  const sources = JSON.parse(await read("toonflow/packages/i18n/src/messageSources.json")) as Record<string, string[]>;
  const targets = [
    "lib/tour/campaigns.ts", "components/tour/TourHost.vue", "lib/localVideoRegistration.ts",
    "lib/projectEditOutputs.ts", "lib/useProjectEditOutputs.ts", "lib/homeDirectoryPreference.ts",
    "panels/content/projectOutputPanel.vue", "panels/content/localVideoRegisterDialog.vue",
    "panels/content/projectContentWorkspace.vue", "components/studio/homeComposer.vue",
    "components/studio/guideBook.vue", "components/agent/creativePlanCard.vue",
    "components/agent/conversation.vue", "components/agent/editPlanCard.vue",
    "pages/home/index.vue", "pages/workspace/index.vue",
  ];
  const missing = Object.entries(sources)
    .filter(([key, files]) => targets.some(target => files.some(file => file.includes(target))) && !(key in en))
    .map(([key]) => key);
  assert.deepEqual(missing, [], `M5 新增界面仍有英文缺译：${missing.slice(0, 8).join("、")}`);

  const campaigns = tourCampaigns.tourCampaigns;
  for (const campaign of campaigns) {
    for (const text of [campaign.title, campaign.description, ...campaign.steps.flatMap(step => [step.title, step.body])]) {
      const id = typeof text === "string" ? text : text.id;
      assert.ok(en[id], `导览文案缺少英文：${id}`);
      assert.notEqual(en[id], id);
    }
  }

  i18n.setLocale("en");
  assert.equal(i18n.translate(campaigns[0]!.steps[0]!.title), "Start creating here");
  assert.equal(i18n.translate("跳过本次导览"), "Skip this tour");
  assert.equal(i18n.translate("正在生成成片（{0}%）", [42]), "Rendering the final video (42%)");
  i18n.setLocale("ja");
  assert.equal(i18n.translate("跳过本次导览"), "Skip this tour", "其他语言缺译时回退英文");
  i18n.setLocale("zh-CN");
  assert.equal(i18n.translate(campaigns[0]!.steps[0]!.title), "从这里开始创作");
  assert.equal(i18n.translate("正在生成成片（{0}%）", [42]), "正在生成成片（42%）");
});

test("D3 收尾：未开始 / 进行中异常中断 / 已完成 / 已跳过 / 手动重播的自动播放语义", () => {
  const campaigns = tourCampaigns.tourCampaigns;
  const home = campaigns[0]!;
  const workspaceCampaign = campaigns[1]!;
  const context = (patch: Partial<Parameters<typeof tourResume.decideAutoStart>[2]> = {}) => ({
    routePath: "/home", projectOpen: false, visible: () => true, primaryVisible: () => true, ...patch,
  });

  // 未开始：在首次进入的合适时机自动启动。
  let state = tourState.emptyTourState();
  assert.equal(tourState.shouldAutoStart(state, home), true);
  assert.deepEqual(tourResume.decideAutoStart(state, home, context()), { action: "start", resume: null, reason: "first-run" });
  // 路由尚未准备完成（还在别的页面）：暂缓，不导航也不弹窗。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ routePath: "/workspace" })), { action: "defer", reason: "not-ready" });
  // 起始步骤的主锚点还没渲染出来：暂缓。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ primaryVisible: () => false })), { action: "defer", reason: "not-ready" });
  // 需要项目的 campaign 在没有打开项目时暂缓。
  assert.equal(tourResume.decideAutoStart(state, workspaceCampaign, context({ routePath: "/workspace" })).action, "defer");
  assert.equal(tourResume.decideAutoStart(state, workspaceCampaign, context({ routePath: "/workspace", projectOpen: true })).action, "start");

  // 进行中但异常中断：只留下进度，不是完成也不是跳过。
  state = tourState.recordAutoShown(state, home);
  state = tourState.recordProgress(state, home, { stepId: "project", stepIndex: 1 }, 1000);
  const inProgress = tourState.campaignState(state, "home");
  assert.equal(inProgress.completedRevision, 0);
  assert.equal(inProgress.skippedRevision, 0);
  assert.deepEqual(inProgress.progress, { revision: 1, stepId: "project", stepIndex: 1, updatedAt: 1000 });
  assert.equal(tourState.pendingProgress(state, home)?.stepId, "project");
  assert.equal(tourState.shouldAutoStart(state, home), true, "异常中断后要在下次合适时机恢复");

  // 恢复：回到上次未完成的步骤。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context()), { action: "start", resume: { stepId: "project", stepIndex: 1 }, reason: "resume" });
  // 恢复时路由尚未准备完成：暂缓，等下一次合适时机。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ routePath: "/workspace" })), { action: "defer", reason: "not-ready" });
  // 恢复时目标组件不存在：原步骤无法恢复 → 起始步骤此刻可用，安全回退到起始步骤。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ visible: step => step.id !== "project" })),
    { action: "start", resume: null, reason: "fallback" });
  // 原步骤不可用且起始步骤也不可用：暂缓，绝不带着失效目标启动。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ visible: () => false, primaryVisible: () => false })),
    { action: "defer", reason: "not-ready" });
  // 本会话已异常结束过：不再自动恢复（仍可手动重播）。
  assert.deepEqual(tourResume.decideAutoStart(state, home, context({ blocked: true })), { action: "defer", reason: "blocked" });

  // 进度定位：优先按步骤 id；id 在新版 campaign 里找不到时退回记录的下标；都不行返回 null。
  assert.equal(tourResume.resumeStepIndex(home, { revision: 1, stepId: "model", stepIndex: 0, updatedAt: 1 }), 2);
  assert.equal(tourResume.resumeStepIndex(home, { revision: 1, stepId: "已删除的步骤", stepIndex: 3, updatedAt: 1 }), 3);
  assert.equal(tourResume.resumeStepIndex(home, { revision: 1, stepId: "已删除的步骤", stepIndex: 99, updatedAt: 1 }), null);

  // 设备级持久化往返：进度随状态一起保存，重新读取后仍可恢复。
  const storage = memoryStorage();
  tourState.saveTourState(state, storage);
  const reread = tourState.loadTourState(storage);
  assert.deepEqual(reread, state);
  assert.equal(tourState.pendingProgress(reread, home)?.stepId, "project");

  // 恢复后正常完成：清掉进度、记为已完成，不再自动播放。
  const done = tourState.recordCompleted(reread, home, 2000);
  assert.equal(tourState.campaignState(done, "home").progress, undefined);
  assert.equal(tourState.pendingProgress(done, home), null);
  assert.equal(tourState.shouldAutoStart(done, home), false);
  assert.deepEqual(tourResume.decideAutoStart(done, home, context()), { action: "defer", reason: "handled" });

  // 主动跳过：同样清掉进度、不再自动播放。
  const skipped = tourState.recordSkipped(reread, home, 3000);
  assert.equal(tourState.campaignState(skipped, "home").progress, undefined);
  assert.equal(tourState.campaignState(skipped, "home").skippedRevision, 1);
  assert.equal(tourState.shouldAutoStart(skipped, home), false);

  // 手动重播：不写进度，不改自动播放 / 完成 / 跳过记录。
  let manualState = tourState.recordManualReplay(tourState.emptyTourState(), home);
  const manual = tourState.campaignState(manualState, "home");
  assert.equal(manual.manualReplays, 1);
  assert.equal(manual.progress, undefined);
  assert.equal(manual.autoShownRevision, 0);
  assert.equal(manual.completedRevision, 0);
  assert.equal(manual.skippedRevision, 0);
  assert.equal(tourState.shouldAutoStart(manualState, home), true, "手动重播不改变“未开始”的自动播放状态");
  manualState = tourState.recordManualReplay(manualState, home);
  assert.equal(tourState.pendingProgress(manualState, home), null);
  assert.equal(tourState.shouldAutoStart(manualState, home), true);
  // 已跳过的 campaign 手动重播后仍然不自动播放。
  const replayed = tourState.recordManualReplay(skipped, home);
  assert.equal(tourState.shouldAutoStart(replayed, home), false);
  assert.equal(tourState.campaignState(replayed, "home").skippedRevision, 1);

  // 旧版本留下的状态（只有 autoShownRevision、没有进度）：升级后不会重复弹出。
  const legacy = tourState.parseTourState({
    version: 1,
    campaigns: { home: { id: "home", revision: 1, completedRevision: 0, skippedRevision: 0, autoShownRevision: 1, manualReplays: 0 } },
  });
  assert.equal(tourState.campaignState(legacy, "home").progress, undefined);
  assert.equal(tourState.shouldAutoStart(legacy, home), false);
  // 坏进度数据被忽略，不阻断启动。
  const broken = tourState.parseTourState({ version: 1, campaigns: { home: { revision: 1, progress: { revision: 1, stepId: "", stepIndex: -1 } } } });
  assert.equal(tourState.campaignState(broken, "home").progress, undefined);

  // revision 升级：旧进度不再用于恢复，按“未开始”重新自动播放。
  const upgraded = { ...home, revision: 2 };
  assert.equal(tourState.pendingProgress(state, upgraded), null);
  assert.equal(tourState.shouldAutoStart(state, upgraded), true);
  assert.deepEqual(tourResume.decideAutoStart(state, upgraded, context()), { action: "start", resume: null, reason: "first-run" });
});

test("D3 收尾：控制器从上次中断的步骤恢复，原步骤不可用时回退到起始步骤，恢复后能正常结束", async () => {
  const campaign = tourCampaigns.tourCampaigns[0]!;
  const log: string[] = [];
  const availability = new Map<string, "ready" | "missing" | "hidden">();
  const controller = new TourController({
    environment: {
      prepare: step => { log.push(`prepare:${step.id}`); },
      locate: step => availability.get(step.id) ?? "ready",
      changed: () => undefined,
    },
    onEnd: (ended, reason) => { log.push(`end:${ended.id}:${reason}`); },
  });

  // 恢复：直接回到上次中断的那一步，不从头开始。
  assert.equal(await controller.start(campaign, { manual: false, resume: { stepId: "model", stepIndex: 2 } }), true);
  assert.equal(controller.currentStep?.id, "model");
  assert.equal(controller.stepIndex, 2);
  assert.equal(controller.isFirst, false);
  // 运行期间再次请求开始会被拒绝：不会出现第二个导览同时运行。
  assert.equal(await controller.start(campaign, { manual: false }), false);
  assert.equal(controller.currentCampaign?.id, "home");
  assert.equal(controller.currentStep?.id, "model");
  // 恢复后可以继续往后走，直到正常完成并解除全部交互锁。
  await controller.next();
  assert.equal(controller.currentStep?.id, "canvas");
  await controller.next();
  assert.equal(controller.isActive, false);
  assert.equal(log.at(-1), "end:home:completed");
  assert.equal(controller.currentStep, null);

  // 恢复时原步骤目标不存在：安全回退到 campaign 起始步骤，不跳到后面的步骤。
  availability.set("model", "missing");
  assert.equal(await controller.start(campaign, { manual: false, resume: { stepId: "model", stepIndex: 2 } }), true);
  assert.equal(controller.currentStep?.id, "welcome");
  assert.equal(controller.stepIndex, 0);
  controller.skip();
  assert.equal(log.at(-1), "end:home:skipped");
  availability.delete("model");

  // 恢复时目标存在但不可见：同样回退到起始步骤。
  availability.set("project", "hidden");
  assert.equal(await controller.start(campaign, { manual: false, resume: { stepId: "project", stepIndex: 1 } }), true);
  assert.equal(controller.currentStep?.id, "welcome");
  controller.skip();
  availability.delete("project");

  // 步骤 id 在新版 campaign 里已不存在：按记录的下标定位。
  assert.equal(await controller.start(campaign, { manual: false, resume: { stepId: "已删除的步骤", stepIndex: 3 } }), true);
  assert.equal(controller.currentStep?.id, "canvas");
  controller.skip();

  // 原步骤与起始步骤都不可用：不启动、不记录完成或跳过、不留下遮罩。
  for (const step of campaign.steps) availability.set(step.id, "missing");
  const ends = log.filter(entry => entry.startsWith("end:")).length;
  assert.equal(await controller.start(campaign, { manual: false, resume: { stepId: "model", stepIndex: 2 } }), false);
  assert.equal(controller.isActive, false);
  assert.equal(log.filter(entry => entry.startsWith("end:")).length, ends);
  availability.clear();
  controller.dispose();
});

test("D3 收尾：宿主只在自动导览时记录进度，并在路由 / 项目 / 锚点变化时重新判定恢复", async () => {
  const host = await read("toonflow/apps/web/src/components/tour/TourHost.vue");
  const controller = await read("toonflow/apps/web/src/lib/tour/controller.ts");

  // 进度只在自动导览时写入：手动重播不写进度，因此不改变自动播放状态。
  assert.match(host, /if \(!campaign \|\| !stepValue \|\| controller\.isManual\) return;/);
  assert.match(host, /saveTourState\(recordProgress\(loadTourState\(\), campaign, \{ stepId: stepValue\.id, stepIndex: controller\.stepIndex \}\)\);/);
  assert.match(host, /watch\(step, async value => \{\s*\n\s*if \(!value\) return;\s*\n\s*saveProgress\(\);/);
  assert.equal(/recordProgress\([^)]*manual/i.test(host), false);

  // 完成 / 跳过会清掉进度；其它结束原因不记为完成或跳过，只在本会话暂停自动恢复。
  assert.match(host, /if \(reason === "completed"\) state = recordCompleted\(state, campaign\);/);
  assert.match(host, /else if \(reason === "skipped"\) state = recordSkipped\(state, campaign\);/);
  assert.match(host, /else sessionStopped\.add\(campaign\.id\);/);

  // 自动开始 / 恢复统一走 decideAutoStart：检查路由、目标可见性与起始主锚点。
  assert.match(host, /const decision = decideAutoStart\(state, campaign, autoStartContext\(campaign\)\);/);
  assert.match(host, /const started = await controller\.start\(campaign, \{ manual: false, resume: decision\.resume \}\);/);
  assert.match(host, /routePath: router\.currentRoute\.value\.path,/);
  assert.match(host, /visible: \(stepValue: TourStep\) => !!resolveTarget\(stepValue\),/);
  assert.match(host, /primaryVisible: \(candidate: TourCampaign\) => \{/);

  // 合适的时机：路由变化、项目打开、锚点挂载，以及有限次重试；不在每次渲染时无条件弹出。
  assert.match(host, /watch\(\(\) => router\.currentRoute\.value\.path, \(\) => \{ scheduleAutoStart\(6\); \}\);/);
  assert.match(host, /watch\(\(\) => workspaceStore\.project\?\.directory \?\? "", \(\) => \{ scheduleAutoStart\(6\); \}\);/);
  assert.match(host, /function onAnchorEvent\(\) \{ void maybeAutoStart\(\); \}/);
  assert.match(host, /if \(!started && attempts > 0\) scheduleAutoStart\(attempts - 1\);/);
  assert.match(host, /if \(disposed\) return;\s*\n\s*if \(autoTimer\) \{ window\.clearTimeout\(autoTimer\); autoTimer = 0; \}/);
  assert.match(host, /if \(autoTimer\) window\.clearTimeout\(autoTimer\);/);
  assert.equal(/setInterval\(/.test(host), false, "不得用定时器轮询导览");

  // 只有一个控制器实例；重复进入活动态不会叠加锁或全局监听；控制器自身也拒绝重复开始。
  assert.equal((host.match(/new TourController\(/g) ?? []).length, 1);
  assert.match(host, /lock\?\.release\(\);\s*\n\s*lock = createTourLock\(host\.value/);
  assert.match(host, /window\.removeEventListener\("resize", onResize\)/);
  assert.match(host, /window\.removeEventListener\("scroll", onScroll, true\)/);
  assert.match(controller, /if \(this\.active \|\| this\.busy\) return false;/);
  assert.match(controller, /if \(resumeIndex !== null\) entered = await this\.enter\(resumeIndex\);/);
  assert.match(controller, /if \(!entered\) entered = await this\.run\(0, 1\);/);
});

test("D2 收尾：同名文件不覆盖、生成不重复文件名并保留扩展名、并发与失败不留不完整登记", async () => {
  // 目标文件名：已登记或磁盘上已有的同名文件都要避开，扩展名保留，大小写不敏感。
  assert.equal(videoReg.videoAssetTargetPath("旅行.mp4", ["assets/videos/旅行.mp4"]), "assets/videos/旅行-2.mp4");
  assert.equal(videoReg.videoAssetTargetPath("旅行.mp4", ["assets/videos/旅行.mp4", "assets/videos/旅行-2.mp4"]), "assets/videos/旅行-3.mp4");
  assert.equal(videoReg.videoAssetTargetPath("旅行.MP4", ["assets/videos/旅行.mp4"]), "assets/videos/旅行-2.mp4");
  // 同名不同扩展名：互不影响，各自保留自己的扩展名。
  assert.equal(videoReg.videoAssetTargetPath("旅行.mov", ["assets/videos/旅行.mp4"]), "assets/videos/旅行.mov");
  assert.equal(videoReg.videoAssetTargetPath("clip.webm", ["assets/videos/clip.mp4", "assets/videos/clip.mov"]), "assets/videos/clip.webm");
  assert.equal(videoReg.videoAssetTargetPath("clip.mov", ["assets/videos/clip.mp4", "assets/videos/clip.mov"]), "assets/videos/clip-2.mov");
  // 独占写入撞名（409 + EEXIST）可以识别，其它冲突不误判。
  assert.equal(videoReg.isExclusiveWriteConflict({ response: { status: 409, data: { code: "EEXIST" } } }), true);
  assert.equal(videoReg.isExclusiveWriteConflict({ response: { status: 409, data: { code: "PROJECT_ASSET_PATH_EXISTS" } } }), false);
  assert.equal(videoReg.isExclusiveWriteConflict({ response: { status: 409, data: { message: "该文件已登记为项目素材" } } }), false);
  assert.equal(videoReg.isExclusiveWriteConflict(new Error("EEXIST")), false);
  assert.equal(videoReg.isExclusiveWriteConflict(undefined), false);

  // 对话框把“项目里已有的文件”也算作已占用，并在独占写入撞名时换名重试（始终 exclusive = true）。
  const dialog = await read("toonflow/apps/web/src/pages/workspace/panels/content/localVideoRegisterDialog.vue");
  assert.match(dialog, /existingPaths\.value = entries\.map\(entry => entry\.path\);/);
  assert.match(dialog, /const takenPaths = \(\) => \[\.\.\.props\.registeredPaths, \.\.\.existingPaths\.value\];/);
  assert.match(dialog, /let target = videoAssetTargetPath\(file\.name, takenPaths\(\)\);/);
  assert.match(dialog, /await useWorkspaceFiles\(props\.directory\)\.write\(target, file, true\);/);
  assert.match(dialog, /if \(!isExclusiveWriteConflict\(cause\)\) throw cause;/);
  assert.match(dialog, /existingPaths\.value = \[\.\.\.existingPaths\.value, target\];\s*\n\s*target = videoAssetTargetPath\(file\.name, takenPaths\(\)\);/);
  assert.equal(/write\([^)]*,\s*false\)/.test(dialog), false, "登记本机视频只能独占写入，不能覆盖同名文件");

  const directory = join(root, "video-conflict");
  await mkdir(join(directory, "assets", "videos"), { recursive: true });
  const created = await project.initializeProject(directory);
  assert.equal(created.revision, 1);

  const originalBytes = new Uint8Array([1, 2, 3, 4, 5]);
  const incomingBytes = new Uint8Array([9, 9, 9, 9, 9, 9, 9]);
  const firstPath = join(directory, "assets", "videos", "旅行.mp4");
  await writeFile(firstPath, originalBytes);

  // 磁盘上已有同名文件（尚未登记）：独占写入拒绝覆盖，原文件字节不变。
  const conflict = await failureOf(workspaceFiles.writeWorkspaceFile(firstPath, incomingBytes, true));
  assert.equal(conflict?.code, "EEXIST");
  assert.deepEqual(new Uint8Array(await readFile(firstPath)), originalBytes);

  // 已登记的原始素材受保护：即使不是独占写入也不能覆盖。
  const registered = await project.registerAsset(directory, { baseRevision: 1, path: "assets/videos/旅行.mp4" });
  assert.equal(registered.assets.length, 1);
  const protectedWrite = await failureOf(workspaceFiles.writeWorkspaceFile(firstPath, incomingBytes, false));
  assert.equal(protectedWrite?.code, "PROJECT_ORIGINAL_ASSET_PROTECTED");
  assert.deepEqual(new Uint8Array(await readFile(firstPath)), originalBytes);

  // 冲突时写到下一个不重复的名字并登记：两个文件各自独立，原文件不被覆盖。
  const secondPath = join(directory, "assets", "videos", "旅行-2.mp4");
  await workspaceFiles.writeWorkspaceFile(secondPath, incomingBytes, true);
  const second = await project.registerAsset(directory, { baseRevision: registered.revision, path: "assets/videos/旅行-2.mp4" });
  assert.equal(second.assets.length, 2);
  assert.deepEqual(new Uint8Array(await readFile(firstPath)), originalBytes);
  assert.deepEqual(new Uint8Array(await readFile(secondPath)), incomingBytes);

  // 同名不同扩展名：独立登记，不会被当成同一个文件。
  const movPath = join(directory, "assets", "videos", "旅行.mov");
  await workspaceFiles.writeWorkspaceFile(movPath, incomingBytes, true);
  const third = await project.registerAsset(directory, { baseRevision: second.revision, path: "assets/videos/旅行.mov" });
  assert.equal(third.assets.length, 3);
  assert.equal(new Set(third.assets.map(asset => asset.path.toLowerCase())).size, 3);
  assert.deepEqual(new Uint8Array(await readFile(firstPath)), originalBytes);

  // 并发写入同一个目标名：只有一个能创建文件，另一个被拒绝；不会出现覆盖或半截文件。
  const raceTarget = join(directory, "assets", "videos", "同时.mp4");
  const writes = await Promise.allSettled([
    workspaceFiles.writeWorkspaceFile(raceTarget, originalBytes, true),
    workspaceFiles.writeWorkspaceFile(raceTarget, incomingBytes, true),
  ]);
  const writeOk = writes.filter(result => result.status === "fulfilled");
  const writeFailed = writes.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  assert.equal(writeOk.length, 1);
  assert.equal(writeFailed.length, 1);
  assert.equal((writeFailed[0]!.reason as { code?: string }).code, "EEXIST");
  const raceBytes = new Uint8Array(await readFile(raceTarget));
  assert.ok(raceBytes.length === originalBytes.length || raceBytes.length === incomingBytes.length, "目标文件必须是完整内容");

  // 并发登记：同一个 baseRevision 的两个请求只有一个成功，另一个 revision 冲突；不会重复或错挂。
  const base = third.revision;
  const registrations = await Promise.allSettled([
    project.registerAsset(directory, { baseRevision: base, path: "assets/videos/同时.mp4" }),
    project.registerAsset(directory, { baseRevision: base, path: "assets/videos/旅行-2.mp4" }),
  ]);
  assert.equal(registrations.filter(result => result.status === "fulfilled").length, 1);
  const rejected = registrations.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  assert.equal(rejected.length, 1);
  assert.equal((rejected[0]!.reason as { code?: string }).code, "PROJECT_REVISION_CONFLICT");
  const afterRace = await project.getProjectState(directory);
  assert.equal(afterRace.initialized && afterRace.project.assets.length, 4);
  assert.equal(afterRace.initialized && afterRace.project.revision, base + 1);
  assert.equal(afterRace.initialized && new Set(afterRace.project.assets.map(asset => asset.path.toLowerCase())).size, 4);
  for (const asset of afterRace.initialized ? afterRace.project.assets : []) {
    const bytes = await readFile(join(directory, asset.path));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256, `素材 ${asset.path} 的哈希必须与磁盘内容一致`);
  }

  // 登记失败（文件不存在 / 重复登记）：不留下不完整素材登记，工程 revision 与素材数量不变。
  const beforeFail = await project.getProjectState(directory);
  assert.equal(beforeFail.initialized, true);
  const revisionBefore = beforeFail.initialized ? beforeFail.project.revision : 0;
  const countBefore = beforeFail.initialized ? beforeFail.project.assets.length : 0;
  const missing = await failureOf(project.registerAsset(directory, { baseRevision: revisionBefore, path: "assets/videos/不存在.mp4" }));
  assert.equal(missing?.code, "PROJECT_ASSET_NOT_FOUND");
  const duplicate = await failureOf(project.registerAsset(directory, { baseRevision: revisionBefore, path: "assets/videos/旅行.mp4" }));
  assert.equal(duplicate?.code, "PROJECT_ASSET_PATH_EXISTS");
  const afterFail = await project.getProjectState(directory);
  assert.equal(afterFail.initialized && afterFail.project.revision, revisionBefore);
  assert.equal(afterFail.initialized && afterFail.project.assets.length, countBefore);
  assert.equal(afterFail.initialized && afterFail.project.assets.some(asset => asset.path === "assets/videos/不存在.mp4"), false);
  // 复制成功但登记失败时，磁盘上多出来的文件不会被自动删除，也不会被当成已登记素材。
  const orphanPath = join(directory, "assets", "videos", "待登记.mp4");
  await workspaceFiles.writeWorkspaceFile(orphanPath, incomingBytes, true);
  const failed = await failureOf(project.registerAsset(directory, { baseRevision: revisionBefore + 100, path: "assets/videos/待登记.mp4" }));
  assert.equal(failed?.code, "PROJECT_REVISION_CONFLICT");
  assert.deepEqual(new Uint8Array(await readFile(orphanPath)), incomingBytes);
  const afterOrphan = await project.getProjectState(directory);
  assert.equal(afterOrphan.initialized && afterOrphan.project.assets.some(asset => asset.path === "assets/videos/待登记.mp4"), false);
  assert.equal(afterOrphan.initialized && afterOrphan.project.revision, revisionBefore);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});
