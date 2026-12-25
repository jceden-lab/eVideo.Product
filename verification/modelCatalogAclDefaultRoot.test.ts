import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * 模型配置目录 ACL 助手：P0-10 口径修订后的默认数据根回归（2026-12-23）。
 *
 * 修订前：data 根只能有 localModelCatalog 一个目录 + user-profile.json / manual-test-profile.json，
 * 授权凭据目录 data\license 让「模型配置目录安全检查失败」对所有已登录用户必现。
 * 修订后：父目录只校验自身安全属性（owner / 受保护 DACL / 访问权 / 非重解析点），
 * 不再按名称枚举兄弟条目；模型目录自身仍严格专用。
 */

const toonflowRoot = resolve(import.meta.dir, "..", "toonflow");
const temporaryRoot = await mkdtemp(join(tmpdir(), "evideo-acl-default-root-"));
const junctions: string[] = [];

afterAll(async () => {
  for (const link of junctions) spawnSync("cmd.exe", ["/c", "rmdir", link], { encoding: "utf8", windowsHide: true });
  if (!resolve(temporaryRoot).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(temporaryRoot, { recursive: true, force: true });
});

function helperPath() {
  const configured = process.env.EV_MODEL_CATALOG_ACL_HELPER?.trim();
  const candidates = [
    configured,
    join(toonflowRoot, "build/desktop/products/v2/protocol/modelCatalogAcl.exe"),
    join(toonflowRoot, "build/desktop/protocol/modelCatalogAcl.exe"),
  ].filter((value): value is string => !!value);
  const found = candidates.find(existsSync);
  if (!found) throw new Error("缺少已构建的 modelCatalogAcl.exe，请先运行桌面构建或设置 EV_MODEL_CATALOG_ACL_HELPER");
  return found;
}

function call(request: Record<string, unknown>) {
  const result = spawnSync(helperPath(), [], { input: JSON.stringify(request), encoding: "utf8", windowsHide: true, timeout: 10000 });
  if (result.status !== 0 || !result.stdout) throw new Error(`ACL helper 失败：${result.stderr || result.status}`);
  return JSON.parse(result.stdout) as { ok: boolean; errorCode: string | null; currentUserSid: string };
}

let sequence = 0;
async function localAppData() {
  const root = join(temporaryRoot, `local-${++sequence}`);
  await mkdir(root, { recursive: true });
  return root;
}

function ensure(local: string, directoryName = "eVideoV2") {
  const dataRoot = join(local, directoryName, "data");
  return {
    dataRoot,
    request: {
      action: "ensure", scope: "default", localAppDataRoot: local, userDataDirectoryName: directoryName,
      userDataRoot: dataRoot, catalogDirectory: join(dataRoot, "localModelCatalog"),
      backupDirectory: join(dataRoot, "localModelCatalog", "backups"),
    } as Record<string, unknown>,
  };
}

async function seedLoginLayout(local: string, directoryName = "eVideoV2") {
  const dataRoot = join(local, directoryName, "data");
  await mkdir(join(dataRoot, "license"), { recursive: true });
  await writeFile(join(dataRoot, "license", "licenseCredentials.json"), '{"schemaVersion":1}');
  await writeFile(join(dataRoot, "user-profile.json"), "{}");
  return dataRoot;
}

test("已登录用户的真实数据根（含 license 目录）可以正常通过模型目录安全检查", async () => {
  const local = await localAppData();
  const dataRoot = await seedLoginLayout(local);
  const { request } = ensure(local);
  const result = call(request);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.ok(existsSync(join(dataRoot, "localModelCatalog")));
  assert.ok(existsSync(join(dataRoot, "localModelCatalog", "backups")));
  // 再次 ensure（模拟下次启动）仍通过，且模型目录文件 ACL 校验通过。
  assert.equal(call(request).ok, true);
  const verify = call({
    action: "verify",
    paths: [
      join(dataRoot, "localModelCatalog"),
      join(dataRoot, "localModelCatalog", "backups"),
    ],
  });
  assert.equal(verify.ok, true, JSON.stringify(verify));
});

test("未知兄弟条目不再阻塞模型目录（含目录与文件），且不会被助手误改", async () => {
  const local = await localAppData();
  const dataRoot = await seedLoginLayout(local);
  await mkdir(join(dataRoot, "otherFeature"), { recursive: true });
  await writeFile(join(dataRoot, "otherFeature", "state.json"), "{}");
  await writeFile(join(dataRoot, "other-state.json"), "{}");
  const result = call(ensure(local).request);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.ok(existsSync(join(dataRoot, "otherFeature", "state.json")));
  assert.ok(existsSync(join(dataRoot, "other-state.json")));
});

test("模型目录自身的专用性仍严格：目录内出现未知文件时拒绝", async () => {
  const local = await localAppData();
  const dataRoot = await seedLoginLayout(local);
  const { request } = ensure(local);
  assert.equal(call(request).ok, true);
  await writeFile(join(dataRoot, "localModelCatalog", "unexpected.txt"), "x");
  const result = call(request);
  assert.equal(result.ok, false);
  assert.equal(result.errorCode, "CATALOG_DIRECTORY_NOT_DEDICATED");
});

test("兄弟路径是重解析点时仍拒绝（防 junction 替换）", async () => {
  const local = await localAppData();
  const dataRoot = await seedLoginLayout(local);
  const target = join(temporaryRoot, `junction-target-${sequence}`);
  await mkdir(target, { recursive: true });
  const link = join(dataRoot, "squat");
  const made = spawnSync("cmd.exe", ["/c", "mklink", "/J", link, target], { encoding: "utf8", windowsHide: true });
  assert.equal(made.status, 0, made.stderr || made.stdout);
  junctions.push(link);
  const result = call(ensure(local).request);
  assert.equal(result.ok, false);
  assert.equal(result.errorCode, "CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
});
