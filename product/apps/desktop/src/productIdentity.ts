import { lstatSync, readFileSync } from "@toonflow/file";
import { join, resolve } from "node:path";
import { productIdentityFromReleaseIdentity, type ProductIdentity } from "../../../packages/assets/productProfile";
import { verifyReleaseIdentity } from "../../../packages/assets/releaseIdentityCore";

export const packagedVersionInfoFileName = "version.json";
const packagedVersionInfoSizeLimit = 4096;
const packagedHashPattern = /^[A-Za-z0-9_-]{1,64}$/;

type PackagedVersionInfo = Readonly<{
  name: string;
  displayName: string | undefined;
  identifier: string;
  channel: string;
  version: string;
  hash: string;
}>;

function readPackagedVersionInfo(resourcesFolder: string): PackagedVersionInfo {
  const path = join(resolve(resourcesFolder), packagedVersionInfoFileName);
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) throw new Error("产品身份校验失败：包内缺少 Resources/version.json。");
  if (!info.isFile() || info.isSymbolicLink()) throw new Error("产品身份校验失败：Resources/version.json 必须是普通文件。");
  if (info.size <= 0 || info.size > packagedVersionInfoSizeLimit) throw new Error("产品身份校验失败：Resources/version.json 大小无效。");
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("产品身份校验失败：Resources/version.json 不是有效 JSON。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("产品身份校验失败：Resources/version.json 结构无效。");
  const record = parsed as Record<string, unknown>;
  const name = record.name, displayName = record.displayName, identifier = record.identifier, channel = record.channel, version = record.version, hash = record.hash;
  if (typeof name !== "string" || !name || typeof identifier !== "string" || !identifier
    || typeof channel !== "string" || !channel || typeof version !== "string" || !version
    || typeof hash !== "string" || !packagedHashPattern.test(hash)
    || displayName !== undefined && (typeof displayName !== "string" || !displayName)) {
    throw new Error("产品身份校验失败：Resources/version.json 字段缺失或格式无效。");
  }
  return Object.freeze({ name, displayName: displayName as string | undefined, identifier, channel, version, hash });
}

function compileTimeExpectedIdentity(): unknown {
  return typeof __EVIDEO_RELEASE_IDENTITY__ === "undefined" ? null : __EVIDEO_RELEASE_IDENTITY__;
}

function compileTimeBuildMode(): "dev" | "package" {
  return typeof __EVIDEO_DESKTOP_BUILD_MODE__ !== "undefined" && __EVIDEO_DESKTOP_BUILD_MODE__ === "dev" ? "dev" : "package";
}

// 启动早期、读取用户资料 / Model Catalog / 初始化数据目录之前调用。
// 期望身份来自编译期冻结值；Resources/version.json 是包内事实来源；任何不一致都 fail-closed。
export function verifyPackagedProductIdentity(options: {
  resourcesFolder: string;
  expected?: unknown;
  buildMode?: "dev" | "package";
}): ProductIdentity {
  const expectedRaw = options.expected === undefined ? compileTimeExpectedIdentity() : options.expected;
  if (expectedRaw === null || expectedRaw === undefined) {
    throw new Error("产品身份校验失败：编译期冻结的产品身份缺失，拒绝启动。");
  }
  let expected;
  try {
    expected = verifyReleaseIdentity(expectedRaw);
  } catch (error) {
    throw new Error(`产品身份校验失败：编译期冻结身份无效（${error instanceof Error ? error.message : String(error)}）。`);
  }
  const buildMode = options.buildMode ?? compileTimeBuildMode();
  // Electrobun 正式构建的 version.json.name 是产物目录名（去空格）；显示名位于 displayName。
  // U5-L2 实测（electrobun 2.0.5）：dev 构建写入的 name 保留显示名空格（如 “eVideo V2-dev”），
  // 目录名仍是去空格的产物名（eVideoV2-dev）。因此 dev 模式比较 name 时忽略空白，正式模式保持严格。
  const expectedName = buildMode === "dev" ? `${expected.artifactSlug}-dev` : expected.artifactSlug;
  const expectedChannel = buildMode === "dev" ? "dev" : expected.channel;
  const packageInfo = readPackagedVersionInfo(options.resourcesFolder);
  if (buildMode !== "dev" && packageInfo.hash === "dev") {
    throw new Error("产品身份校验失败：正式包 version.json 的 hash 不能是 dev。");
  }
  const mismatches: string[] = [];
  const comparableName = buildMode === "dev" ? packageInfo.name.replace(/\s+/gu, "") : packageInfo.name;
  if (comparableName !== expectedName) mismatches.push(`name（期望 ${expectedName}，实际 ${packageInfo.name}）`);
  if (buildMode !== "dev" && packageInfo.displayName !== undefined && packageInfo.displayName !== expected.productName) {
    mismatches.push(`displayName（期望 ${expected.productName}，实际 ${packageInfo.displayName}）`);
  }
  if (packageInfo.identifier !== expected.installIdentifier) mismatches.push(`identifier（期望 ${expected.installIdentifier}，实际 ${packageInfo.identifier}）`);
  if (packageInfo.channel !== expectedChannel) mismatches.push(`channel（期望 ${expectedChannel}，实际 ${packageInfo.channel}）`);
  if (packageInfo.version !== expected.version) mismatches.push(`version（期望 ${expected.version}，实际 ${packageInfo.version}）`);
  if (mismatches.length) throw new Error(`产品身份校验失败：Resources/version.json 与冻结身份不一致：${mismatches.join("；")}。`);
  return productIdentityFromReleaseIdentity(expected);
}
