/**
 * EVIDEO-V2-U5-L2 本机回环验收：Desktop 凭据“重启后恢复”检查（独立子进程）。
 *
 * 只读取隔离凭据目录中的 DPAPI 凭据并调用回环 127.0.0.1:8092 的隔离 internal-test 授权服务；
 * 不打印、不落盘任何访问令牌、刷新令牌、口令或 DPAPI 密文。
 * 进程身份等价于“退出并重新启动 Desktop”：内存中的 Access Token 已全部丢失，只能靠 DPAPI 落盘的
 * deviceKey + Refresh Token 重新向授权服务确认。
 */
import { createLicenseController } from "../../../../toonflow/apps/desktop/src/license/licenseController.ts";
import { createLicenseCredentialStore, createWindowsDpapiProtector } from "../../../../toonflow/apps/desktop/src/license/licenseCredentialStore.ts";

const credentialDirectory = process.env.EV_U5L2_CRED_DIR ?? "";
const baseUrl = process.env.EV_U5L2_BASE_URL ?? "";
if (!credentialDirectory || !baseUrl) {
  console.error("缺少 EV_U5L2_CRED_DIR 或 EV_U5L2_BASE_URL");
  process.exit(2);
}

const startedAt = Date.now();
const events: string[] = [];
const protector = createWindowsDpapiProtector();
const store = createLicenseCredentialStore({ directory: credentialDirectory, protector });
const controller = createLicenseController({
  config: {
    baseUrl,
    source: "environment",
    verifyIntervalMs: 300_000,
    refreshAheadMs: 60_000,
    requestTimeoutMs: 15_000,
  },
  store,
  deviceName: "U5-L2 自动化回环验证（重启恢复子进程）",
  platform: "win32-x64",
  onLog: event => {
    events.push(event);
  },
});

controller.start();
const deadline = Date.now() + 20_000;
let snapshot = controller.snapshot();
while (Date.now() < deadline) {
  snapshot = controller.snapshot();
  if (snapshot.state === "AUTHORIZED") break;
  if (snapshot.state === "RESTRICTED") break;
  // restore() 开始时会记录 AUTHENTICATING/RESTORING 迁移；没有任何迁移且已等待足够时间 → 无可用凭据。
  if (snapshot.state === "UNAUTHENTICATED" && events.length === 0 && Date.now() - startedAt > 2_500) break;
  await Bun.sleep(100);
}

const result = {
  processId: process.pid,
  elapsedMs: Date.now() - startedAt,
  state: snapshot.state,
  reason: snapshot.reason,
  userName: snapshot.userName,
  deviceSlot: snapshot.deviceSlot,
  entitlementExpiresAt: snapshot.entitlementExpiresAt,
  credentialProtection: snapshot.credentialProtection,
  serviceConfigured: snapshot.serviceConfigured,
  verified: snapshot.verifiedAt !== null,
  transitions: events,
};

controller.stop();
store.close();
console.log(JSON.stringify(result));
