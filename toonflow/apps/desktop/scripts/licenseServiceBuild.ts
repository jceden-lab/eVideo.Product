import { lstatSync, mkdirSync, readFileSync, writeAtomicSync } from "@toonflow/file";
import { resolve } from "node:path";
import {
  isLicenseServiceConfigEnvironment,
  licenseServiceConfigSchemaVersion,
  parseLicenseServiceConfigText,
  validateLicenseServiceConfig,
  type LicenseServiceConfigEnvironment,
  type LicenseServiceConfigFile,
} from "../../../packages/assets/licenseServiceConfig";

export const licenseServiceConfigEnvironmentVariable = "EVIDEO_LICENSE_CONFIG_ENVIRONMENT";
const generatedConfigPath = "build/desktop/licenseService/licenseService.json";
const defaultVerifyIntervalSeconds = 300;
const configFileSizeLimit = 8 * 1024;

export interface LicenseServiceBuildSelection {
  remainingArgs: string[];
  config: LicenseServiceConfigFile;
}

function readFlagValue(args: readonly string[], index: number, flag: string): { value: string; nextIndex: number } {
  const argument = args[index]!;
  if (argument.startsWith(`${flag}=`)) return { value: argument.slice(flag.length + 1), nextIndex: index };
  const value = args[index + 1];
  if (value === undefined) throw new Error(`${flag} 缺少参数值。`);
  return { value, nextIndex: index + 1 };
}

/** 发布构建必须显式传入目标环境与 HTTPS 授权地址；不从运行时环境变量或模板猜测。 */
export function resolveLicenseServiceBuildSelection(args: readonly string[]): LicenseServiceBuildSelection {
  let environmentValue: string | undefined;
  let serviceUrl: string | undefined;
  const remainingArgs: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const argument = args[index]!;
    if (argument === "--license-environment" || argument.startsWith("--license-environment=")) {
      if (environmentValue !== undefined) throw new Error("重复指定 --license-environment。");
      const parsed = readFlagValue(args, index, "--license-environment");
      environmentValue = parsed.value;
      index = parsed.nextIndex;
    } else if (argument === "--license-service-url" || argument.startsWith("--license-service-url=")) {
      if (serviceUrl !== undefined) throw new Error("重复指定 --license-service-url。");
      const parsed = readFlagValue(args, index, "--license-service-url");
      serviceUrl = parsed.value;
      index = parsed.nextIndex;
    } else {
      remainingArgs.push(argument);
    }
  }
  if (environmentValue === undefined || serviceUrl === undefined) {
    throw new Error("发布构建必须同时指定 --license-environment <production|isolated|internal-test> 与 --license-service-url <HTTPS URL>。");
  }
  if (!isLicenseServiceConfigEnvironment(environmentValue)) {
    throw new Error("--license-environment 只允许 production、isolated 或 internal-test。");
  }
  const config = validateLicenseServiceConfig({
    schemaVersion: licenseServiceConfigSchemaVersion,
    environment: environmentValue,
    serviceUrl,
    verifyIntervalSeconds: defaultVerifyIntervalSeconds,
  }, { expectedEnvironment: environmentValue });
  return { remainingArgs, config };
}

/**
 * 内部测试包的可复核标识。正式/隔离环境保持既有构建记录，不增加交付标识。
 */
export function licenseServiceDistributionLabel(
  environment: LicenseServiceConfigEnvironment,
  version: string,
): string | null {
  return environment === "internal-test" ? `V${version} Internal Test Build` : null;
}

export function writeLicenseServiceConfig(projectDir: string, config: LicenseServiceConfigFile): string {
  const projectRoot = resolve(projectDir);
  const output = resolve(projectRoot, generatedConfigPath);
  mkdirSync(resolve(output, ".."), { recursive: true });
  writeAtomicSync(output, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  return output;
}

export function readLicenseServiceConfigForPackaging(projectDir: string, environment: string | undefined): LicenseServiceConfigFile {
  if (!isLicenseServiceConfigEnvironment(environment)) {
    throw new Error("打包断言缺少冻结构建目标环境，拒绝继续。");
  }
  const path = resolve(projectDir, generatedConfigPath);
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info?.isFile() || info.isSymbolicLink() || info.size <= 0 || info.size > configFileSizeLimit) {
    throw new Error("打包断言失败：缺少有效的生成配置 licenseService.json。");
  }
  return parseLicenseServiceConfigText(readFileSync(path, "utf8"), { expectedEnvironment: environment });
}
