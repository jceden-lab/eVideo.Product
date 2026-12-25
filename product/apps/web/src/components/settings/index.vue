<template>
  <el-dialog v-model="visible" title="设置" width="min(1080px, calc(100vw - 32px))" alignCenter appendToBody>
    <div class="settings" :class="{ localPreferences: windowsInternalAlpha }">
      <aside class="sidebar" aria-label="设置分类">
        <template v-for="item in settingsPanels" :key="item.id">
          <h3 v-if="item.groupLabel" class="settingsGroupLabel">{{ item.groupLabel }}</h3>
          <button
            class="settingsItem"
            type="button"
            :aria-label="item.id === 'about' && hasDesktopUpdate ? `${item.label}，有新版本可用` : item.label"
            :aria-pressed="activePanel.id === item.id"
            @click="activePanel = item">
            <el-badge class="panelIcon" isDot :hidden="item.id !== 'about' || !hasDesktopUpdate">
              <component :is="item.icon" :size="18" aria-hidden="true" />
            </el-badge>
            <span>{{ item.label }}</span>
          </button>
        </template>
      </aside>
      <section class="content" :aria-label="activePanel.label" tabindex="0">
        <h2 class="panelTitle">{{ activePanel.label }}</h2>
        <p v-if="windowsInternalAlpha && settingsSaveIssue" class="saveWarning" role="status"><strong>本机设置尚未保存。</strong> {{ settingsSaveIssue === 'conflict' ? '其他窗口已修改设置，请重新打开应用核对磁盘记录。' : '屏幕显示的是本窗口的值。请检查本机连接或写入权限，重新打开应用可核对已保存的值。' }}</p>
        <div ref="scrollArea" class="panelContent">
          <div v-if="windowsInternalAlpha && studioExtrasEnabled && activePanel.id === 'about'" class="reviewSetting">
            <h3>设计评审 · 合成示例</h3><p>浏览 15 项设计，不读写当前项目。退出后返回原工作位置。</p>
            <el-button @click="emit('review')">进入设计评审模式</el-button>
          </div>
          <transition name="el-fade-in" mode="out-in">
            <keep-alive include="personalization">
              <userAccount v-if="publicWeb && activePanel.id === 'account'" :request="http" :userName="currentUser?.userName ?? ''" :role="currentUser?.role" @loggedOut="loggedOut" />
              <component
                v-else
                :is="activePanel.component"
                :key="activePanel.id"
                v-bind="
                  windowsInternalAlpha && ['general', 'canvasPreferences'].includes(activePanel.id) ? { section: activePanel.id === 'general' ? 'appearance' : 'canvas' } :
                  ['account', 'pluginMarket', 'languageModel', 'mediaModel', 'personalization', 'deviceLink'].includes(activePanel.id) ? { visible } : {}
                " />
            </keep-alive>
          </transition>
        </div>
      </section>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { studioExtrasEnabled } from "@/components/studio/studioFeatures";
import { translate } from "@toonflow/i18n/vue";
import { computed, defineAsyncComponent, ref, shallowRef, watch } from "vue";
import userAccount from "@toonflow/multi-tenant-user-web/account";
import { hasDesktopUpdate } from "@/stores/desktopUpdate";
import { multiTenantEnabled, settingsSaveIssue } from "@/stores/settings";
import { currentUser, publicWeb } from "@/stores/multiTenant";
import http from "@/lib/http";
import aboutPanel from "./panels/about/index.vue";
import modelCatalogPanel from "./panels/modelCatalog/catalogPanel.vue";
import licensePanel from "./panels/license/index.vue";
import { licenseAvailable } from "@/lib/license";
import { isMobile } from "@/lib/platform";
import {
  IconSettings,
  IconLayoutDashboard,
  IconPhotoVideo,
  IconBuildingStore,
  IconInfoCircle,
  IconCode,
  IconPlugConnected,
  IconUserCog,
  IconSubtitlesAi,
  IconDevices,
  IconNetwork,
  IconUserCircle,
  IconUsersGroup,
} from "@tabler/icons-vue";

