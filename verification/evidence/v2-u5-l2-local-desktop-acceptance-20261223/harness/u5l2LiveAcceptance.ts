/**
 * EVIDEO-V2-U5-L2 本机 Desktop 授权人工验收 —— 可自动化部分的回环夹具。
 *
 * 边界：
 * - 只访问回环 http://127.0.0.1:8092 的隔离 internal-test 授权服务（U5-L1 生命周期脚本启动，独立数据目录/SQLite）；
 * - 只使用合成租户、合成账号、合成设备键；
 * - 管理凭据只从进程环境读取（EV_LICENSE_ADMIN_TOKEN），不打印、不写盘；
 * - Desktop 侧使用真实产品模块（licenseController / licenseCredentialStore / licenseGate）+ 当前 Windows 用户真实 DPAPI，
 *   凭据目录位于系统临时目录，结束后删除；
 * - 证据输出只包含状态、原因码、计数与耗时，不含任何令牌、口令、DPAPI 密文或数据库内容。
 *
 * 覆盖：WP1（测试租户/固定到期日账号）、WP3（设备额度与基本授权管理）、
 *       WP2/WP4 的自动化前置验证（DPAPI 持久化、跨进程重启恢复、服务停止受限、恢复后重新授权）、
 *       WP5 的代表性入口分类（只读放行 / 创作类拒绝）。
 * 真实 Desktop 窗口的登录、重启、服务停止与受限操作由负责人人工完成，本脚本不替代人工验收结论。
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createLicenseController } from "../../../../toonflow/apps/desktop/src/license/licenseController.ts";
import { createLicenseCredentialStore, createWindowsDpapiProtector } from "../../../../toonflow/apps/desktop/src/license/licenseCredentialStore.ts";
import { licenseGateRejection } from "../../../../toonflow/apps/desktop/src/license/licenseGate.ts";

const here = import.meta.dir;
const repoRoot = process.env.EV_U5L2_REPO_ROOT ?? "";
const bunPath = process.env.EV_U5L2_BUN ?? process.execPath;
const serverDataDir = process.env.EV_U5L2_SERVER_DATA_DIR ?? "";
const outputDir = process.env.EV_U5L2_OUTPUT_DIR ?? "";
const adminToken = process.env.EV_LICENSE_ADMIN_TOKEN ?? "";

if (!repoRoot || !serverDataDir || !outputDir) throw new Error("缺少 EV_U5L2_REPO_ROOT / EV_U5L2_SERVER_DATA_DIR / EV_U5L2_OUTPUT_DIR");
if (adminToken.length < 32) throw new Error("缺少 EV_LICENSE_ADMIN_TOKEN（32-512 字符，仅经进程环境提供）");

const BASE_URL = "http://127.0.0.1:8092";
const MANAGE_SCRIPT = join(repoRoot, "toonflow", "apps", "licenseServer", "deploy", "internal-test", "Manage-InternalTestLicenseServer.ps1");
const MANAGE_WRAPPER = join(here, "u5l2ManageAction.ps1");
const FIXED_EXPIRY_ISO = "2027-01-31T23:59:59+08:00";
const FIXED_EXPIRY = Date.parse(FIXED_EXPIRY_ISO);
const TENANT_NAME = "U5-L2 本机人工验收租户 20261223";
const OWNER_ACCOUNT = "u5l2-owner-20261223";
const EXPIRY_ACCOUNT = "u5l2-expiry-auto-20261223";
const DEVICE_A = "u5l2-device-a-20261223";
const DEVICE_B = "u5l2-device-b-20261223";
const DEVICE_C = "u5l2-device-c-20261223";
const DEVICE_EXP = "u5l2-device-expiry-20261223";
// 合成测试口令只存在于本进程内存与隔离数据目录的负责人交接文件，不进入日志与证据。
const ownerPassword = randomBytes(24).toString("base64url");
const expiryPassword = randomBytes(24).toString("base64url");

interface StepResult {
  id: string;
  wp: string;
  name: string;
  expected: string;
  pass: boolean;
  actual: unknown;
}
const steps: StepResult[] = [];

function record(id: string, wp: string, name: string, expected: string, pass: boolean, actual: unknown): boolean {
  steps.push({ id, wp, name, expected, pass, actual });
  console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}`);
  return pass;
}

interface ApiResult {
  status: number;
  payload: any;
}

async function call(method: string, path: string, token?: string, body?: unknown): Promise<ApiResult> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return { status: response.status, payload };
}

const admin = (method: string, path: string, body?: unknown) => call(method, `/api/license/admin${path}`, adminToken, body);

interface LoginResult {
  status: number;
  errorCode: string | null;
  authorized: boolean;
  userName: string | null;
  tenantName: string | null;
  slot: number | null;
  deviceId: string | null;
  entitlementExpiresAt: number | null;
  accessToken: string | null;
  refreshToken: string | null;
}

async function login(account: string, password: string, deviceKey: string, deviceName: string): Promise<LoginResult> {
  const result = await call("POST", "/api/license/auth/login", undefined, {
    userName: account,
    password,
    deviceKey,
    deviceName,
    platform: "win32-x64",
  });
  const data = result.payload?.data ?? null;
  return {
    status: result.status,
    errorCode: typeof result.payload?.errorCode === "string" ? result.payload.errorCode : null,
    authorized: data?.status?.authorized === true,
    userName: data?.status?.user?.userName ?? null,
    tenantName: data?.status?.tenant?.name ?? null,
    slot: data?.status?.device?.slot ?? null,
    deviceId: data?.status?.device?.id ?? null,
    entitlementExpiresAt: data?.status?.entitlement?.expiresAt ?? null,
    accessToken: typeof data?.accessToken === "string" ? data.accessToken : null,
    refreshToken: typeof data?.refreshToken === "string" ? data.refreshToken : null,
  };
}

async function verify(accessToken: string | null) {
  if (!accessToken) return { status: 0, errorCode: "NO_TOKEN", authorized: false };
  const result = await call("GET", "/api/license/auth/verify", accessToken);
  return {
    status: result.status,
    errorCode: typeof result.payload?.errorCode === "string" ? result.payload.errorCode : null,
    authorized: result.payload?.data?.status?.authorized === true,
  };
}

async function refresh(refreshToken: string | null) {
  if (!refreshToken) return { status: 0, errorCode: "NO_TOKEN", authorized: false };
  const result = await call("POST", "/api/license/auth/refresh", undefined, { refreshToken });
  return {
    status: result.status,
    errorCode: typeof result.payload?.errorCode === "string" ? result.payload.errorCode : null,
    authorized: result.payload?.data?.status?.authorized === true,
  };
}

interface ManageResult {
  code: number;
  json: any;
  elapsedMs: number;
  tail: string;
}

async function manage(action: "Start" | "Stop" | "Status" | "Health"): Promise<ManageResult> {
  // 生命周期脚本 Start 会派生常驻的授权服务进程，该进程会继承调用方的 stdout 管道；
  // 若用管道捕获输出，读取会一直等到服务退出（实测会挂起）。这里经 u5l2ManageAction.ps1 用 Start-Process
  // 把输出重定向到文件并只等待生命周期脚本进程本身，再把 { exitCode, text } 写到临时结果文件。
  if (!existsSync(MANAGE_SCRIPT)) throw new Error("缺少 U5-L1 生命周期脚本");
  const resultFile = join(tmpdir(), `evideo-u5l2-manage-result-${action}-${randomBytes(6).toString("hex")}.json`);
  const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", MANAGE_WRAPPER, "-Action", action, "-DataDirectory", serverDataDir, "-ResultFile", resultFile];
  if (action === "Start") args.push("-BunPath", bunPath);
  const started = Date.now();
  // 管理凭据只经进程环境继承给生命周期脚本；脚本不回显、不落盘该值。
  const child = Bun.spawn(["powershell.exe", ...args], { cwd: repoRoot, env: process.env, stdout: "ignore", stderr: "ignore" });
  const wrapperExit = await child.exited;
  const elapsedMs = Date.now() - started;
  let code = -1;
  let text = "";
  try {
    const wrapperResult = JSON.parse(readFileSync(resultFile, "utf8")) as { exitCode?: number; text?: string };
    code = typeof wrapperResult.exitCode === "number" ? wrapperResult.exitCode : -1;
    text = typeof wrapperResult.text === "string" ? wrapperResult.text : "";
  } catch {
    code = wrapperExit;
  }
  rmSync(resultFile, { force: true });
  let json: any = null;
  try {
    json = JSON.parse(text.trim());
  } catch {
    json = null;
  }
  return { code, json, elapsedMs, tail: text.trim().slice(0, 400) };
}

async function adminDevices(userId: string) {
  const result = await admin("GET", `/users/devices?userId=${encodeURIComponent(userId)}`);
  const data = result.payload?.data ?? {};
  return {
    status: result.status,
    devices: Array.isArray(data.devices) ? data.devices as Array<{ id: string; deviceKey: string; slot: number | null; status: string }> : [],
    activeCount: typeof data.activeCount === "number" ? data.activeCount : -1,
    maxDevices: typeof data.maxDevices === "number" ? data.maxDevices : -1,
  };
}

async function revokeAllDevices(userId: string): Promise<number> {
  const list = await adminDevices(userId);
  let revoked = 0;
  for (const device of list.devices) {
    if (device.status !== "active") continue;
    const result = await admin("POST", "/devices/revoke", { deviceId: device.id });
    if (result.status === 200) revoked++;
  }
  return revoked;
}

function pickSnapshot(snapshot: ReturnType<ReturnType<typeof createLicenseController>["snapshot"]>) {
  return {
    state: snapshot.state,
    reason: snapshot.reason,
    userName: snapshot.userName,
    deviceSlot: snapshot.deviceSlot,
    entitlementExpiresAt: snapshot.entitlementExpiresAt,
    credentialProtection: snapshot.credentialProtection,
    serviceConfigured: snapshot.serviceConfigured,
    verified: snapshot.verifiedAt !== null,
  };
}

const timings: Record<string, number | null> = {
  serverStartMs: null,
  serverStopMs: null,
  serverRestartMs: null,
  restrictedDetectionMs: null,
  authorizationRecoveryMs: null,
  desktopRestoreChildMs: null,
};

// ---------------------------------------------------------------------------
// WP1 环境确认 + 测试租户 / 固定到期日账号
// ---------------------------------------------------------------------------

const health = await call("GET", "/api/license/health");
record("wp1-health", "WP1", "隔离 internal-test 授权服务回环健康", "200 且 status=ok", health.status === 200 && health.payload?.data?.status === "ok", {
  status: health.status,
  serviceStatus: health.payload?.data?.status ?? null,
});

const createdTenant = await admin("POST", "/tenants", { name: TENANT_NAME });
const tenantId: string | null = createdTenant.payload?.data?.tenant?.id ?? null;
record("wp1-tenant-create", "WP1", "管理员创建合成测试租户", "200 且 tenant.status=active", createdTenant.status === 200 && createdTenant.payload?.data?.tenant?.status === "active" && !!tenantId, {
  status: createdTenant.status,
  tenantStatus: createdTenant.payload?.data?.tenant?.status ?? null,
});
if (!tenantId) throw new Error("测试租户创建失败，无法继续");

const createdUser = await admin("POST", "/users", {
  tenantId,
  userName: OWNER_ACCOUNT,
  password: ownerPassword,
  entitlementExpiresAt: FIXED_EXPIRY,
});
const ownerUserId: string | null = createdUser.payload?.data?.user?.id ?? null;
record("wp1-owner-account-create", "WP1", "管理员创建固定到期日测试账号", `200 且 entitlement.expiresAt=${FIXED_EXPIRY}`, createdUser.status === 200 && ownerUserId !== null && createdUser.payload?.data?.entitlement?.expiresAt === FIXED_EXPIRY, {
  status: createdUser.status,
  userName: createdUser.payload?.data?.user?.userName ?? null,
  userStatus: createdUser.payload?.data?.user?.status ?? null,
  entitlementExpiresAt: createdUser.payload?.data?.entitlement?.expiresAt ?? null,
});
if (!ownerUserId) throw new Error("测试账号创建失败，无法继续");

// ---------------------------------------------------------------------------
// WP3 设备额度与基本授权管理（真实回环 HTTP）
// ---------------------------------------------------------------------------

const loginA = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_A, "U5-L2 自动化设备 A");
record("wp3-device1-login", "WP3", "设备 1 登录激活", "200 且 authorized=true、slot=1", loginA.status === 200 && loginA.authorized && loginA.slot === 1 && loginA.userName === OWNER_ACCOUNT, {
  status: loginA.status,
  authorized: loginA.authorized,
  slot: loginA.slot,
  userName: loginA.userName,
  tenantName: loginA.tenantName,
  entitlementExpiresAt: loginA.entitlementExpiresAt,
});

const loginB = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_B, "U5-L2 自动化设备 B");
record("wp3-device2-login", "WP3", "设备 2 登录激活", "200 且 authorized=true、slot=2", loginB.status === 200 && loginB.authorized && loginB.slot === 2, {
  status: loginB.status,
  authorized: loginB.authorized,
  slot: loginB.slot,
});

const deviceListA = await call("GET", "/api/license/devices", loginA.accessToken ?? undefined);
const listData = deviceListA.payload?.data ?? {};
record("wp3-device-list", "WP3", "设备列表显示两台有效设备（额度 2）", "activeCount=2、maxDevices=2、devices=2", deviceListA.status === 200 && listData.activeCount === 2 && listData.maxDevices === 2 && Array.isArray(listData.devices) && listData.devices.length === 2, {
  status: deviceListA.status,
  activeCount: listData.activeCount ?? null,
  maxDevices: listData.maxDevices ?? null,
  deviceCount: Array.isArray(listData.devices) ? listData.devices.length : null,
  slots: Array.isArray(listData.devices) ? listData.devices.map((device: any) => device.slot) : null,
  currentDeviceId: Array.isArray(listData.devices) ? (listData.devices.find((device: any) => device.current)?.id ?? null) : null,
  device1Id: loginA.deviceId,
});

const loginC = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_C, "U5-L2 自动化设备 C");
record("wp3-device3-rejected", "WP3", "第三台设备登录被拒绝", "403 且 errorCode=DEVICE_LIMIT_REACHED", loginC.status === 403 && loginC.errorCode === "DEVICE_LIMIT_REACHED", {
  status: loginC.status,
  errorCode: loginC.errorCode,
});

const verifyABefore = await verify(loginA.accessToken);
record("wp3-verify-before-revoke", "WP3", "设备 1 撤销前验证通过", "200 且 authorized=true", verifyABefore.status === 200 && verifyABefore.authorized, verifyABefore);

const revokeA = await admin("POST", "/devices/revoke", { deviceId: loginA.deviceId });
record("wp3-admin-revoke-device1", "WP3", "管理员撤销设备 1", "200 且 device.status=revoked", revokeA.status === 200 && revokeA.payload?.data?.device?.status === "revoked", {
  status: revokeA.status,
  deviceStatus: revokeA.payload?.data?.device?.status ?? null,
});

const verifyAAfter = await verify(loginA.accessToken);
record("wp3-verify-after-device-revoke", "WP3", "设备 1 撤销后下一次验证被拒绝", "403 且 errorCode=DEVICE_REVOKED", verifyAAfter.status === 403 && verifyAAfter.errorCode === "DEVICE_REVOKED", verifyAAfter);

const refreshAAfter = await refresh(loginA.refreshToken);
record("wp3-refresh-after-device-revoke", "WP3", "设备 1 撤销后刷新令牌同样被拒绝", "403 且 errorCode=DEVICE_REVOKED", refreshAAfter.status === 403 && refreshAAfter.errorCode === "DEVICE_REVOKED", refreshAAfter);

const loginCAgain = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_C, "U5-L2 自动化设备 C");
record("wp3-device-slot-released", "WP3", "设备撤销后释放槽位，第三台设备可激活", "200 且 authorized=true、slot=1", loginCAgain.status === 200 && loginCAgain.authorized && loginCAgain.slot === 1, {
  status: loginCAgain.status,
  authorized: loginCAgain.authorized,
  slot: loginCAgain.slot,
});

const disableUser = await admin("POST", "/users/disable", { userId: ownerUserId });
const verifyBUserDisabled = await verify(loginB.accessToken);
const loginBUserDisabled = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_B, "U5-L2 自动化设备 B");
record("wp3-user-disabled", "WP3", "用户禁用后下一次验证/登录被拒绝", "验证 403 USER_DISABLED 且登录 403 USER_DISABLED", disableUser.status === 200 && verifyBUserDisabled.status === 403 && verifyBUserDisabled.errorCode === "USER_DISABLED" && loginBUserDisabled.status === 403 && loginBUserDisabled.errorCode === "USER_DISABLED", {
  disableStatus: disableUser.status,
  verify: verifyBUserDisabled,
  login: { status: loginBUserDisabled.status, errorCode: loginBUserDisabled.errorCode },
});

const enableUser = await admin("POST", "/users/enable", { userId: ownerUserId });
const verifyBUserEnabled = await verify(loginB.accessToken);
record("wp3-user-enabled", "WP3", "用户重新启用后验证恢复", "200 且 authorized=true", enableUser.status === 200 && verifyBUserEnabled.status === 200 && verifyBUserEnabled.authorized, {
  enableStatus: enableUser.status,
  verify: verifyBUserEnabled,
});

const disableTenant = await admin("POST", "/tenants/disable", { tenantId });
const verifyBTenantDisabled = await verify(loginB.accessToken);
const loginBTenantDisabled = await login(OWNER_ACCOUNT, ownerPassword, DEVICE_B, "U5-L2 自动化设备 B");
record("wp3-tenant-disabled", "WP3", "租户禁用后下一次验证/登录被拒绝", "验证 403 TENANT_DISABLED 且登录 403 TENANT_DISABLED", disableTenant.status === 200 && verifyBTenantDisabled.status === 403 && verifyBTenantDisabled.errorCode === "TENANT_DISABLED" && loginBTenantDisabled.status === 403 && loginBTenantDisabled.errorCode === "TENANT_DISABLED", {
  disableStatus: disableTenant.status,
  verify: verifyBTenantDisabled,
  login: { status: loginBTenantDisabled.status, errorCode: loginBTenantDisabled.errorCode },
});

const enableTenant = await admin("POST", "/tenants/enable", { tenantId });
const verifyBTenantEnabled = await verify(loginB.accessToken);
record("wp3-tenant-enabled", "WP3", "租户重新启用后验证恢复", "200 且 authorized=true", enableTenant.status === 200 && verifyBTenantEnabled.status === 200 && verifyBTenantEnabled.authorized, {
  enableStatus: enableTenant.status,
  verify: verifyBTenantEnabled,
});

// 到期：用独立合成账号，固定为“创建后 40 秒到期”，到期后下一次验证/刷新立即拒绝（无离线宽限）。
const expiryAccountExpiresAt = Date.now() + 40_000;
const expiryCreated = await admin("POST", "/users", {
  tenantId,
  userName: EXPIRY_ACCOUNT,
  password: expiryPassword,
  entitlementExpiresAt: expiryAccountExpiresAt,
});
const expiryUserId: string | null = expiryCreated.payload?.data?.user?.id ?? null;
if (!expiryUserId) throw new Error("到期场景账号创建失败，无法继续");
const expiryLogin = await login(EXPIRY_ACCOUNT, expiryPassword, DEVICE_EXP, "U5-L2 自动化到期账号设备");
const waitMs = Math.max(0, expiryAccountExpiresAt - Date.now()) + 1_500;
await Bun.sleep(waitMs);
const verifyExpired = await verify(expiryLogin.accessToken);
const refreshExpired = await refresh(expiryLogin.refreshToken);
record("wp3-entitlement-expired", "WP3", "授权到期后下一次验证/刷新被拒绝", "验证 403 ENTITLEMENT_EXPIRED 且刷新 403 ENTITLEMENT_EXPIRED", expiryLogin.status === 200 && expiryLogin.authorized && verifyExpired.status === 403 && verifyExpired.errorCode === "ENTITLEMENT_EXPIRED" && refreshExpired.status === 403 && refreshExpired.errorCode === "ENTITLEMENT_EXPIRED", {
  login: { status: expiryLogin.status, authorized: expiryLogin.authorized, entitlementExpiresAt: expiryAccountExpiresAt },
  waitedMs: waitMs,
  verify: verifyExpired,
  refresh: refreshExpired,
});

const extendResult = await admin("POST", "/users/extend", { userId: expiryUserId, expiresAt: FIXED_EXPIRY });
const expiryLoginAfterExtend = await login(EXPIRY_ACCOUNT, expiryPassword, DEVICE_EXP, "U5-L2 自动化到期账号设备");
const verifyAfterExtend = await verify(expiryLoginAfterExtend.accessToken);
record("wp3-admin-extend", "WP3", "管理员延期后账号重新获得授权", `200 且 entitlement.expiresAt=${FIXED_EXPIRY}、重新登录验证通过`, extendResult.status === 200 && extendResult.payload?.data?.entitlement?.expiresAt === FIXED_EXPIRY && expiryLoginAfterExtend.status === 200 && expiryLoginAfterExtend.authorized && verifyAfterExtend.status === 200 && verifyAfterExtend.authorized, {
  extendStatus: extendResult.status,
  newExpiresAt: extendResult.payload?.data?.entitlement?.expiresAt ?? null,
  relogin: { status: expiryLoginAfterExtend.status, authorized: expiryLoginAfterExtend.authorized },
  verify: verifyAfterExtend,
});

const extendRejected = await admin("POST", "/users/extend", { userId: expiryUserId, expiresAt: FIXED_EXPIRY - 1000 });
record("wp3-admin-extend-rejects-earlier", "WP3", "管理员延期只接受晚于当前到期时间", "400 且 errorCode=INVALID_EXTENSION", extendRejected.status === 400 && extendRejected.payload?.errorCode === "INVALID_EXTENSION", {
  status: extendRejected.status,
  errorCode: extendRejected.payload?.errorCode ?? null,
});

// 为 Desktop 侧检查腾出设备槽位：管理员撤销该账号当前全部有效设备。
const revokedBeforeDesktop = await revokeAllDevices(ownerUserId);
const devicesAfterCleanup = await adminDevices(ownerUserId);
record("wp3-device-cleanup", "WP3", "自动化检查结束后释放测试账号设备槽位", "activeCount=0", devicesAfterCleanup.activeCount === 0, {
  revoked: revokedBeforeDesktop,
  activeCount: devicesAfterCleanup.activeCount,
});

// ---------------------------------------------------------------------------
// WP2 / WP4 自动化前置验证：真实 Desktop 授权模块 + 真实 DPAPI + 真实回环服务
// ---------------------------------------------------------------------------

const credentialDirectory = mkdtempSync(join(tmpdir(), "evideo-u5l2-dpapi-"));
const credentialFile = join(credentialDirectory, "licenseCredentials.json");
const desktopTransitions: string[] = [];
const protector = createWindowsDpapiProtector();
const store = createLicenseCredentialStore({ directory: credentialDirectory, protector });
const controller = createLicenseController({
  config: { baseUrl: BASE_URL, source: "environment", verifyIntervalMs: 300_000, refreshAheadMs: 60_000, requestTimeoutMs: 15_000 },
  store,
  deviceName: "U5-L2 自动化回环验证（主进程）",
  platform: "win32-x64",
  onLog: event => {
    desktopTransitions.push(event);
  },
});

controller.start();
const credentialDeadline = Date.now() + 5_000;
while (!existsSync(credentialFile) && Date.now() < credentialDeadline) await Bun.sleep(100);
record("wp2-desktop-start", "WP2", "Desktop 授权客户端启动并生成 DPAPI deviceKey", "未登录状态且凭据文件已建立", existsSync(credentialFile) && controller.snapshot().state === "UNAUTHENTICATED", {
  credentialFileCreated: existsSync(credentialFile),
  snapshot: pickSnapshot(controller.snapshot()),
});

const desktopLogin = await controller.login(OWNER_ACCOUNT, ownerPassword);
const loginSnapshot = pickSnapshot(desktopLogin);
record("wp2-desktop-login", "WP2", "Desktop 授权客户端登录成功并展示授权身份", `AUTHORIZED/NONE，userName=${OWNER_ACCOUNT}，deviceSlot=1，entitlement.expiresAt=${FIXED_EXPIRY}，DPAPI 保护`, desktopLogin.state === "AUTHORIZED" && desktopLogin.reason === "NONE" && desktopLogin.userName === OWNER_ACCOUNT && desktopLogin.deviceSlot === 1 && desktopLogin.entitlementExpiresAt === FIXED_EXPIRY && desktopLogin.credentialProtection === "dpapi" && desktopLogin.serviceConfigured, loginSnapshot);

let credentialInspection: Record<string, unknown> = { inspected: false };
try {
  const text = readFileSync(credentialFile, "utf8");
  const parsed = JSON.parse(text) as any;
  credentialInspection = {
    inspected: true,
    bytes: Buffer.byteLength(text, "utf8"),
    schemaVersion: parsed?.schemaVersion ?? null,
    topLevelKeys: Object.keys(parsed ?? {}),
    deviceKeyProtected: typeof parsed?.deviceKey?.protected === "string" && parsed.deviceKey.protected.length > 0,
    refreshProtected: typeof parsed?.refresh?.protected === "string" && parsed.refresh.protected.length > 0,
    refreshUserNameMatches: parsed?.refresh?.userName === OWNER_ACCOUNT,
    containsPlaintextPassword: text.includes(ownerPassword),
    containsAccessTokenField: /access\s*token/iu.test(text),
  };
} catch (error) {
  credentialInspection = { inspected: false, error: error instanceof Error ? error.message : String(error) };
}
record("wp2-dpapi-credential-file", "WP2", "Refresh Token / deviceKey 仅以 DPAPI 保护形式落盘", "凭据文件含受保护 deviceKey 与受保护 refresh；不含明文口令；无 Access Token 字段", credentialInspection.inspected === true && credentialInspection.deviceKeyProtected === true && credentialInspection.refreshProtected === true && credentialInspection.containsPlaintextPassword === false && credentialInspection.containsAccessTokenField === false && credentialInspection.refreshUserNameMatches === true, credentialInspection);

// “退出并重新启动 Desktop”：由独立子进程只凭 DPAPI 落盘凭据恢复授权。
const restoreStarted = Date.now();
const restoreChild = Bun.spawn([bunPath, join(here, "u5l2RestoreChild.ts")], {
  cwd: repoRoot,
  env: { ...process.env, EV_U5L2_CRED_DIR: credentialDirectory, EV_U5L2_BASE_URL: BASE_URL },
  stdout: "pipe",
  stderr: "pipe",
});
const [restoreStdout, restoreStderr, restoreCode] = await Promise.all([
  new Response(restoreChild.stdout).text(),
  new Response(restoreChild.stderr).text(),
  restoreChild.exited,
]);
timings.desktopRestoreChildMs = Date.now() - restoreStarted;
let restoreResult: any = null;
try {
  restoreResult = JSON.parse(restoreStdout.trim().split(/\r?\n/u).pop() ?? "");
} catch {
  restoreResult = { parseError: true, stderr: restoreStderr.trim().slice(0, 300) };
}
record("wp2-desktop-restart-restore", "WP2", "Desktop 重启（新进程）后凭据读取与授权恢复", "子进程状态 AUTHORIZED/NONE、同一账号、deviceSlot=1", restoreCode === 0 && restoreResult?.state === "AUTHORIZED" && restoreResult?.reason === "NONE" && restoreResult?.userName === OWNER_ACCOUNT && restoreResult?.deviceSlot === 1 && restoreResult?.credentialProtection === "dpapi", {
  childExitCode: restoreCode,
  elapsedMs: timings.desktopRestoreChildMs,
  child: restoreResult,
});

// WP4：停止授权服务 → 受限；恢复服务 → 重新验证并恢复授权。
const stopResult = await manage("Stop");
timings.serverStopMs = stopResult.elapsedMs;
const stopOk = stopResult.code === 0 && stopResult.json?.result?.stopped === true;
record("wp4-server-stop", "WP4", "停止隔离 internal-test 授权服务", "生命周期脚本 Stop 成功", stopOk, {
  exitCode: stopResult.code,
  elapsedMs: stopResult.elapsedMs,
  stopped: stopResult.json?.result?.stopped ?? null,
});

const restrictedStarted = Date.now();
const restrictedDecision = await controller.confirmProtectedOperation();
timings.restrictedDetectionMs = Date.now() - restrictedStarted;
const restrictedSnapshot = pickSnapshot(controller.snapshot());
record("wp4-restricted-on-service-down", "WP4", "授权服务不可用时受保护操作在线确认失败并进入受限", "allowed=false、state=RESTRICTED、reason=NETWORK_UNAVAILABLE", restrictedDecision.allowed === false && restrictedDecision.state === "RESTRICTED" && restrictedDecision.reason === "NETWORK_UNAVAILABLE" && controller.snapshot().state === "RESTRICTED", {
  decision: restrictedDecision,
  snapshot: restrictedSnapshot,
  detectionMs: timings.restrictedDetectionMs,
});

// WP5 代表性入口分类（Desktop 网关授权门；真实 HTTP 路由级证据见 U4 自动化证据）。
const representativeRoutes: Array<{ method: string; path: string; label: string; expect: "read" | "protected" }> = [
  { method: "GET", path: "/api/project/get", label: "读取本地项目（只读浏览）", expect: "read" },
  { method: "GET", path: "/api/assets/list", label: "读取本地素材列表（只读浏览）", expect: "read" },
  { method: "GET", path: "/api/agent/list", label: "读取 Agent 会话列表（只读浏览）", expect: "read" },
  { method: "POST", path: "/api/project/save", label: "项目写入", expect: "protected" },
  { method: "POST", path: "/api/assets/save", label: "素材写入", expect: "protected" },
  { method: "POST", path: "/api/ai/media/generate", label: "媒体生成", expect: "protected" },
  { method: "POST", path: "/api/agent/create", label: "Agent 创作会话", expect: "protected" },
  { method: "POST", path: "/api/ffmpeg/execute", label: "FFmpeg 执行", expect: "protected" },
  { method: "POST", path: "/api/editing/render/start", label: "剪辑渲染", expect: "protected" },
];
const restrictedGate: Array<Record<string, unknown>> = [];
for (const route of representativeRoutes) {
  const rejection = await licenseGateRejection(controller, route.method, route.path);
  restrictedGate.push({
    method: route.method,
    path: route.path,
    label: route.label,
    expected: route.expect,
    allowed: rejection === null,
    rejection: rejection ? { status: rejection.code, errorCode: rejection.errorCode, state: rejection.state, reason: rejection.reason } : null,
  });
}
const readOnlyAllowed = restrictedGate.filter(entry => entry.expected === "read").every(entry => entry.allowed === true);
const protectedRejected = restrictedGate.filter(entry => entry.expected === "protected").every(entry => entry.allowed === false && (entry.rejection as any)?.errorCode === "LICENSE_RESTRICTED" && (entry.rejection as any)?.status === 403);
record("wp5-restricted-readonly-allowed", "WP5", "受限状态只读浏览仍放行（网关授权门）", "GET 项目/素材/Agent 列表放行", readOnlyAllowed, restrictedGate.filter(entry => entry.expected === "read"));
record("wp5-restricted-creative-rejected", "WP5", "受限状态项目/素材写入、媒体生成、Agent、FFmpeg、渲染全部拒绝", "全部 403 LICENSE_RESTRICTED 且 state=RESTRICTED", protectedRejected, restrictedGate.filter(entry => entry.expected === "protected"));

const restartResult = await manage("Start");
timings.serverRestartMs = restartResult.elapsedMs;
record("wp4-server-restart", "WP4", "重新启动隔离 internal-test 授权服务", "生命周期脚本 Start 成功且健康", restartResult.code === 0 && restartResult.json?.health === true, {
  exitCode: restartResult.code,
  elapsedMs: restartResult.elapsedMs,
  health: restartResult.json?.health ?? null,
  pid: restartResult.json?.record?.pid ?? null,
});

const recoveryStarted = Date.now();
let recoveredSnapshot = pickSnapshot(await controller.verifyNow());
let recoveryAttempts = 1;
while (recoveredSnapshot.state !== "AUTHORIZED" && recoveryAttempts < 3) {
  await Bun.sleep(500);
  recoveredSnapshot = pickSnapshot(await controller.verifyNow());
  recoveryAttempts++;
}
timings.authorizationRecoveryMs = Date.now() - recoveryStarted;
const recoveryDecision = await controller.confirmProtectedOperation();
record("wp4-recover-after-service-restart", "WP4", "服务恢复后客户端重新验证并恢复授权", "verifyNow 返回 AUTHORIZED/NONE 且受保护操作再次放行", recoveredSnapshot.state === "AUTHORIZED" && recoveredSnapshot.reason === "NONE" && recoveryDecision.allowed === true, {
  snapshot: recoveredSnapshot,
  attempts: recoveryAttempts,
  recoveryMs: timings.authorizationRecoveryMs,
  decision: recoveryDecision,
});

const afterRecoveryGate: Array<Record<string, unknown>> = [];
for (const route of representativeRoutes) {
  const rejection = await licenseGateRejection(controller, route.method, route.path);
  afterRecoveryGate.push({ method: route.method, path: route.path, expected: route.expect, allowed: rejection === null });
}
record("wp5-authorized-protected-allowed", "WP5", "授权恢复后受保护入口重新放行", "全部代表性入口 allowed=true", afterRecoveryGate.every(entry => entry.allowed === true), afterRecoveryGate);

controller.stop();
store.close();
rmSync(credentialDirectory, { recursive: true, force: true });
record("wp2-credential-directory-cleanup", "WP2", "隔离 DPAPI 凭据目录已清理", "临时凭据目录已删除", !existsSync(credentialDirectory), { removed: !existsSync(credentialDirectory) });

// ---------------------------------------------------------------------------
// 收尾：服务状态、释放设备槽位、负责人交接
// ---------------------------------------------------------------------------

const statusAfter = await manage("Status");
record("wp1-server-status-running", "WP1", "验收结束时隔离授权服务运行中且仅监听回环", "Status ok=true、loopbackOnly=true、health=true", statusAfter.code === 0 && statusAfter.json?.ok === true && statusAfter.json?.loopbackOnly === true && statusAfter.json?.health === true, {
  exitCode: statusAfter.code,
  ok: statusAfter.json?.ok ?? null,
  running: statusAfter.json?.running ?? null,
  health: statusAfter.json?.health ?? null,
  listenerAddresses: statusAfter.json?.listenerAddresses ?? null,
  loopbackOnly: statusAfter.json?.loopbackOnly ?? null,
  dataDirectory: statusAfter.json?.dataDirectory ?? null,
});

const revokedFinal = await revokeAllDevices(ownerUserId);
const devicesFinal = await adminDevices(ownerUserId);
record("wp3-owner-device-slots-free", "WP3", "交接前测试账号无占用设备，两个槽位留给负责人人工验收", "activeCount=0", devicesFinal.activeCount === 0, {
  revoked: revokedFinal,
  activeCount: devicesFinal.activeCount,
  maxDevices: devicesFinal.maxDevices,
});

// 负责人交接文件只写在隔离数据目录（仓库外，DACL 仅当前用户/SYSTEM/Administrators），不进入仓库、报告或日志。
const handoffPath = join(serverDataDir, "owner-handoff.json");
writeFileSync(handoffPath, `${JSON.stringify({
  schemaVersion: 1,
  task: "EVIDEO-V2-U5-L2-LOCAL-DESKTOP-ACCEPTANCE",
  generatedAt: new Date().toISOString(),
  licenseServiceUrl: BASE_URL,
  environment: "internal-test",
  serverDataDirectory: serverDataDir,
  tenantName: TENANT_NAME,
  ownerAccount: {
    userName: OWNER_ACCOUNT,
    password: ownerPassword,
    entitlementExpiresAt: FIXED_EXPIRY,
    entitlementExpiresAtIso: FIXED_EXPIRY_ISO,
  },
  note: "合成测试账号；仅用于本机回环人工验收。口令只保存在本隔离文件，不在仓库、报告或日志中。",
}, null, 2)}\n`, "utf8");

const failed = steps.filter(step => !step.pass);
const results = {
  generatedAt: new Date().toISOString(),
  task: "EVIDEO-V2-U5-L2-LOCAL-DESKTOP-ACCEPTANCE",
  baseUrl: BASE_URL,
  serverDataDirectory: serverDataDir,
  tenantName: TENANT_NAME,
  ownerAccount: OWNER_ACCOUNT,
  fixedEntitlementExpiresAt: FIXED_EXPIRY,
  fixedEntitlementExpiresAtIso: FIXED_EXPIRY_ISO,
  summary: { total: steps.length, passed: steps.length - failed.length, failed: failed.length, failedIds: failed.map(step => step.id) },
  timings,
  steps,
  desktop: {
    transitions: desktopTransitions,
    credentialInspection,
    restoreChild: restoreResult,
    restrictedDecision,
    restrictedSnapshot,
    recoveredSnapshot,
    recoveryDecision,
  },
  gateMatrix: { restricted: restrictedGate, afterRecovery: afterRecoveryGate },
  handoffFileWritten: true,
};
writeFileSync(join(outputDir, "live-acceptance-results.json"), `${JSON.stringify(results, null, 2)}\n`, "utf8");
console.log(`U5L2_LIVE_ACCEPTANCE=${JSON.stringify(results.summary)}`);
process.exit(failed.length === 0 ? 0 : 1);
