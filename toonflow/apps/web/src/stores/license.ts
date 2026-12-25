import { computed, ref, shallowRef, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import {
  licenseAvailable,
  licenseBridge,
  type LicenseDeviceList,
  type LicenseDeviceResult,
  type LicenseRevokeResult,
  type LicenseSnapshot,
} from "@/lib/license";

// Desktop 授权状态（只读快照）。所有状态都由主进程推送或返回，页面不保存也不推断授权结果。
export const licenseSnapshot = shallowRef<LicenseSnapshot | null>(null);
export const licenseLoginVisible = ref(false);
export const licenseActionError = ref("");
export const licenseDevices = shallowRef<LicenseDeviceList | null>(null);
export const licenseDevicesError = ref("");
export const licenseAvailableState = licenseAvailable;
export const licenseVerifyPending = ref(false);

let initialized = false;
let dismissed = false;

function apply(value: unknown) {
  if (!value || typeof value !== "object") return;
  const next = value as LicenseSnapshot;
  if (typeof next.state !== "string") return;
  licenseSnapshot.value = next;
}

export const licenseState = computed(() => licenseSnapshot.value?.state ?? "UNAUTHENTICATED");
export const licenseAuthorized = computed(() => licenseSnapshot.value?.state === "AUTHORIZED");
export const licenseRestricted = computed(() => licenseSnapshot.value?.state === "RESTRICTED");
export const licenseBusy = computed(() => licenseSnapshot.value?.state === "AUTHENTICATING" || licenseSnapshot.value?.state === "LOGGING_OUT" || licenseVerifyPending.value);

watch(licenseSnapshot, snapshot => {
  if (!snapshot) return;
  if (snapshot.state === "AUTHORIZED") {
    licenseLoginVisible.value = false;
    licenseActionError.value = "";
    dismissed = false;
  } else if (snapshot.state === "UNAUTHENTICATED" && snapshot.reason !== "SIGNED_OUT" && !dismissed) {
    licenseLoginVisible.value = true;
  }
});

export async function initializeLicense() {
  if (!licenseBridge || initialized) return;
  initialized = true;
  window.addEventListener("evideo:licenseState", event => apply((event as CustomEvent<unknown>).detail));
  // WebView 的网络恢复事件只负责重新向主进程/中央服务确认，绝不直接放行授权。
  window.addEventListener("online", () => {
    if (licenseSnapshot.value?.state === "RESTRICTED" && licenseSnapshot.value.reason === "NETWORK_UNAVAILABLE") void licenseVerify();
  });
  await refreshLicense();
}

export async function refreshLicense() {
  if (!licenseBridge) return;
  try {
    apply(await licenseBridge.request("state"));
  } catch {
    /* 主进程尚未就绪时保持空快照，后续状态推送会补齐。 */
  }
}

export function openLicenseLogin() {
  licenseActionError.value = "";
  dismissed = false;
  licenseLoginVisible.value = true;
}

export function dismissLicenseLogin() {
  dismissed = true;
  licenseLoginVisible.value = false;
}

export async function licenseLogin(userName: string, password: string) {
  if (!licenseBridge) return;
  licenseActionError.value = "";
  try {
    apply(await licenseBridge.request("login", { userName, password }));
  } catch (error) {
    licenseActionError.value = error instanceof Error ? error.message : translate("登录失败，请稍后重试。");
  }
}

export async function licenseLogout() {
  if (!licenseBridge) return;
  licenseActionError.value = "";
  try {
    apply(await licenseBridge.request("logout"));
    licenseDevices.value = null;
  } catch (error) {
    licenseActionError.value = error instanceof Error ? error.message : translate("退出登录失败，请稍后重试。");
  }
}

export async function licenseVerify() {
  if (!licenseBridge) return;
  if (licenseVerifyPending.value) return;
  licenseVerifyPending.value = true;
  licenseActionError.value = "";
  try {
    apply(await licenseBridge.request("verify"));
  } catch (error) {
    licenseActionError.value = error instanceof Error ? error.message : translate("重新验证失败，请稍后重试。");
  } finally {
    licenseVerifyPending.value = false;
  }
}

export async function licenseResetCredentials() {
  if (!licenseBridge) return;
  licenseActionError.value = "";
  try {
    apply(await licenseBridge.request("resetCredentials"));
    licenseDevices.value = null;
  } catch (error) {
    licenseActionError.value = error instanceof Error ? error.message : translate("重置本机授权凭据失败，请稍后重试。");
  }
}

export async function licenseLoadDevices() {
  if (!licenseBridge) return;
  licenseDevicesError.value = "";
  try {
    const result = await licenseBridge.request("devices") as LicenseDeviceResult;
    if (result.ok) licenseDevices.value = result.value;
    else {
      licenseDevices.value = null;
      licenseDevicesError.value = result.message;
    }
  } catch (error) {
    licenseDevices.value = null;
      licenseDevicesError.value = error instanceof Error ? error.message : translate("无法读取设备列表。");
  }
}

export async function licenseRevokeDevice(deviceId: string) {
  if (!licenseBridge) return;
  licenseDevicesError.value = "";
  try {
    const result = await licenseBridge.request("revokeDevice", { deviceId }) as LicenseRevokeResult;
    if (!result.ok) licenseDevicesError.value = result.message;
    await licenseLoadDevices();
  } catch (error) {
      licenseDevicesError.value = error instanceof Error ? error.message : translate("无法撤销该设备。");
  }
}
