import { $ } from "bun";
import { copyFileSync, existsSync, mkdirSync, realpathSync } from "@toonflow/file";
import { write } from "@toonflow/file/bun";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import desktopConfig from "../../../electrobun.config";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    variant: { type: "string", default: "both" },
    "require-clean": { type: "boolean", default: false },
  },
});
if (process.env.EVIDEO_ENABLE_MANUAL_TEST_PROFILE === "1") {
  throw new Error("正式 Windows 安装包禁止启用测试用户资料。");
}
const version = positionals[0];
if (!version || positionals.length !== 1 || !/^\d+\.\d+\.\d+$/.test(version) || version.split(".").some(part => Number(part) > 65534)) {
  throw new Error("用法：bun run package:windows:beta -- <X.Y.Z> [--variant both|online|offline] [--require-clean]");
}
const variant = values.variant;
if (!["both", "online", "offline"].includes(variant)) throw new Error("--variant 只能是 both、online 或 offline。");
if (process.platform !== "win32" || process.arch !== "x64") throw new Error("Windows 内测包必须在 Windows x64 原生环境构建。");

const projectDir = realpathSync(resolve(import.meta.dirname, "../../.."));
const workspaceDir = dirname(projectDir);
const packageJson = await Bun.file(join(projectDir, "package.json")).json() as { packageManager?: string };
const expectedBun = packageJson.packageManager?.replace(/^bun@/, "");
const errors: string[] = [];
if (!expectedBun || process.versions.bun !== expectedBun) {
  errors.push(`需要 Bun ${expectedBun}，当前为 ${process.versions.bun}`);
}
const nsis = process.env.NSIS_PATH ?? "C:/Program Files (x86)/NSIS/makensis.exe";
if (!existsSync(nsis)) errors.push(`缺少 NSIS：${nsis}；请设置 NSIS_PATH`);
const nsisVersion = existsSync(nsis) ? (await $`${nsis} /VERSION`.quiet().text()).trim() : "";
const nsisMatch = nsisVersion.match(/^v(\d+)\.(\d+)/);
if (nsisVersion && (!nsisMatch || Number(nsisMatch[1]) !== 3 || Number(nsisMatch[2]) < 11)) {
  errors.push(`需要 NSIS 3.11 或更高版本，当前为 ${nsisVersion}`);
}
const csc = join(process.env.WINDIR!, "Microsoft.NET/Framework64/v4.0.30319/csc.exe");
if (!existsSync(csc)) errors.push(`缺少 .NET Framework x64 编译器：${csc}`);
const electrobunCli = join(projectDir, "apps/desktop/node_modules/electrobun/bin/electrobun.cjs");
if (!existsSync(electrobunCli)) errors.push(`缺少 Electrobun 2.0.5：${electrobunCli}`);
const dependencies = await Bun.file(join(projectDir, ".hutch/dependencies.lock")).json() as {
  objects: { type: string; platform: string; relativeRoot: string }[];
};
const electrobunDependency = dependencies.objects.find(item =>
  item.type === "electrobun" && item.platform === "windows-x64");
const hutchCandidates = [
  process.env.HUTCH_HOME,
  join(projectDir, ".hutch"),
  join(homedir(), ".hutch"),
  resolve(workspaceDir, "out/toonflowAlphaTools/hutch"),
].filter((value): value is string => Boolean(value));
const electrobunRelativeRoot = electrobunDependency?.relativeRoot ?? "releases/electrobun/2.0.5/windows-x64";
const hutchHome = hutchCandidates.find(candidate =>
  existsSync(join(candidate, electrobunRelativeRoot, "WebView2Loader.dll"))) ?? hutchCandidates[0]!;
if (!existsSync(join(hutchHome, electrobunRelativeRoot, "WebView2Loader.dll"))) {
  errors.push(`缺少已准备的 Electrobun 2.0.5 Windows x64 缓存；请设置 HUTCH_HOME。候选：${hutchCandidates.join(", ")}`);
}
const gitStatus = (await $`git status --porcelain=v1`.cwd(projectDir).quiet().text()).trim();
const dirtyFiles = gitStatus ? gitStatus.split(/\r?\n/).filter(Boolean) : [];
if (values["require-clean"] && dirtyFiles.length) errors.push(`工作区不干净，--require-clean 已中止：${dirtyFiles.join(", ")}`);
const outputDrive = dirname(workspaceDir).slice(0, 1);
const freeOutput = await $`powershell.exe -NoProfile -NonInteractive -Command ${`(Get-PSDrive -Name '${outputDrive}').Free`}`.quiet().text();
const freeBytes = Number(freeOutput.trim());
if (!Number.isFinite(freeBytes) || freeBytes < 4 * 1024 * 1024 * 1024) errors.push("输出磁盘可用空间不足 4 GiB");
if (errors.length) throw new Error(`打包预检失败：\n- ${errors.join("\n- ")}`);

