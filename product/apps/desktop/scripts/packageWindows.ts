import { $ } from "bun";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from "@toonflow/file";
import { file, write } from "@toonflow/file/bun";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import desktopConfig from "../../../electrobun.config";
import signWindows from "./signWindows";
import { releaseIdentityFromEnvironment, windowsProductOutputPrefix } from "./releaseIdentity";
import { windowsInternalAlpha } from "../../../packages/assets/productBrand";
import { builds as ffmpegBuilds, downloadSources as ffmpegSources } from "../../../packages/ffmpeg/src/catalog";
import { licenseServiceConfigEnvironmentVariable, licenseServiceDistributionLabel, readLicenseServiceConfigForPackaging } from "./licenseServiceBuild";
import { verifyBuiltLicenseServiceConfig, verifyInstallerLicenseServiceConfig } from "./licenseServicePackageAssertion";

if (process.platform !== "win32" || !["x64", "arm64"].includes(process.arch)) {
  throw new Error("NSIS 打包需要 Windows x64/arm64 环境。");
}
if (process.env.EVIDEO_ENABLE_MANUAL_TEST_PROFILE === "1") {
  throw new Error("正式 Windows 安装包禁止启用测试用户资料。");
}

const projectDir = realpathSync(resolve(import.meta.dirname, "../../.."));
process.chdir(projectDir);
const releaseIdentity = releaseIdentityFromEnvironment();
if (!releaseIdentity) throw new Error("缺少冻结构建身份快照：请通过 build.ts 的 package 流程执行打包。");
const licenseServiceConfig = readLicenseServiceConfigForPackaging(projectDir, process.env[licenseServiceConfigEnvironmentVariable]);
await verifyBuiltLicenseServiceConfig(releaseIdentity, projectDir, licenseServiceConfig);
const nsisDir = resolve("build/desktop/nsis");
const artifactDir = resolve(desktopConfig.build.artifactFolder);
const installerDir = resolve("apps/desktop/installer");
const appIcon = resolve("packages/assets/evideoLogo.ico");
const makensis = process.env.NSIS_PATH ?? "C:/Program Files (x86)/NSIS/makensis.exe";
const csc = join(process.env.WINDIR!, "Microsoft.NET/Framework64/v4.0.30319/csc.exe");
const helperPlatform = `/platform:${process.arch === "arm64" ? "anycpu" : "x64"}`;
const webViewDir = join(nsisDir, "webview2");
const bootstrapper = join(webViewDir, "MicrosoftEdgeWebview2Setup.exe");
const loader = join(webViewDir, "WebView2Loader.dll");
const webViewSdkVersion = "1.0.4191.47";
const webViewSdkDir = join(nsisDir, `webViewSdk${webViewSdkVersion}`);
const webViewCore = join(webViewDir, "Microsoft.Web.WebView2.Core.dll");
const runningChecker = join(nsisDir, "checkRunning.exe");
const diskChecker = join(nsisDir, "checkDiskSpace.exe");
const installPathChecker = join(nsisDir, "checkInstallPath.exe");
const assemblyInfo = resolve("build/desktop", windowsProductOutputPrefix(releaseIdentity), "protocol/assemblyInfo.cs");
const initializeInstallScript = join(nsisDir, "initializeInstall.js");
const quotePowerShell = (value: string) => `'${value.replaceAll("'", "''")}'`;
const requestedVariants = process.env.eVideoInstallerVariants?.trim();
const defaultVariant = windowsInternalAlpha && process.arch === "x64" ? "offline" : "online";
const installerVariants = (requestedVariants === "both"
  ? ["online", "offline"]
  : [requestedVariants || defaultVariant]) as ("online" | "offline")[];
