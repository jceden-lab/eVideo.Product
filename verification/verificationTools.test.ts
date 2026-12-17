import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { desktopLaunchEnv } from "./desktopSandbox.ts";
import { inspectPlanData, sealEvidenceDirectory, verifyEvidenceManifest, workspaceHash } from "./verificationTools.ts";

const projectRoot = resolve(import.meta.dirname, "..");
const roots: string[] = [];

async function temporary(prefix: string) {
  const directory = await mkdtemp(join(tmpdir(), prefix));
  roots.push(directory);
  return directory;
}

afterAll(async () => {
  for (const directory of roots) {
    if (!resolve(directory).startsWith(`${resolve(tmpdir())}\\`) || !directory.includes("evideo-verify-")) {
      throw new Error(`拒绝清理非验证临时目录：${directory}`);
    }
    await rm(directory, { recursive: true, force: true });
  }
});

function sha256(value: Buffer | string) {
  return createHash("sha256").update(value).digest("hex");
}

test("证据目录 seal 与 verify-manifest 检测缺失、篡改与多余文件", async () => {
  const directory = await temporary("evideo-verify-manifest-");
  await mkdir(join(directory, "nested"));
  await writeFile(join(directory, "a.txt"), "alpha");
  await writeFile(join(directory, "nested", "b.txt"), "bravo");

  const sealed = await sealEvidenceDirectory(directory, { projectRoot });
  assert.equal(sealed.files, 2);
  const manifest = JSON.parse(await readFile(sealed.manifestPath, "utf8"));
  assert.equal(manifest.version, 1);
  assert.deepEqual(manifest.files.map((item: any) => item.path), ["a.txt", "nested/b.txt"]);
  assert.equal((await verifyEvidenceManifest(directory, { projectRoot })).ok, true);

  await writeFile(join(directory, "a.txt"), "tampered");
  let checked = await verifyEvidenceManifest(directory, { projectRoot });
  assert.equal(checked.ok, false);
  assert.deepEqual(checked.mismatched.map(item => item.path), ["a.txt"]);

  await writeFile(join(directory, "a.txt"), "alpha");
  await writeFile(join(directory, "extra.txt"), "extra");
  checked = await verifyEvidenceManifest(directory, { projectRoot });
  assert.equal(checked.ok, false);
  assert.deepEqual(checked.extra, ["extra.txt"]);

  await rm(join(directory, "extra.txt"));
  await rm(join(directory, "nested", "b.txt"));
  checked = await verifyEvidenceManifest(directory, { projectRoot });
  assert.equal(checked.ok, false);
  assert.deepEqual(checked.missing, ["nested/b.txt"]);
});

test("inspect-plan 校验采用记录与媒体任务一致性，并报告不一致", async () => {
  const root = await temporary("evideo-verify-plan-");
  const dataDirectory = join(root, "data");
  const workspace = join(root, "workspace");
  await mkdir(dataDirectory);
  await mkdir(join(workspace, "assets", "generated"), { recursive: true });
  const bytes = Buffer.from("synthetic-image");
  const artifactPath = "assets/generated/image.png";
  await writeFile(join(workspace, artifactPath), bytes);
  const digest = sha256(bytes);
  const planId = crypto.randomUUID();
  const stepId = crypto.randomUUID();
  const taskId = crypto.randomUUID();
  const workspaceDirectory = join(dataDirectory, "creativeRuns", `workspace${workspaceHash(workspace)}`);
  const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${workspaceHash(workspace)}`);
  await mkdir(workspaceDirectory, { recursive: true });
  await mkdir(taskDirectory, { recursive: true });
  const request = { providerId: "loopback", modelId: "kling-image-4.0", prompt: "【合成规范】final prompt", ratio: "16:9", size: "2k" };
  const planFile = join(workspaceDirectory, `plan${planId.replaceAll("-", "")}.json`);
  await writeFile(planFile, JSON.stringify({
    version: 1, id: planId, revision: 2, title: "合成计划", goal: "验证 inspect-plan",
    status: "completed",
    steps: [{
      id: stepId, index: 1, action: "generateImage", title: "图片", description: "合成步骤", state: "succeeded",
      taskId, request, originalPrompt: "original prompt", promptSkill: { name: "guide", version: "1.0.0", sha256: "a".repeat(64) },
      artifacts: [{ path: artifactPath, mediaType: "image", mimeType: "image/png", sha256: digest }],
    }],
    adoptions: [{ path: artifactPath, mediaType: "image", stepId, sha256: digest, adoptedAt: 1 }],
    createdAt: 1, updatedAt: 2,
  }));
  const taskFile = join(taskDirectory, `task${taskId.replaceAll("-", "")}.json`);
  await writeFile(taskFile, JSON.stringify({
    version: 1, taskId, cwd: workspace, mediaType: "image", state: "succeeded", request,
    result: { code: 200, data: [{ path: artifactPath, mimeType: "image/png", mediaType: "image" }], message: "ok" },
    checkpoint: { files: [{ path: artifactPath, sha256: digest }], providerData: { providerTaskId: "ext-1" } },
    createdAt: 1, updatedAt: 2,
  }));

  const good = await inspectPlanData({ dataDirectory, workspace, planId, tasks: true });
  assert.equal(good.ok, true);
  assert.equal(good.artifacts[0]!.match, true);
  assert.equal(good.adoptions[0]!.match, true);
  assert.equal(good.tasks[0]!.ok, true);
  assert.equal(good.tasks[0]!.hasProviderTaskId, true);

  const task = JSON.parse(await readFile(taskFile, "utf8"));
  task.request.prompt = "different prompt";
  await writeFile(taskFile, JSON.stringify(task));
  const promptMismatch = await inspectPlanData({ dataDirectory, workspace, planId, tasks: true });
  assert.equal(promptMismatch.ok, false);
  assert.equal(promptMismatch.tasks[0]!.promptMatch, false);

  task.request.prompt = request.prompt;
  await writeFile(taskFile, JSON.stringify(task));
  await writeFile(join(workspace, artifactPath), Buffer.from("changed"));
  const changed = await inspectPlanData({ dataDirectory, workspace, planId, tasks: true });
  assert.equal(changed.ok, false);
  assert.equal(changed.artifacts[0]!.match, false);
  assert.equal(changed.adoptions[0]!.match, false);
});

test("desktopSandbox 生成的隔离环境变量全部指向目标根", () => {
  const root = resolve(tmpdir(), "evideo-verify-env-test");
  const env = desktopLaunchEnv(root);
  assert.equal(env.TOONFLOW_DATA_DIR, join(root, "data"));
  assert.equal(env.LOCALAPPDATA, join(root, "localappdata"));
  assert.equal(env.APPDATA, join(root, "appdata"));
  assert.equal(env.TEMP, join(root, "temp"));
  assert.equal(env.WEBVIEW2_USER_DATA_FOLDER, join(root, "webview2"));
});

test("doctor CLI 校验 Bun 锁版本并报告隔离边界", async () => {
  const child = Bun.spawn([
    process.execPath, join(projectRoot, "verification", "evideoVerify.ts"), "doctor",
  ], { cwd: projectRoot, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
  ]);
  assert.equal(code, 0, stderr);
  const report = JSON.parse(stdout);
  assert.equal(report.bunMatchesLock, true);
  assert.equal(report.expectedBunVersion, "1.4.4");
  assert.deepEqual(report.productVerificationImports, []);
});
