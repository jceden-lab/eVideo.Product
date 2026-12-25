<template>
  <div v-if="notice" class="licenseNotice" :class="notice.tone" role="status" aria-live="polite">
    <div class="licenseNoticeText">
      <strong>{{ notice.title }}</strong>
      <span>{{ notice.detail }}</span>
    </div>
    <div class="licenseNoticeActions">
      <el-button v-if="notice.canVerify" size="small" :loading="busy" :disabled="busy" @click="licenseVerify">重试验证</el-button>
      <el-button v-if="notice.canLogin" size="small" type="primary" :disabled="busy" @click="openLicenseLogin">{{ notice.loginLabel }}</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { licenseAvailable, type LicenseSnapshot } from "@/lib/license";
import { productDisplayName } from "@/lib/productIdentity";
import { licenseBusy, licenseLoginVisible, licenseSnapshot, licenseVerify, openLicenseLogin } from "@/stores/license";

const busy = licenseBusy;
const productName = productDisplayName();

const notice = computed<{ tone: "warning" | "info"; title: string; detail: string; canVerify: boolean; canLogin: boolean; loginLabel: string } | null>(() => {
  if (!licenseAvailable) return null;
  const snapshot: LicenseSnapshot | null = licenseSnapshot.value;
  if (!snapshot || licenseLoginVisible.value) return null;
  if (snapshot.state === "RESTRICTED") {
    return {
      tone: "warning",
      title: translate("当前处于受限状态"),
      detail: `${snapshot.message} ${translate("受限期间可以浏览本地作品，暂不能修改项目、生成、渲染或使用 AI 创作。")}`,
      canVerify: true,
      canLogin: true,
      loginLabel: translate("重新登录"),
    };
  }
  if (snapshot.state === "UNAUTHENTICATED" && snapshot.reason !== "SIGNED_OUT") {
    return {
      tone: "info",
      title: translate("尚未登录"),
      detail: translate("登录 {0} 账号后才能开始创作；未登录时只能浏览本地作品。", [productName]),
      canVerify: false,
      canLogin: true,
      loginLabel: translate("登录"),
    };
  }
  return null;
});
</script>

<style scoped lang="scss">
.licenseNotice {
  position: fixed;
  inset-block-start: 40px;
  inset-inline-start: 50%;
  transform: translateX(-50%);
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 16px;
  max-width: min(880px, calc(100vw - 32px));
  padding: 10px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color-overlay);
  box-shadow: var(--el-box-shadow-light);
  color: var(--el-text-color-primary);
  font-size: 0.82rem;
  line-height: 1.6;
  &.warning {
    border-color: var(--el-color-warning-light-5);
  }
  .licenseNoticeText {
    display: grid;
    gap: 2px;
    min-width: 0;
    strong {
      font-weight: 650;
    }
    span {
      color: var(--el-text-color-regular);
    }
  }
  .licenseNoticeActions {
    display: flex;
    flex: none;
    gap: 8px;
  }
}
</style>