if (!installerVariants.length || installerVariants.some(value => value !== "online" && value !== "offline")
  || new Set(installerVariants).size !== installerVariants.length) {
  throw new Error("eVideoInstallerVariants 只能是 online、offline 或 both。");
}
if (installerVariants.includes("offline") && (!windowsInternalAlpha || process.arch !== "x64")) {
  throw new Error("离线完整安装包仅用于 eVideo Windows x64 内测。");
}
const variantName = (variant: "online" | "offline") =>
  `${releaseIdentity.installerPrefix}-${releaseIdentity.version}${process.arch === "arm64" ? "-win-arm64" : ""}${variant === "offline" ? "-Offline" : ""}.exe`;
const sha256 = async (path: string) => new Bun.CryptoHasher("sha256").update(await file(path).arrayBuffer()).digest("hex");
async function downloadPinned(address: string, output: string, expectedSize: number, expectedSha256: string, maximumSize: number) {
  if (existsSync(output) && (await file(output).size) === expectedSize && await sha256(output) === expectedSha256) return;
  rmSync(output, { force: true });
  if (process.env.DASH_RELEASE_OFFLINE === "1") throw new Error(`缺少已核验的离线物料：${output}`);
  let current = new URL(address);
  const allowed = new Set([
    "cdn.npmmirror.com", "r.cnpmjs.org", "github.com", "release-assets.githubusercontent.com",
    "downloads.sourceforge.net", "go.microsoft.com", "msedge.sf.dl.delivery.mp.microsoft.com",
  ]);
  const temporary = `${output}.tmp`;
  try {
    for (let redirects = 0; redirects <= 5; redirects++) {
      if (current.protocol !== "https:" || current.username || current.password || !allowed.has(current.hostname)
        && !(current.hostname.endsWith(".dl.sourceforge.net"))) {
        throw new Error(`组件下载地址不在固定白名单：${current.hostname}`);
      }
      const response = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(120000) });
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        const location = response.headers.get("location");
        if (!location) throw new Error("组件下载返回了空重定向。");
        current = new URL(location, current);
        continue;
      }
      if (!response.ok || !response.body) throw new Error(`组件下载失败：HTTP ${response.status}`);
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > maximumSize) throw new Error("组件下载超过允许大小。");
        chunks.push(chunk);
      }
      await write(temporary, Buffer.concat(chunks, size));
      if (size !== expectedSize || await sha256(temporary) !== expectedSha256) {
        throw new Error(`组件大小或 SHA-256 不匹配：${current.hostname}`);
      }
      renameSync(temporary, output);
      return;
    }
    throw new Error("组件下载重定向次数过多。");
  } finally {
    rmSync(temporary, { force: true });
  }
}
const manifest = await file(join(artifactDir, `stable-win-${process.arch}-update.json`)).json();
if (manifest.version !== releaseIdentity.version || manifest.platform !== "win" || manifest.arch !== process.arch
  || manifest.identifier !== releaseIdentity.installIdentifier || manifest.channel !== releaseIdentity.channel) {
  throw new Error("构建产物版本或架构不一致，请重新构建。");
}
const assemblySource = await file(assemblyInfo).text();
if (!["AssemblyVersion", "AssemblyFileVersion"].every(name => assemblySource.includes(`[assembly: ${name}("${manifest.version}.0")]`))
    || !assemblySource.includes(`[assembly: AssemblyInformationalVersion("${manifest.version}")]`)) {
  throw new Error("Windows 版本信息与更新归档不一致，请重新运行 package:desktop。");
}

