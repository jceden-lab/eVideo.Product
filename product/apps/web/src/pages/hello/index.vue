<template>
  <main class="hello" :class="{ configuring: !multiTenantEnabled && view !== 'welcome' }">
    <div class="pageLanguage"><languageSelect popover /></div>
    <section class="welcomePanel" aria-labelledby="welcomeTitle">
      <div v-if="windowsInternalAlpha" class="welcomeContent localWelcome">
        <h1 id="welcomeTitle">欢迎来到 {{ productName }}</h1>
        <el-button class="startButton" type="primary" :loading="saving" @click="completeSetup">开始使用</el-button>
        <p class="boundaryNote">AI 创作生成的内容保存在当前项目中，与画布内容分别独立保存，目前不会自动同步。</p>
      </div>
      <div v-else-if="!multiTenantEnabled && view !== 'welcome'" class="providerContent">
        <header class="providerHeader">
          <el-button text :icon="IconArrowLeft" :disabled="saving" @click="view = 'welcome'">返回</el-button>
          <h1 id="welcomeTitle">配置第三方模型</h1>
        </header>
        <div class="providerBody">
          <languageModel />
        </div>
        <el-button
          type="primary"
          :loading="saving"
          :disabled="!customProviders.some((provider) => provider.models.length)"
          @click="completeSetup">
          开始使用
        </el-button>
      </div>
      <div v-else class="welcomeContent">
        <h1 id="welcomeTitle">快速开始</h1>
        <p class="description">登录 Toonflow 即可免配置快速开始，直接开启创作。</p>
        <accountPanel v-if="!loggedIn" class="accountContent" @loggedIn="startWithAccount" />
        <el-button v-else class="startButton" type="primary" :loading="saving" @click="completeSetup">开始使用</el-button>
        <div class="secondaryActions">
          <template v-if="!multiTenantEnabled">
            <el-button class="secondaryButton" round :disabled="saving" @click="view = 'custom'">
              <icon-key class="buttonIcon" />
              配置第三方模型
            </el-button>
            <span class="separator">或</span>
          </template>
          <el-button class="secondaryButton" round :loading="saving" @click="completeSetup">稍后配置</el-button>
        </div>
      </div>

      <footer class="pageFooter">
        <el-button v-if="!windowsInternalAlpha" class="deviceLink" size="small" :icon="IconDevices" @click="mobileConnectVisible = true">{{ mobileConnectionLabel }}</el-button>
        <p v-if="!windowsInternalAlpha">eVideo · 本地创作</p>
      </footer>
    </section>
    <div class="artPanel" :class="{ localArt: windowsInternalAlpha }" aria-hidden="true">
      <template v-if="windowsInternalAlpha">
        <img class="welcomeFrame" :src="frame" alt="" />
      </template>
      <bg v-else class="artBg" />
      <div class="artBrand">
        <span class="artLogo" v-html="logoSvg" />
        <span class="artName">eVideo</span>
      </div>
    </div>
    <mobileConnect v-model="mobileConnectVisible" />
  </main>
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { IconArrowLeft, IconDevices } from "@tabler/icons-vue";
import { customProviders, multiTenantEnabled, toonflowAccountToken } from "@/stores/settings";
import { useHelloStore } from "@/stores/hello";
import anonymousData from "@/lib/anonymousData";
import logoSvg from "@toonflow/assets/evideoLogo.svg?raw";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import frame from "@toonflow/assets/paperBoatFrame.svg";
import bg from "./bg.vue";
import languageSelect from "@/components/languageSelect.vue";
import { mobileConnectionLabel } from "@/lib/mobile";
import { productDisplayName } from "@/lib/productIdentity";

const accountPanel = defineAsyncComponent(() => import("@/components/settings/panels/account/index.vue"));
const languageModel = defineAsyncComponent(() => import("@/components/settings/panels/languageModel/index.vue"));
const mobileConnect = defineAsyncComponent(() => import("@/components/mobileConnect.vue"));
const mobileConnectVisible = ref(false);
const view = ref<"welcome" | "custom">("welcome");
const loggedIn = ref(!!toonflowAccountToken.value);
const saving = ref(false);
const router = useRouter();
const productName = productDisplayName();
const hello = useHelloStore();

function startWithAccount() {
  loggedIn.value = true;
  void completeSetup();
}

async function completeSetup() {
  if (saving.value) return;
  saving.value = true;
  try {
    await hello.complete();
    if (!windowsInternalAlpha) anonymousData.track(view.value === "custom" || toonflowAccountToken.value ? "onboarding.complete" : "onboarding.skip");
    await router.replace("/home");
  } catch {
    ElMessage.error("保存引导状态失败，请重试");
  } finally {
    saving.value = false;
  }
}
</script>