const emit=defineEmits<{review:[]}>();
const allSettingsPanels = [
  { id: "account", label: "账号与余额", icon: IconUserCircle, component: defineAsyncComponent(() => import("./panels/account/index.vue")) },
  { id: "general", label: "通用设置", icon: IconSettings, component: defineAsyncComponent(() => import("./panels/general/index.vue")) },
  {
    id: "languageModel",
    label: "文本模型",
    icon: IconSubtitlesAi,
    groupLabel: "模型",
    component: defineAsyncComponent(() => import("./panels/languageModel/index.vue")),
  },
  { id: "mediaModel", label: "媒体模型", icon: IconPhotoVideo, component: defineAsyncComponent(() => import("./panels/mediaModel/index.vue")) },
  {
    id: "pluginMarket",
    label: "插件市场",
    icon: IconBuildingStore,
    groupLabel: "市场",
    component: defineAsyncComponent(() => import("./panels/pluginMarket/index.vue")),
  },
  { id: "mcp", label: "MCP", icon: IconPlugConnected, groupLabel: "通讯", component: defineAsyncComponent(() => import("./panels/mcp/index.vue")) },
  { id: "network", label: "网络设置", icon: IconNetwork, component: defineAsyncComponent(() => import("./panels/network/index.vue")) },
  ...(!isMobile
    ? [{ id: "deviceLink", label: "设备互联", icon: IconDevices, component: defineAsyncComponent(() => import("./panels/deviceLink/index.vue")) }]
    : []),
  {
    id: "personalization",
    label: "个性化",
    icon: IconUserCog,
    groupLabel: "其他",
    component: defineAsyncComponent(() => import("./panels/personalization/index.vue")),
  },
  { id: "developer", label: "开发者选项", icon: IconCode, component: defineAsyncComponent(() => import("./panels/developer/index.vue")) },
  { id: "multiTenant", label: "多租户能力", icon: IconUsersGroup, component: defineAsyncComponent(() => import("./panels/multiTenant/developmentNotice.vue")) },
  { id: "about", label: "关于", icon: IconInfoCircle, component: aboutPanel },
];
const publicAccountPanel = { ...allSettingsPanels[0]!, get label() { return translate("账号"); } };
const generalPanel = allSettingsPanels.find(p => p.id === "general")!;
const localPanels = computed(() => [
  { ...generalPanel, label: translate("外观") },
  ...(licenseAvailable ? [{ id: "license", label: translate("账号与授权"), icon: IconUserCircle, component: licensePanel }] : []),
  { ...generalPanel, id: "canvasPreferences", label: translate("画布与素材"), icon: IconLayoutDashboard },
  { id: "modelCatalog", label: translate("模型"), icon: IconPlugConnected, component: modelCatalogPanel },
  { ...allSettingsPanels.find(p => p.id === "about")!, label: translate("关于") },
]);
const settingsPanels = computed(() => windowsInternalAlpha ? localPanels.value : allSettingsPanels.filter(item => {
  if (publicWeb.value && currentUser.value?.role === "user") return ["account", "general", "about"].includes(item.id);
  if (publicWeb.value && ["multiTenant", "deviceLink", "network", "mcp", "developer", "pluginMarket"].includes(item.id)) return false;
  return !multiTenantEnabled.value || !["languageModel", "mediaModel", "developer"].includes(item.id);
}).map(item => publicWeb.value && item.id === "account" ? publicAccountPanel : item));
const activePanel = shallowRef(settingsPanels.value[0]!);
const scrollArea = ref<HTMLElement>();
watch(activePanel, () => scrollArea.value?.scrollTo(0, 0), { flush: "post" });
const visible = defineModel<boolean>({ default: false });

watch(settingsPanels, panels => {
  activePanel.value = panels.find(item => item.id === activePanel.value.id) ?? panels[0]!;
});

function loggedOut() { window.location.reload(); }

function openPanel(id: string) {
  const panel = settingsPanels.value.find(item => item.id === id);
  if (!panel) return false;
  activePanel.value = panel;
  visible.value = true;
  return true;
}

defineExpose({ openPanel });
</script>

<style lang="scss" scoped>
.settings {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  height: min(72vh, calc(100dvh - 140px));
  overflow: hidden;

  .sidebar {
    min-height: 0;
    overflow-y: auto;
    padding: 2px;

    .settingsGroupLabel {
      margin: 14px 12px 6px;
      color: var(--el-text-color-secondary);
      font-size: 12px;
      font-weight: 400;
      line-height: 1.5;
    }

    .settingsItem {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 10px 12px;
      margin-bottom: 4px;
      border: 0;
      border-radius: var(--el-border-radius-base);
      background: transparent;
      color: var(--el-text-color-regular);
      font: inherit;
      text-align: start;
      cursor: pointer;

      .panelIcon {
        display: inline-flex;
        flex-shrink: 0;
      }

      > span {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      &:hover {
        background: var(--el-fill-color-light);
      }

      &[aria-pressed="true"] {
        background: var(--el-color-primary-light-9);
        color: var(--el-color-primary);
      }

      &:focus-visible {
        outline: 2px solid var(--el-color-primary);
      }
    }
  }

  .content {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 0 20px;
    overflow: hidden;

    .panelTitle {
      flex-shrink: 0;
      margin: 0 0 20px;
      font-size: 18px;
    }

    .panelContent {
      flex: 1;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-left: 5px;
      padding-right: 5px;
      padding-bottom: 50px;

      > :deep(.el-fade-in-enter-active),
      > :deep(.el-fade-in-leave-active) {
        transition-duration: 100ms;
      }
    }
  }

  @media (max-width: 700px) {
    grid-template-columns: 44px minmax(0, 1fr);

    .sidebar {
      .settingsGroupLabel {
        margin: 12px 0 6px;
        text-align: center;
      }

      .settingsItem {
        justify-content: center;
        padding: 12px;
        span {
          display: none;
        }
      }
    }

    .content {
      padding: 0 8px 0 16px;
    }
  }
}
.localPreferences {
  .sidebar .settingsItem[aria-pressed="true"] { color: var(--el-text-color-primary); font-weight: 650; box-shadow: inset 3px 0 var(--el-color-primary); }
  .saveWarning { margin: 0 0 10px; padding: 8px 10px; border-inline-start: 3px solid var(--el-color-warning); background: var(--el-color-warning-light-9); color: var(--el-text-color-primary); font-size: .85rem; }
  .reviewSetting { padding: 14px; margin-bottom: 20px; border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); h3 { margin: 0; font-size: 15px; } p { margin: 6px 0 12px; color: var(--el-text-color-secondary); } }
  @media (max-width: 700px) {
    grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
    .sidebar { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,7em),1fr)); gap: 4px; padding: 2px 2px 8px; overflow: visible; }
    .sidebar .settingsGroupLabel, .sidebar .settingsItem .panelIcon { display: none; }
    .sidebar .settingsItem { padding: 7px 2px; min-height: 36px; margin: 0; font-size: .85rem; span { display: inline; } }
    .content { padding: 6px 2px; } .panelTitle { margin-bottom: 8px; } .panelContent { padding: 3px 4px 20px; }
  }
}
</style>