const branch = (await $`git branch --show-current`.cwd(projectDir).quiet().text()).trim();
const commit = (await $`git rev-parse HEAD`.cwd(projectDir).quiet().text()).trim();
const shortCommit = commit.slice(0, 12);
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-");
const runId = `${version}-${stamp}-${shortCommit}`;
const outputRoot = resolve(workspaceDir, "out/windowsBeta");
const runDir = join(outputRoot, runId);
mkdirSync(runDir, { recursive: true });
const logPath = join(runDir, "build.log");
let logText = "";
async function runLogged(command: string[], cwd = projectDir) {
  const childPath = `${dirname(process.execPath)};${process.env.PATH ?? ""}`;
  const child = Bun.spawn(command, {
    cwd,
    env: {
      ...process.env,
      appVersion: version,
      eVideoInstallerVariants: variant,
      HUTCH_HOME: hutchHome,
      PATH: childPath,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const consume = async (stream: ReadableStream<Uint8Array>, output: (text: string) => void) => {
    const decoder = new TextDecoder();
    for await (const chunk of stream) {
      const text = decoder.decode(chunk, { stream: true });
      output(text);
      logText += text;
    }
    const tail = decoder.decode();
    if (tail) {
      output(tail);
      logText += tail;
    }
  };
  const [exitCode] = await Promise.all([
    child.exited,
    consume(child.stdout, text => process.stdout.write(text)),
    consume(child.stderr, text => process.stderr.write(text)),
  ]);
  if (exitCode !== 0) {
    await write(logPath, logText);
    throw new Error(`命令失败（${exitCode}）：${command.join(" ")}`);
  }
}

await runLogged([process.execPath, "run", "--cwd", "apps/web", "typecheck"]);
await runLogged([process.execPath, "run", "--cwd", "apps/desktop", "typecheck"]);
await runLogged([process.execPath, "run", "package:desktop"]);

const artifactDir = resolve(projectDir, desktopConfig.build.artifactFolder);
const variants = variant === "both" ? ["online", "offline"] as const : [variant] as const;
const artifacts: {
  variant: string;
  file: string;
  bytes: number;
  sha256: string;
  authenticodeStatus: string;
}[] = [];
for (const item of variants) {
  const name = `${desktopConfig.app.name}-Setup-${version}${item === "offline" ? "-Offline" : ""}.exe`;
  const source = join(artifactDir, name);
  if (!existsSync(source)) throw new Error(`构建成功但缺少安装包：${source}`);
  const target = join(runDir, name);
  copyFileSync(source, target);
  const bytes = await Bun.file(target).size;
  const digest = new Bun.CryptoHasher("sha256").update(await Bun.file(target).arrayBuffer()).digest("hex");
  const signature = await $`powershell.exe -NoProfile -NonInteractive -Command ${`(Get-AuthenticodeSignature -LiteralPath '${target.replaceAll("'", "''")}').Status`}`
    .env({ ...process.env, PSModulePath: join(process.env.WINDIR!, "System32/WindowsPowerShell/v1.0/Modules") })
    .text();
  artifacts.push({ variant: item, file: basename(target), bytes, sha256: digest, authenticodeStatus: signature.trim() });
}
const sums = artifacts.map(item => `${item.sha256.toUpperCase()}  ${item.file}`).join("\r\n") + "\r\n";
const updateManifest = await Bun.file(join(artifactDir, `stable-win-x64-update.json`)).json() as { hash?: unknown };
if (typeof updateManifest.hash !== "string" || !updateManifest.hash) throw new Error("更新清单缺少构建标识。");
await write(join(runDir, "SHA256SUMS.txt"), sums);
await write(logPath, logText);
await write(join(runDir, "receipt.json"), JSON.stringify({
  schemaVersion: 1,
  runId,
  version,
  branch,
  commit,
  dirtyFiles,
  builtAt: new Date().toISOString(),
  buildHash: updateManifest.hash,
  toolchain: {
    bun: process.versions.bun,
    nsis,
    nsisVersion,
    hutchHome,
    electrobun: "2.0.5",
  },
  materials: {
    bun: "1.4.4",
    webView2StandaloneSha256: "45769d66809a9652050f8a91ab5329881b65cc4123fe7c733841deefbef91bf6",
    webView2BootstrapperSha256: "10fd2720374297d03886c70bb3ef26dcdf985d55b30ef885da05233037fa0375",
    ffmpeg: "6.1.1",
    ffmpegSources: ["cdn.npmmirror.com", "github.com"],
  },
  variants,
  artifacts,
  installVerified: false,
}, null, 2));
console.log(`Windows 内测包：${runDir}`);