<style lang="scss" scoped>
 .hello .artPanel.localArt {
  background: #1d2222;
  .welcomeFrame { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 54% center; }
  &::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, #111918ed, transparent 45%, transparent 75%, #15212088); }
  .frameCaption { position: absolute; z-index: 1; bottom: 7%; left: 8%; color: #fff6df; display: grid; gap: 8px; small, span { font: .72rem Consolas, 'Microsoft YaHei', sans-serif; letter-spacing: .12em; } strong { font: 600 clamp(2.5rem,5vw,4rem) SimSun,serif; } }
}
.hello .welcomePanel .localWelcome {
  .welcomeLabel { font: .74rem Consolas, 'Microsoft YaHei', sans-serif; letter-spacing: .15em; color: var(--el-text-color-secondary); }
  h1 { text-align: start; margin-top: 12px; }
  .description { text-align: start; max-width: 29em; }
  .boundaryNote { margin: 18px 0 0; text-align: start; color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.7; }
}
.hello {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100svh;
  padding: 8px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font-family: "Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;

  .pageLanguage {
    position: fixed;
    top: 16px;
    inset-inline-end: calc(50% + 8px);
    z-index: 2;
    max-width: calc(50% - 24px);
  }

  .welcomePanel {
    display: grid;
    grid-template-rows: 1fr auto;
    gap: 32px;
    min-width: 0;
    min-height: 544px;
    padding: 48px clamp(24px, 4.4vw, 64px);

    .providerContent {
      grid-row: 1;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      gap: 24px;
      min-width: 0;
      min-height: 0;
      overflow: hidden;

      .providerHeader {
        h1 {
          margin: 16px 0 0;
          font-size: 28px;
          font-weight: 650;
        }
      }

      .providerBody {
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 2px;
      }
    }

    .welcomeContent {
      grid-row: 1;
      align-self: center;
      justify-self: center;
      width: 100%;
      max-width: 420px;

      h1 {
        margin: 0 0 12px;
        font-size: clamp(32px, 3.4vw, 40px);
        font-weight: 650;
        line-height: 1.35;
        letter-spacing: -0.8px;
        text-align: center;
      }

      .description {
        margin: 0 0 24px;
        color: var(--el-text-color-secondary);
        font-size: 14px;
        line-height: 1.8;
        text-align: center;
      }

      .accountContent {
        padding: 0;

        :deep(.authHeader) {
          display: block;

          .authLogo, .authInfo {
            display: none;
          }

          .authTabs {
            width: 100%;
          }
        }
      }

      .startButton {
        width: 100%;
        min-height: 42px;
      }

      .buttonIcon {
        width: 18px;
        height: 18px;
        margin-inline-end: 8px;
      }

      .secondaryActions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin-top: 20px;

        .separator {
          color: var(--el-text-color-secondary);
          font-size: 13px;
        }

        .secondaryButton {
          height: auto;
          min-height: 36px;
          margin: 0;
          padding: 8px 16px;
          white-space: normal;
          font-size: 13px;
        }
      }
    }

    .pageFooter {
      grid-row: 2;
      align-self: end;
      color: var(--el-text-color-secondary);
      font-size: 12px;

      .deviceLink {
        margin: 0;
        padding: 6px 10px;
        color: var(--el-text-color-secondary);

        &:hover {
          color: var(--el-color-primary);
        }
      }

      p {
        margin: 10px 0 0;
        line-height: 1.6;
      }
    }
  }

  &.configuring {
    height: 100dvh;
    min-height: 0;
    overflow: hidden;

    .welcomePanel {
      grid-template-rows: minmax(0, 1fr) auto;
      gap: 24px;
      min-height: 0;

      .pageFooter {
        grid-row: 2;
      }
    }
  }

  .artPanel {
    position: relative;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    padding: 28px;
    border-radius: calc(var(--ui-radius) * 1.125);
    overflow: hidden;
    background: radial-gradient(ellipse at 76% 82%, #f3dcb1 0%, transparent 46%), radial-gradient(ellipse at 25% 52%, #667ab5 0%, transparent 52%),
      radial-gradient(ellipse at 90% 18%, #369889 0%, transparent 48%), linear-gradient(145deg, #123f38, #467f72 48%, #a8c9ad);

    .artBg {
      z-index: 0;
    }

    .artBrand {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 12px;
      color: #fff;

      .artLogo {
        width: 44px;
        height: 44px;
        line-height: 0;

        :deep(svg) {
          display: block;
          width: 100%;
          height: 100%;
        }

        :deep(path) {
          fill: #fff;
        }
      }

      .artName {
        font-size: 30px;
        font-weight: 600;
        letter-spacing: 0.4px;
      }
    }
  }

  @media (max-width: 700px) {
    grid-template-columns: 1fr;

    .pageLanguage {
      inset-inline-end: 16px;
      max-width: calc(100% - 32px);
    }

    .welcomePanel {
      padding: 32px 20px;
    }

    .artPanel {
      display: none;
    }
  }
}
</style>
