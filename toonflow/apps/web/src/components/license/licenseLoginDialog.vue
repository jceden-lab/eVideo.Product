<template>
  <el-dialog
    v-model="visible"
    width="min(420px, 92vw)"
    alignCenter
    appendToBody
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    class="licenseDialog"
    @closed="onClosed">
    <template #header>
      <h2 class="licenseTitle">登录 {{ productName }} 账号</h2>
    </template>
    <form class="licenseForm" @submit.prevent="submit">
      <p class="licenseHint">{{ hint }}</p>
      <label class="licenseField">
        <span>账号</span>
        <input v-model="userName" name="licenseUserName" type="text" autocomplete="username" spellcheck="false" :disabled="busy" />
      </label>
      <label class="licenseField">
        <span>密码</span>
        <input v-model="password" name="licensePassword" type="password" autocomplete="current-password" :disabled="busy" />
      </label>
      <p v-if="errorText" class="licenseError" role="alert">{{ errorText }}</p>
      <div class="licenseActions">
        <el-button :disabled="busy" @click="dismiss">稍后登录（仅浏览）</el-button>
        <el-button type="primary" native-type="submit" :loading="busy" :disabled="!canSubmit">登录</el-button>
      </div>
      <p class="licenseFootnote">账号由管理员创建。登录后需要联网完成授权验证，验证失败时只能浏览本地作品。</p>
    </form>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { dismissLicenseLogin, licenseActionError, licenseLogin, licenseLoginVisible, licenseSnapshot } from "@/stores/license";
import { productDisplayName } from "@/lib/productIdentity";

const userName = ref("");
const password = ref("");
const localError = ref("");
const productName = productDisplayName();

const visible = computed({
  get: () => licenseLoginVisible.value,
  set: value => {
    if (!value) dismissLicenseLogin();
    else licenseLoginVisible.value = true;
  },
});
const busy = computed(() => licenseSnapshot.value?.state === "AUTHENTICATING");
const canSubmit = computed(() => !busy.value && userName.value.trim().length > 0 && password.value.length > 0);
const hint = computed(() => {
  const snapshot = licenseSnapshot.value;
  if (snapshot?.state === "UNAUTHENTICATED" && snapshot.reason === "SESSION_INVALID") return translate("登录已失效，请重新登录。");
  if (snapshot?.state === "RESTRICTED") return translate("当前授权不可用，请重新登录以恢复创作。");
  return translate("请使用管理员分配的账号登录。");
});
const errorText = computed(() => {
  if (localError.value) return localError.value;
  if (licenseActionError.value) return licenseActionError.value;
  const snapshot = licenseSnapshot.value;
  if (snapshot && snapshot.state === "UNAUTHENTICATED" && !["NOT_AUTHENTICATED", "SIGNED_OUT", "NONE", "AUTHENTICATING"].includes(snapshot.reason)) {
    return snapshot.message;
  }
  return "";
});

watch([userName, password], () => {
  localError.value = "";
});

async function submit() {
  if (!canSubmit.value) {
    localError.value = translate("请输入账号和密码。");
    return;
  }
  const name = userName.value.trim();
  const secret = password.value;
  await licenseLogin(name, secret);
  password.value = "";
}

function dismiss() {
  password.value = "";
  dismissLicenseLogin();
}

function onClosed() {
  password.value = "";
}
</script>

<style scoped lang="scss">
.licenseTitle {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 650;
}
.licenseForm {
  display: grid;
  gap: 14px;
}
.licenseHint {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 0.85rem;
  line-height: 1.6;
}
.licenseField {
  display: grid;
  gap: 6px;
  font-size: 0.85rem;
  color: var(--el-text-color-regular);
  input {
    height: 36px;
    padding: 0 10px;
    border: 1px solid var(--el-border-color);
    border-radius: 7px;
    background: var(--el-bg-color);
    color: var(--el-text-color-primary);
    font: inherit;
    font-size: 0.9rem;
    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: -1px;
    }
    &:disabled {
      opacity: 0.6;
    }
  }
}
.licenseError {
  margin: 0;
  color: var(--el-color-danger);
  font-size: 0.85rem;
  line-height: 1.6;
}
.licenseActions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.licenseFootnote {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 0.78rem;
  line-height: 1.6;
}
</style>
