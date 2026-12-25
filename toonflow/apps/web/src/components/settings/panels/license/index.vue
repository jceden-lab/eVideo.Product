<template>
  <section class="licensePanel" aria-label="账号与授权">
    <div class="statusRow">
      <span class="statusTag" :class="stateTone">{{ stateLabel }}</span>
      <span v-if="snapshot?.userName" class="accountName">{{ snapshot.userName }}</span>
    </div>
    <p class="statusMessage" role="status">{{ statusMessage }}</p>

    <dl class="licenseFacts">
      <div><dt>当前账号</dt><dd>{{ snapshot?.userName || "未登录" }}</dd></div>
      <div><dt>授权状态</dt><dd>{{ stateLabel }}</dd></div>
      <div><dt>授权到期</dt><dd>{{ formatTime(snapshot?.entitlementExpiresAt) }}</dd></div>
      <div><dt>本次会话有效期至</dt><dd>{{ formatTime(snapshot?.sessionExpiresAt) }}</dd></div>
      <div><dt>本机设备槽位</dt><dd>{{ snapshot?.deviceSlot ? `第 ${snapshot.deviceSlot} 台` : "未占用" }}</dd></div>
      <div><dt>最近一次验证</dt><dd>{{ formatTime(snapshot?.verifiedAt) }}</dd></div>
    </dl>

    <p v-if="snapshot && !snapshot.serviceConfigured" class="panelWarning" role="alert">
      尚未配置授权服务，请联系管理员。未配置时无法登录，也不能进行创作。
    </p>
    <p v-else-if="snapshot?.credentialProtection === 'unavailable'" class="panelWarning" role="alert">
      本机无法安全保存登录凭据，已拒绝登录。请确认使用受支持的 Windows 账户环境。
    </p>
    <p v-if="licenseActionError" class="panelError" role="alert">{{ licenseActionError }}</p>

    <div class="licenseActions">
      <el-button v-if="snapshot?.state === 'UNAUTHENTICATED'" type="primary" @click="openLicenseLogin">登录</el-button>
      <el-button v-if="snapshot?.state === 'RESTRICTED'" type="primary" @click="openLicenseLogin">重新登录</el-button>
      <el-button :loading="busy" :disabled="busy || !snapshot || snapshot.state === 'UNAUTHENTICATED'" @click="licenseVerify">重新验证</el-button>
      <el-button :loading="snapshot?.state === 'LOGGING_OUT'" :disabled="busy || !canLogout" @click="logout">退出登录</el-button>
      <el-button v-if="snapshot?.state === 'RESTRICTED' && snapshot.reason === 'CREDENTIAL_STORE_CORRUPT'" type="danger" plain @click="resetCredentials">重置本机授权凭据</el-button>
    </div>
    <p class="licenseFootnote">退出登录或切换账号不会删除、移动或重置本机的项目和素材。Access Token 只保存在本次运行的进程内存中，Refresh Token 由 Windows 用户级 DPAPI 保护。</p>

    <section class="devices" aria-label="本机设备">
      <header>
        <h3>本账号已激活设备</h3>
        <el-button size="small" :disabled="!canLogout" @click="loadDevices">刷新</el-button>
      </header>
      <p v-if="licenseDevicesError" class="panelError" role="alert">{{ licenseDevicesError }}</p>
      <p v-else-if="!licenseDevices" class="devicesEmpty">登录后可查看本账号已激活的设备。</p>
      <template v-else>
        <p class="devicesSummary">已激活 {{ licenseDevices.activeCount }} / {{ licenseDevices.maxDevices }} 台。</p>
        <ul>
          <li v-for="device in licenseDevices.devices" :key="device.id">
            <span class="deviceName">{{ device.name || "未命名设备" }}</span>
            <span class="deviceMeta">{{ device.status === "active" ? `槽位 ${device.slot ?? "-"}` : "已撤销" }}{{ device.current ? " · 本机" : "" }}</span>
            <el-button v-if="device.status === 'active' && !device.current" size="small" plain @click="revoke(device.id, device.name)">撤销</el-button>
          </li>
        </ul>
      </template>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { translate } from "@toonflow/i18n/vue";
import { productDisplayName } from "@/lib/productIdentity";
import {
  licenseActionError,
  licenseDevices,
  licenseDevicesError,
  licenseLoadDevices,
  licenseLogout,
  licenseResetCredentials,
  licenseRevokeDevice,
  licenseSnapshot,
  licenseVerify,
  openLicenseLogin,
} from "@/stores/license";