mkdirSync(webViewDir, { recursive: true });
const prerequisiteDir = join(nsisDir, "prerequisites");
const licenseDir = join(prerequisiteDir, "licenses");
mkdirSync(prerequisiteDir, { recursive: true });
mkdirSync(licenseDir, { recursive: true });
const stagingDir = mkdtempSync(join(nsisDir, "payload"));
const tarFile = join(stagingDir, "app.tar");
const installerTar = join(stagingDir, "installerPayload.tar");
const updateHelper = join(stagingDir, "updateHelper.exe");
const runtimeDownloader = join(stagingDir, "runtimeDownloader.exe");
try {
  const archive = await file(join(artifactDir, manifest.artifact.file)).arrayBuffer();
  await write(tarFile, Bun.zstdDecompressSync(archive));
  const { stdout: archiveListing } = await $`tar.exe -tf ${tarFile}`.quiet();
  const archiveEntries = archiveListing.toString().split(/\r?\n/).filter(Boolean);
  const runtimeMember = `${releaseIdentity.artifactSlug}/bin/bun.exe`;
  if (archiveEntries.filter(name => name === runtimeMember).length !== 1) {
    throw new Error("SDK 更新归档必须包含且仅包含一份目标 Bun，请重新运行 package:desktop。");
  }
  // ACT: 旧客户端更新助手只有 120 秒启动预算，更新归档仍保留 Bun；仅 NSIS 排除运行时。
  // ACT: USTAR 不生成 PAX 编码声明；超出其路径或单文件 8 GiB 上限时直接失败，不回退到 PAX。
  await $`tar.exe -cf ${installerTar} --format=ustar --options hdrcharset=UTF-8 --exclude ${runtimeMember} ${`@${tarFile}`}`.quiet();
  const { stdout: installerListing } = await $`tar.exe -tf ${installerTar}`.quiet();
  const installerEntries = installerListing.toString().split(/\r?\n/).filter(Boolean);
  if (installerEntries.some(name => /(?:^|\/)bun\.exe$/i.test(name))
    || installerEntries.sort().join("\n") !== archiveEntries.filter(name => name !== runtimeMember).sort().join("\n")) {
    throw new Error("安装归档成员不一致，必须仅移除 Bun 并保留其他应用文件。");
  }
  // ACT: 安装器使用归档中的同一份助手；只读取指定成员的字节，不解压归档路径或链接。
  const helpers = ["startupLauncher.exe", "saveFileDialog.exe", "updateHelper.exe", "runtimeDownloader.exe", "modelCatalogAcl.exe"];
  for (const name of helpers) {
    const member = `${releaseIdentity.artifactSlug}/Resources/app/${name}`;
    const { stdout } = await $`tar.exe -xOf ${tarFile} ${member}`.quiet();
    await write(join(stagingDir, name), stdout);
  }
  await $`powershell.exe -NoProfile -NonInteractive -Command ${`
$ErrorActionPreference = 'Stop'
Import-Module "$PSHOME/Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1"
foreach ($path in @(${helpers.map(name => quotePowerShell(join(stagingDir, name))).join(", ")})) {
  $info = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($path)
  if ($info.ProductVersion -ne ${quotePowerShell(manifest.version)} -or [Version]$info.FileVersion -ne [Version]${quotePowerShell(`${manifest.version}.0`)}) {
    throw "Archived helper version mismatch; rebuild with package:desktop: $path"
  }
  if (${process.env.windowsSigningThumbprint === undefined ? "$false" : "$true"}) {
    $signature = Get-AuthenticodeSignature -LiteralPath $path
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate -or $signature.SignerCertificate.Thumbprint -ne ${quotePowerShell(process.env.windowsSigningThumbprint?.trim() ?? "")}) {
      throw "Archived helper signature mismatch; rebuild with package:desktop: $path"
    }
  }
}`}`;
  // ACT: 安装脚本在临时目录执行，先打包文件层依赖，避免依赖开发目录的 node_modules。
  const initializeInstallBuild = await Bun.build({
    entrypoints: [join(installerDir, "initializeInstall.ts")],
    outdir: nsisDir,
    target: "bun",
    minify: true,
  });
  if (!initializeInstallBuild.success) throw new AggregateError(initializeInstallBuild.logs, "安装初始化脚本构建失败。");

  const dependencies = await file(".hutch/dependencies.lock").json();
  const electrobun = dependencies.objects.find(
    (item: { type: string; platform: string }) => item.type === "electrobun" && item.platform === `windows-${process.arch}`
  );
  const hutchHome = process.env.HUTCH_HOME ?? join(homedir(), ".hutch");
  const electrobunRelativeRoot = electrobun?.relativeRoot ?? `releases/electrobun/2.0.5/windows-${process.arch}`;
  const webViewLoaderSource = join(hutchHome, electrobunRelativeRoot, "WebView2Loader.dll");
  if (!existsSync(webViewLoaderSource)) throw new Error(`缺少 Windows ${process.arch} WebView2Loader：${webViewLoaderSource}`);
  copyFileSync(webViewLoaderSource, loader);

  // 实际启动检测使用微软 SDK 的 Core 程序集，避免手写 COM 接口；仅随安装器释放。
  const sdkCore = join(webViewSdkDir, "lib/net462/Microsoft.Web.WebView2.Core.dll");
  const sdkLicense = join(webViewSdkDir, "LICENSE.txt");
  const sdkNotice = join(webViewSdkDir, "NOTICE.txt");
  if (![sdkCore, sdkLicense, sdkNotice].every(existsSync)) {
    if (process.env.DASH_RELEASE_OFFLINE === "1") throw new Error("缺少已核验的离线 WebView2 SDK 物料");
    mkdirSync(webViewSdkDir, { recursive: true });
    const sdkArchive = join(webViewSdkDir, "webViewSdk.nupkg");
    try {
      await $`curl.exe --fail --location --max-time 120 --output ${sdkArchive} https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${webViewSdkVersion}/microsoft.web.webview2.${webViewSdkVersion}.nupkg`;
      await $`tar.exe -xf ${sdkArchive} -C ${webViewSdkDir} lib/net462/Microsoft.Web.WebView2.Core.dll LICENSE.txt NOTICE.txt`;
    } catch (error) {
      rmSync(sdkCore, { force: true });
      throw error;
    } finally {
      rmSync(sdkArchive, { force: true });
    }
  }
  copyFileSync(sdkCore, webViewCore);
  copyFileSync(sdkLicense, join(webViewDir, "webView2SdkLicense.txt"));
  copyFileSync(sdkNotice, join(webViewDir, "webView2SdkNotice.txt"));
  copyFileSync("compat/ohos/bunLicense.md", join(licenseDir, "bunLicense.md"));
  copyFileSync(join(webViewDir, "webView2SdkLicense.txt"), join(licenseDir, "webView2SdkLicense.txt"));
  copyFileSync(join(webViewDir, "webView2SdkNotice.txt"), join(licenseDir, "webView2SdkNotice.txt"));
  copyFileSync(join(installerDir, "licenses/ffmpegLicense.txt"), join(licenseDir, "win32-x64.LICENSE"));
  copyFileSync(join(installerDir, "licenses/ffmpegReadme.txt"), join(licenseDir, "win32-x64.README"));
  await $`${csc} /nologo /target:exe ${helperPlatform} /optimize+ /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:${webViewCore} /out:${join(webViewDir, "checkWebView2.exe")} ${assemblyInfo} ${join(installerDir, "checkWebView2.cs")}`;
  await $`${csc} /nologo /target:exe ${helperPlatform} /optimize+ /out:${runningChecker} ${assemblyInfo} ${join(installerDir, "checkRunning.cs")}`;
  await $`${csc} /nologo /target:exe ${helperPlatform} /optimize+ /out:${diskChecker} ${assemblyInfo} ${join(installerDir, "checkDiskSpace.cs")}`;
  await $`${csc} /nologo /target:exe ${helperPlatform} /optimize+ /out:${installPathChecker} ${assemblyInfo} ${join(installerDir, "checkInstallPath.cs")}`;
  await signWindows([join(webViewDir, "checkWebView2.exe"), runningChecker, diskChecker, installPathChecker]);
  const runtimeInfo = await file("apps/desktop/runtimeInfo.json").json() as {
    version: string;
    platforms: Record<string, { archiveSize: number; archiveSha256: string }>;
  };
  const runtimeKey = `windows-${process.arch}`;
  const bunRuntime = runtimeInfo.platforms[runtimeKey];
  if (!bunRuntime) throw new Error(`缺少 ${runtimeKey} Bun 运行时清单。`);
  const bunArchive = "bun-windows-x64.zip";
  const bunSources = [
    `https://cdn.npmmirror.com/binaries/bun/bun-v${runtimeInfo.version}/${bunArchive}`,
    `https://r.cnpmjs.org/-/binary/bun/bun-v${runtimeInfo.version}/${bunArchive}`,
    `https://github.com/oven-sh/bun/releases/download/bun-v${runtimeInfo.version}/${bunArchive}`,
    `https://downloads.sourceforge.net/project/bun.mirror/bun-v${runtimeInfo.version}/${bunArchive}`,
  ];
  const ffmpegBuild = ffmpegBuilds["win32-x64"];
  const ffmpegMaterials = ["npmmirror", "github"].map(id => {
    const source = ffmpegSources.find(candidate => candidate.id === id && candidate.available);
    if (!source || !("urlPrefix" in source)) throw new Error(`缺少已审核的 FFmpeg 来源：${id}`);
    return source;
  });
  async function downloadFirst(addresses: string[], output: string, size: number, digest: string, maximumSize: number) {
    let lastError: unknown;
    for (const address of addresses) {
      try {
        await downloadPinned(address, output, size, digest, maximumSize);
        return;
      } catch (error) {
        lastError = error;
      }
    }
    throw new Error(`固定组件下载失败：${output}`, { cause: lastError });
  }
  if (installerVariants.includes("online")) {
    await downloadPinned(process.env.webView2BootstrapperUrl || "https://go.microsoft.com/fwlink/p/?LinkId=2124703",
      bootstrapper, 1846536, "10fd2720374297d03886c70bb3ef26dcdf985d55b30ef885da05233037fa0375", 16 * 1024 * 1024);
  }
  let standaloneInstaller = "";
  if (installerVariants.includes("offline")) {
    standaloneInstaller = join(prerequisiteDir, "MicrosoftEdgeWebView2RuntimeInstallerX64.exe");
    await downloadPinned("https://go.microsoft.com/fwlink/p/?LinkId=2124701", standaloneInstaller,
      294302984, "45769d66809a9652050f8a91ab5329881b65cc4123fe7c733841deefbef91bf6", 320 * 1024 * 1024);
    await downloadFirst(bunSources, join(prerequisiteDir, "bun.zip"), bunRuntime.archiveSize, bunRuntime.archiveSha256, 96 * 1024 * 1024);
    for (const name of ["ffmpeg", "ffprobe"] as const) {
      const asset = ffmpegBuild[name];
      await downloadFirst(ffmpegMaterials.map(source => `${source.urlPrefix}${asset.fileName}`),
        join(prerequisiteDir, asset.fileName), asset.archiveSize, asset.sha256, 64 * 1024 * 1024);
    }
    await $`powershell.exe -NoProfile -NonInteractive -Command ${`
    $ErrorActionPreference = 'Stop'
    Import-Module "$PSHOME/Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1"
    foreach ($file in @(${quotePowerShell(standaloneInstaller)})) {
      $signature = Get-AuthenticodeSignature -LiteralPath $file
      if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
        throw "Microsoft signature verification failed: $file"
      }
    }`}`;
  }
  if (installerVariants.includes("online")) {
    await $`powershell.exe -NoProfile -NonInteractive -Command ${`
    $ErrorActionPreference = 'Stop'
    Import-Module "$PSHOME/Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1"
    foreach ($file in @(${quotePowerShell(loader)}, ${quotePowerShell(webViewCore)}, ${quotePowerShell(bootstrapper)})) {
      $signature = Get-AuthenticodeSignature -LiteralPath $file
      if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
        throw "Microsoft signature verification failed: $file"
      }
    }`}`;
  }

  const signingArgs = process.env.windowsSigningThumbprint?.trim()
    ? [`/DwindowsSignCommand="${process.execPath}" "${join(import.meta.dirname, "signWindows.ts")}"`]
    : [];
  const installerArtifacts: { file: string; bytes: number; sha256: string }[] = [];
  for (const variant of installerVariants) {
    const outputFile = join(artifactDir, variantName(variant));
    const stagedOutputFile = join(stagingDir, variantName(variant));
    const variantArgs = variant === "offline"
      ? ["/DeVideoOfflinePrerequisites=1", `/DwebView2Standalone=${standaloneInstaller}`]
      : [];
    await $`${makensis} /INPUTCHARSET UTF8 ${variantArgs} ${signingArgs} /DwebView2Dir=${webViewDir} /DrunningChecker=${runningChecker} /DdiskChecker=${diskChecker} /DinstallPathChecker=${installPathChecker} /DupdateHelper=${updateHelper} /DruntimeDownloader=${runtimeDownloader} /DappIcon=${appIcon} /DappName=${releaseIdentity.productName} /DappVersion=${
      releaseIdentity.version
    } /DappArch=${process.arch} /DappIdentifier=${releaseIdentity.installIdentifier} /DappChannel=${releaseIdentity.channel} /DappManifestFileName=${releaseIdentity.installManifestFileName} /DappCacheNamespace=${releaseIdentity.runtimeCacheNamespace} /DprerequisiteDir=${prerequisiteDir} /DappRequiredBytes=1073741824 /DappTar=${installerTar} /DappHash=${manifest.hash} /DoutputFile=${stagedOutputFile} /DinitializeInstallScript=${initializeInstallScript} ${join(installerDir, "installer.nsi")}`;
    await signWindows([stagedOutputFile]);
    const licenseAssertion = await verifyInstallerLicenseServiceConfig({
      installerPath: stagedOutputFile,
      stagingDirectory: stagingDir,
      identity: releaseIdentity,
      expected: licenseServiceConfig,
    });
    console.log(`最终安装包授权配置断言通过：${licenseAssertion.member}（${licenseAssertion.bytes} 字节）`);
    renameSync(stagedOutputFile, outputFile);
    installerArtifacts.push({ file: variantName(variant), bytes: await file(outputFile).size, sha256: await sha256(outputFile) });
    console.log(`NSIS 安装包（${variant}）：${outputFile}`);
  }
  // 最小构建记录：只保留提交、dirty 状态、工具版本与最终安装包摘要，不建设通用来源证明体系。
  const gitCommit = (await $`git rev-parse HEAD`.cwd(projectDir).quiet().text()).trim();
  const dirtyLines = (await $`git status --porcelain=v1`.cwd(projectDir).quiet().text()).split(/\r?\n/).filter(Boolean);
  const nsisVersion = (await $`${makensis} /VERSION`.quiet().text()).trim();
  const electrobunVersion = (await file("apps/desktop/node_modules/electrobun/package.json").json() as { version?: unknown }).version;
  const distributionLabel = licenseServiceDistributionLabel(licenseServiceConfig.environment, releaseIdentity.version);
  await write(join(artifactDir, `stable-win-${process.arch}-build.json`), `${JSON.stringify({
    schemaVersion: 1,
    builtAt: new Date().toISOString(),
    profileId: releaseIdentity.profileId,
    productName: releaseIdentity.productName,
    installIdentifier: releaseIdentity.installIdentifier,
    channel: releaseIdentity.channel,
    version: releaseIdentity.version,
    identityHash: releaseIdentity.identityHash,
    ...(distributionLabel ? {
      distributionLabel,
      licenseEnvironment: licenseServiceConfig.environment,
    } : {}),
    git: { commit: gitCommit, dirty: dirtyLines.length > 0, dirtyCount: dirtyLines.length },
    tools: {
      bun: process.versions.bun,
      bunRuntime: runtimeInfo.version,
      electrobun: typeof electrobunVersion === "string" ? electrobunVersion : "unknown",
      nsis: nsisVersion,
    },
    artifacts: installerArtifacts,
  }, null, 2)}\n`);
} finally {
  if (dirname(realpathSync(stagingDir)) !== realpathSync(nsisDir)) throw new Error("拒绝清理暂存目录以外的路径。");
  rmSync(stagingDir, { recursive: true });
}
