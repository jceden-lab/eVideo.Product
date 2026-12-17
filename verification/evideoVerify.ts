#!/usr/bin/env bun
import { lstat, readFile, realpath, rm, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { inspectPlanData, hashPlainFile, sealEvidenceDirectory, verifyEvidenceManifest } from "./verificationTools.ts";
import { prepareDesktopIsolation, startDesktop, stopDesktop } from "./desktopSandbox.ts";

const projectRoot = resolve(import.meta.dirname, "..");
const toonflowRoot = join(projectRoot, "toonflow");

function argumentsFrom(argv: string[]) {
  const [command, ...rest] = argv;
  const values = new Map<string, string[]>();
  for (let index = 0; index < rest.length; index++) {
    const key = rest[index]!;
    if (!key.startsWith("--")) throw new Error(`无法识别的参数：${key}`);
    const next = rest[index + 1];
    if (next === undefined || next.startsWith("--")) {
      values.set(key.slice(2), [...(values.get(key.slice(2)) ?? []), "true"]);
    } else {
      values.set(key.slice(2), [...(values.get(key.slice(2)) ?? []), next]);
      index++;
    }
  }
  const value = (key: string) => {
    const found = values.get(key)?.[0];
    if (found === "true") throw new Error(`参数 --${key} 缺少值`);
    return found;
  };
  return { command, value, values: (key: string) => values.get(key) ?? [], has: (key: string) => values.has(key) };
}
type Args = ReturnType<typeof argumentsFrom>;

function output(value: unknown) {
  console.log(JSON.stringify(value, null, 2));
}

function required(args: Args, key: string) {
  const value = args.value(key);
  if (!value) throw new Error(`缺少参数 --${key}`);
  return value;
}

async function run(command: string, args: string[], cwd = projectRoot) {
  const child = Bun.spawn([command, ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
  ]);
  return { stdout: stdout.trim(), stderr: stderr.trim(), code };
}

function isolatedDirectory(value: string) {
  const path = resolve(value);
  const temporary = resolve(tmpdir());
  const acceptance = resolve(homedir(), "eVideoAcceptance");
  const inTemp = path !== temporary && path.startsWith(`${temporary}${sep}`);
  const inAcceptance = path !== acceptance && path.startsWith(`${acceptance}${sep}`);
  if (!inTemp && !inAcceptance) throw new Error("验证数据目录必须位于系统临时目录或专用 eVideoAcceptance 验收目录内");
  return path;
}

function workspaceFile(root: string, relativePath: string) {
  if (!relativePath || isAbsolute(relativePath) || relativePath.split(/[\\/]/).some(part => !part || part === ".." || part === ".")) {
    throw new Error("产物路径必须是工作区内的相对路径");
  }
  const target = resolve(root, relativePath);
  if (target === root || !target.startsWith(`${resolve(root)}${sep}`)) throw new Error("产物路径超出工作区");
  return target;
}

async function doctor(args: Args) {
  const packageInfo = JSON.parse(await readFile(join(toonflowRoot, "package.json"), "utf8")) as { packageManager?: string };
  const expectedBunVersion = packageInfo.packageManager?.match(/^bun@(.+)$/)?.[1] ?? null;
  const bunVersion = process.versions.bun ?? null;
  const bunMatchesLock = !!expectedBunVersion && bunVersion === expectedBunVersion;
  const git = await run("git", ["status", "--short", "--branch"]);
  const dataArgument = args.has("data-dir") ? required(args, "data-dir") : undefined;
  const dataDirectory = dataArgument ? isolatedDirectory(dataArgument) : null;
  if (dataDirectory) {
    const dataInfo = await stat(dataDirectory).catch(() => null);
    if (dataInfo && (!dataInfo.isDirectory() || dataInfo.isSymbolicLink())) throw new Error("验证数据目录无效");
  }

  const glob = new Bun.Glob("{apps/*/src,packages/*/src}/**/*.{ts,vue}");
  const forbiddenImports: string[] = [];
  for await (const file of glob.scan({ cwd: toonflowRoot })) {
    const source = await readFile(join(toonflowRoot, file), "utf8");
    if (/from\s+["'][^"']*verification[/\\]|import\s*\(\s*["'][^"']*verification[/\\]/.test(source)) forbiddenImports.push(file);
  }

  const archiveArgument = args.has("archive") ? required(args, "archive") : undefined;
  const archivePath = resolve(archiveArgument ?? join(toonflowRoot, "build", "desktop", "app", "stable-win-x64", "eVideo-Setup.tar.zst"));
  let desktopBuild: Record<string, unknown> | null = null;
  if (await lstat(archivePath).then(info => info.isFile() && !info.isSymbolicLink()).catch(() => false)) {
    const hashed = await hashPlainFile(archivePath);
    const metadata = await readFile(join(resolve(archivePath, ".."), "eVideo-Setup.metadata.json"), "utf8")
      .then(text => JSON.parse(text) as { hash?: string }).catch(() => undefined);
    desktopBuild = { archivePath, archiveBytes: hashed.bytes, archiveSha256: hashed.sha256, buildHash: metadata?.hash ?? null };
  }

  let formalModelCatalog: Record<string, unknown> | null = null;
  if (args.has("formal-data")) {
    const formalRoot = resolve(required(args, "formal-data"), "localModelCatalog");
    const parts: Record<string, unknown> = {};
    for (const name of ["modelCatalog.sqlite", "modelCatalog.sqlite-wal"]) {
      const hashed = await hashPlainFile(join(formalRoot, name)).catch(() => undefined);
      if (hashed) parts[name] = hashed;
    }
    formalModelCatalog = { directory: formalRoot, ...parts };
  }

  const result = {
    platform: `${process.platform}-${process.arch}`,
    bun: bunVersion,
    bunPath: process.execPath,
    expectedPackageManager: packageInfo.packageManager ?? null,
    expectedBunVersion,
    bunMatchesLock,
    git: git.stdout,
    dataDirectory,
    isolatedDataDirectory: dataDirectory ? true : null,
    productVerificationImports: forbiddenImports,
    desktopBuild,
    ...(formalModelCatalog ? { formalModelCatalog } : {}),
  };
  output(result);
  if (!bunMatchesLock || forbiddenImports.length) process.exitCode = 1;
}

async function inspectPlan(args: Args) {
  const dataDirectory = isolatedDirectory(required(args, "data-dir"));
  const workspace = await realpath(required(args, "workspace"));
  const result = await inspectPlanData({
    dataDirectory, workspace, planId: required(args, "plan-id"), tasks: args.has("tasks"),
  });
  output(result);
  if (!result.ok) process.exitCode = 1;
}

async function inspectFiles(args: Args) {
  const workspace = await realpath(required(args, "workspace"));
  const paths = args.values("path");
  if (!paths.length) throw new Error("至少提供一个 --path");
  const artifacts = [];
  for (const path of paths) {
    const target = workspaceFile(workspace, path);
    artifacts.push({ path: relative(workspace, target).replaceAll("\\", "/"), ...await hashPlainFile(target) });
  }
  output({ workspace, artifacts });
}

async function cleanup(args: Args) {
  const target = resolve(required(args, "directory"));
  const temporary = resolve(tmpdir());
  if (target === temporary || !target.startsWith(`${temporary}${sep}`)) throw new Error("清理只接受系统临时目录内的验证目录");
  if (!basename(target).startsWith("evideo-verify-")) throw new Error("只允许清理 basename 以 evideo-verify- 开头的临时目录");
  const info = await lstat(target).catch(() => null);
  if (!info) {
    output({ directory: target, removed: false, reason: "notFound" });
    return;
  }
  if (!info.isDirectory() || info.isSymbolicLink() || await realpath(target) !== target) throw new Error("拒绝清理非规范目录或符号链接");
  await rm(target, { recursive: true });
  output({ directory: target, removed: true });
}

async function seal(args: Args) {
  const manifestName = args.has("manifest-name") ? required(args, "manifest-name") : undefined;
  output(await sealEvidenceDirectory(required(args, "dir"), { projectRoot, manifestName }));
}

async function verifyManifest(args: Args) {
  const manifestName = args.has("manifest-name") ? required(args, "manifest-name") : undefined;
  const result = await verifyEvidenceManifest(required(args, "dir"), { projectRoot, manifestName });
  output(result);
  if (!result.ok) process.exitCode = 1;
}

async function prepareDesktop(args: Args) {
  const portArgument = args.has("synthetic-chat-port") ? Number(required(args, "synthetic-chat-port")) : undefined;
  const result = await prepareDesktopIsolation({
    root: required(args, "root"),
    archive: required(args, "archive"),
    ...(args.has("project-name") ? { projectName: required(args, "project-name") } : {}),
    ...(portArgument !== undefined ? { syntheticChatPort: portArgument } : {}),
  });
  output(result);
}

async function startDesktopCommand(args: Args) {
  output(await startDesktop({ root: required(args, "root") }));
}

async function stopDesktopCommand(args: Args) {
  const result = await stopDesktop({ root: required(args, "root") });
  output(result);
  if (result.remaining.length) process.exitCode = 1;
}

const commands = {
  doctor,
  "inspect-plan": inspectPlan,
  "inspect-files": inspectFiles,
  cleanup,
  seal,
  "verify-manifest": verifyManifest,
  "prepare-desktop": prepareDesktop,
  "start-desktop": startDesktopCommand,
  "stop-desktop": stopDesktopCommand,
};

try {
  const args = argumentsFrom(process.argv.slice(2));
  if (!args.command || !(args.command in commands)) {
    throw new Error("用法：evideoVerify.ts <doctor|inspect-plan|inspect-files|cleanup|seal|verify-manifest|prepare-desktop|start-desktop|stop-desktop> [参数]");
  }
  await commands[args.command as keyof typeof commands](args);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