const snapshot = licenseSnapshot;
const productName = productDisplayName();
const busy = computed(() => snapshot.value?.state === "AUTHENTICATING" || snapshot.value?.state === "LOGGING_OUT");
const canLogout = computed(() => !!snapshot.value && snapshot.value.state !== "UNAUTHENTICATED");
const stateLabel = computed(() => {
  switch (snapshot.value?.state) {
    case "AUTHORIZED": return translate("已授权");
    case "RESTRICTED": return translate("受限");
    case "AUTHENTICATING": return translate("正在登录");
    case "LOGGING_OUT": return translate("正在退出");
    default: return translate("未登录");
  }
});
const stateTone = computed(() => {
  switch (snapshot.value?.state) {
    case "AUTHORIZED": return "ok";
    case "RESTRICTED": return "warn";
    case "AUTHENTICATING":
    case "LOGGING_OUT": return "pending";
    default: return "idle";
  }
});
const statusMessage = computed(() => {
  const current = snapshot.value;
  if (!current) return translate("尚未登录 {0} 账号。", [productName]);
  if (current.state === "AUTHORIZED") return translate("授权验证成功，可以正常创作。");
  return current.message || translate("尚未登录 {0} 账号。", [productName]);
});

function formatTime(value: number | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function logout() {
  try {
    await ElMessageBox.confirm("退出登录不会删除本机项目和素材。确定退出当前账号吗？", "退出登录", {
      confirmButtonText: "退出登录",
      cancelButtonText: "取消",
      type: "warning",
    });
  } catch {
    return;
  }
  await licenseLogout();
}

async function resetCredentials() {
  try {
    await ElMessageBox.confirm("重置会清除本机保存的授权凭据，下次登录将重新激活本机设备。本机项目和素材不受影响。", "重置本机授权凭据", {
      confirmButtonText: "重置",
      cancelButtonText: "取消",
      type: "warning",
    });
  } catch {
    return;
  }
  await licenseResetCredentials();
  ElMessage.success("本机授权凭据已重置，请重新登录。");
}

async function revoke(deviceId: string, name: string) {
  try {
    await ElMessageBox.confirm(`撤销后该设备需要重新登录才能使用，确定撤销“${name || "未命名设备"}”吗？`, "撤销设备", {
      confirmButtonText: "撤销",
      cancelButtonText: "取消",
      type: "warning",
    });
  } catch {
    return;
  }
  await licenseRevokeDevice(deviceId);
}

function loadDevices() {
  if (canLogout.value) void licenseLoadDevices();
}

watch(() => snapshot.value?.state, state => {
  if (state === "AUTHORIZED") void licenseLoadDevices();
  if (state === "UNAUTHENTICATED") licenseDevices.value = null;
});

onMounted(() => {
  if (snapshot.value?.state === "AUTHORIZED") void licenseLoadDevices();
});
</script>

<style scoped lang="scss">
.licensePanel {
  display: grid;
  gap: 14px;
  font-size: 0.88rem;
  color: var(--el-text-color-regular);
}
.statusRow {
  display: flex;
  align-items: center;
  gap: 10px;
}
.statusTag {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.78rem;
  border: 1px solid var(--el-border-color);
  &.ok { color: var(--el-color-success); border-color: var(--el-color-success-light-5); }
  &.warn { color: var(--el-color-warning); border-color: var(--el-color-warning-light-5); }
  &.pending { color: var(--el-color-primary); border-color: var(--el-color-primary-light-5); }
  &.idle { color: var(--el-text-color-secondary); }
}
.accountName {
  font-weight: 650;
  color: var(--el-text-color-primary);
}
.statusMessage {
  margin: 0;
  line-height: 1.6;
}
.licenseFacts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px 18px;
  margin: 0;
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);
  > div { display: grid; gap: 3px; }
  dt { color: var(--el-text-color-secondary); font-size: 0.78rem; }
  dd { margin: 0; color: var(--el-text-color-primary); }
}
.panelWarning {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--el-color-warning-light-5);
  border-radius: var(--el-border-radius-base);
  line-height: 1.6;
}
.panelError {
  margin: 0;
  color: var(--el-color-danger);
  line-height: 1.6;
}
.licenseActions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.licenseFootnote {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 0.8rem;
  line-height: 1.6;
}
.devices {
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    h3 { margin: 0; font-size: 0.9rem; color: var(--el-text-color-primary); }
  }
  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
    li { display: flex; align-items: center; gap: 10px; }
    .deviceName { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--el-text-color-primary); }
    .deviceMeta { color: var(--el-text-color-secondary); font-size: 0.8rem; }
  }
  .devicesSummary, .devicesEmpty { margin: 0 0 8px; color: var(--el-text-color-secondary); font-size: 0.8rem; }
}
</style>
