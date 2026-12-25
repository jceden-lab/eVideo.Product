<template>
  <div class="ui">
    <p v-if="!windowsInternalAlpha" class="intro">让创作空间更合你的习惯，修改会自动保存。</p>
    <section v-if="windowsInternalAlpha" class="settingSection"><div class="settingHeader"><h3>显示首页吉祥物</h3><el-switch :modelValue="uiSettings.showHomeMascot" aria-label="显示首页吉祥物" @change="value => updateUiSettings({ showHomeMascot: value === true })" /></div></section>

    <section v-if="isMobile" class="settingSection" aria-labelledby="mobileScaleTitle">
      <div class="settingHeader">
        <h3 id="mobileScaleTitle">界面缩放</h3>
        <span class="settingValue">{{ mobileScale }}%</span>
      </div>
      <p class="description">缩小后可显示更多内容，字体大小仍可单独调整。</p>
      <el-slider
        v-model="mobileScale"
        class="settingSlider"
        :min="50"
        :max="100"
        :step="5"
        :marks="{ 50: '50%', 75: '75%（默认）', 100: '100%' }"
        showStops
        aria-label="界面缩放"
        @change="value => typeof value === 'number' && updateUiSettings({ mobileScale: value })" />
    </section>

    <section class="settingSection" aria-labelledby="languageTitle">
      <h3 id="languageTitle"><icon-language :size="18" />语言</h3>
      <p class="description">界面语言立即生效，默认跟随电脑语言。</p>
      <languageSelect :popover="windowsInternalAlpha" class="languageCards" />
    </section>

    <section class="settingSection" aria-labelledby="themeTitle">
      <h3 id="themeTitle">
        <icon-sun-moon :size="18" />
        外观模式
      </h3>
      <el-radio-group
        class="themeOptions"
        :modelValue="uiSettings.theme"
        aria-label="外观模式"
        @click="captureThemeClickPoint"
        @change="(value) => changeTheme(String(value))">
        <el-radio v-for="item in themes" :key="item.value" :value="item.value" border>
          <span class="themeLabel">
            <component :is="item.icon" :size="22" />
            <strong>{{ item.label }}</strong>
            <small>{{ item.description }}</small>
          </span>
        </el-radio>
      </el-radio-group>
    </section>

    <section class="settingSection" aria-labelledby="colorTitle">
      <div class="settingHeader">
        <h3 id="colorTitle">
          <icon-palette :size="18" />
          主题颜色
        </h3>
        <span class="settingValue">{{ localAppearance ? (accentSchemes.find(item => item.id === uiSettings.colorScheme)?.label ?? uiSettings.primaryColor.toUpperCase()) : uiSettings.primaryColor.toUpperCase() }}</span>
      </div>
      <p class="description">用于按钮和选中状态。</p>
      <div class="colorOptions">
        <el-button
          v-for="color in selectableColors"
          :key="color.id"
          class="colorSwatch"
          circle
          :style="{ '--swatchColor': color.seed }"
          :aria-label="color.label"
          :aria-pressed="selectedSwatch(color.id)"
          :title="color.label"
          @click="selectSwatch(color.id)">
          <icon-check v-if="selectedSwatch(color.id)" :size="18" />
        </el-button>
        <el-color-picker
          :modelValue="uiSettings.primaryColor"
          colorFormat="hex"
          aria-label="自定义主题颜色"
          @change="changeColor" />
        <span class="description">自定义</span>
      </div>
    </section>

    <section v-if="localAppearance" class="settingSection" aria-labelledby="backgroundTitle">
      <h3 id="backgroundTitle"><icon-palette :size="18" />背景配色</h3>
      <p class="description">按当前明暗模式调整页面、侧栏和弹窗的色调，画布底色随工作台协调，素材保持原色。</p>
      <el-radio-group class="backgroundOptions" :modelValue="uiSettings.backgroundMode" aria-labelledby="backgroundTitle" @change="changeBackgroundMode">
        <el-radio value="neutral">默认中性</el-radio>
        <el-radio value="theme">跟随主题色</el-radio>
        <el-radio value="custom">自定义色调</el-radio>
      </el-radio-group>
      <div v-if="uiSettings.backgroundMode === 'custom'" class="colorOptions">
        <el-color-picker :modelValue="uiSettings.backgroundTint" :predefine="legacyColors.map(color => color.value)" colorFormat="hex" aria-label="自定义背景色调" @change="changeBackgroundTint" />
        <span class="description">{{ uiSettings.backgroundTint?.toUpperCase() }}</span>
      </div>
    </section>

    <section class="settingSection" aria-labelledby="fontTitle">
      <div class="settingHeader">
        <h3 id="fontTitle">
          <icon-text-size :size="18" />
          字体大小
        </h3>
        <span class="settingValue">{{ fontScale }}%</span>
      </div>
      <p class="description">{{ windowsInternalAlpha ? '调整应用界面和画布节点的文字大小，不改写镜头正文。' : '统一调整界面、聊天和节点中的文字大小。' }}</p>
      <el-slider
        v-model="fontScale"
        class="settingSlider"
        :min="85"
        :max="125"
        :step="5"
        :marks="{ 85: '较小', 100: '默认', 125: '较大' }"
        aria-label="字体大小"
        @change="(value) => typeof value === 'number' && updateUiSettings({ fontScale: value })" />
    </section>

    <section class="settingSection" aria-labelledby="radiusTitle">
      <div class="settingHeader">
        <h3 id="radiusTitle">
          <icon-border-radius :size="18" />
          界面圆角
        </h3>
        <span class="settingValue">{{ radius }} px</span>
      </div>
      <el-slider
        v-model="radius"
        class="settingSlider"
        :min="0"
        :max="16"
        :step="2"
        :marks="{ 0: '直角', 8: '默认', 16: '圆润' }"
        aria-label="界面圆角"
        @change="(value) => typeof value === 'number' && updateUiSettings({ radius: value })" />
    </section>

    <el-card class="appearancePreview" shadow="never">
      <div class="previewIcon"><icon-sparkles :size="20" /></div>
      <div class="previewText">
        <strong>eVideo 每一个灵感，都值得被看见</strong>
        <p>这是当前颜色、字体与圆角的实际效果。</p>
      </div>
      <el-tag type="primary" effect="light">预览</el-tag>
    </el-card>

    <div class="settingsFooter">
      <small v-if="windowsInternalAlpha" class="description">{{ localAppearance ? '仅恢复主题、主色、背景配色、字号和圆角。' : '仅恢复主题、主色、字号和圆角。' }}保留语言、启动动画和画布向导。</small>
      <el-button :icon="IconRestore" @click="resetAppearance">{{ windowsInternalAlpha ? '恢复默认外观' : '恢复界面默认设置' }}</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from "vue";
import { translate } from "@toonflow/i18n/vue";
import {
  IconSun,
  IconMoon,
  IconDeviceDesktop,
  IconSunMoon,
  IconPalette,
  IconSparkles,
  IconCheck,
  IconRestore,
} from "@tabler/icons-vue";
import { accentSchemes, type AccentScheme } from "@/lib/accentSchemes";
import { defaultUiSettings, defaultWorkbenchUiSettings, uiSettings, updateUiSettings } from "@/stores/settings";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { isMobile } from "@/lib/platform";
import { publicWeb } from "@/stores/multiTenant";
import languageSelect from "@/components/languageSelect.vue";

const localAppearance = computed(() => windowsInternalAlpha && !publicWeb.value);

function resetAppearance() {
  if (!windowsInternalAlpha) return updateUiSettings({ ...defaultUiSettings, language: uiSettings.value.language, startupAnimation: uiSettings.value.startupAnimation });
  const defaults = localAppearance.value ? defaultWorkbenchUiSettings : defaultUiSettings;
  const { theme, primaryColor, fontScale, radius, backgroundMode, backgroundTint, colorScheme, appearancePresetVersion } = defaults;
  updateUiSettings({ theme, primaryColor, fontScale, radius, backgroundMode, backgroundTint, colorScheme, appearancePresetVersion });
}
const mobileScale = ref(uiSettings.value.mobileScale);
const fontScale = ref(uiSettings.value.fontScale);
const radius = ref(uiSettings.value.radius);
watchEffect(() => {
  mobileScale.value = uiSettings.value.mobileScale;
  fontScale.value = uiSettings.value.fontScale;
  radius.value = uiSettings.value.radius;
});

const themes = computed(() => [
  { value:"studio",label:translate("创作室"),description:windowsInternalAlpha ? translate("默认浅色工作区") : translate("专注创作的工作区配色"),icon:IconDeviceDesktop },
  { value: "light", label: translate("浅色"), description: translate("明亮清晰"), icon: IconSun },
  { value: "dark", label: translate("深色"), description: translate("沉浸创作"), icon: IconMoon },
  { value: "system", label: translate("跟随系统"), description: translate("自动切换"), icon: IconDeviceDesktop },
]);
const legacyColors = [
  { value: "#409eff", label: "天空蓝" },
  { value: "#6366f1", label: "鸢尾紫" },
  { value: "#a855f7", label: "薰衣紫" },
  { value: "#e34b83", label: "蔷薇粉" },
  { value: "#e89524", label: "琥珀橙" },
  { value: "#18a17c", label: "松石绿" },
];
const selectableColors = computed(() => localAppearance.value ? accentSchemes : legacyColors.map(color => ({ ...color, id: color.value, seed: color.value })));
function selectedSwatch(id: string) { return localAppearance.value ? uiSettings.value.colorScheme === id : uiSettings.value.primaryColor.toLowerCase() === id; }
function selectSwatch(id: string) { if (localAppearance.value) updateUiSettings({ colorScheme: id as AccentScheme }); else changeColor(id); }
function changeColor(value: string | null) {
  if (value) updateUiSettings({ primaryColor: value, ...(localAppearance.value ? { colorScheme: "custom" as const } : {}) });
}

function changeBackgroundMode(mode: unknown) {
  if (mode === 'neutral' || mode === "theme") updateUiSettings({ backgroundMode: mode });
  if (mode === "custom") updateUiSettings({ backgroundMode: mode, backgroundTint: uiSettings.value.backgroundTint ?? uiSettings.value.primaryColor });
}

function changeBackgroundTint(value: string | null) {
  updateUiSettings(value ? { backgroundTint: value } : { backgroundMode: "neutral", backgroundTint: null });
}

// ACT: 圆心固定用视口中心，实际点击坐标由 captureThemeClickPoint 在 change 前写入。
let themeClickPoint = { x: innerWidth / 2, y: innerHeight / 2 };
function captureThemeClickPoint(event: MouseEvent) {
  themeClickPoint = { x: event.clientX, y: event.clientY };
}
function changeTheme(value: string) {
  if (value !== "studio" && value !== "light" && value !== "dark" && value !== "system") return;
  const { x, y } = themeClickPoint;
  const root = document.documentElement;
  root.style.setProperty("--themeX", `${x}px`);
  root.style.setProperty("--themeY", `${y}px`);
  root.style.setProperty("--themeR", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  if (!document.startViewTransition) {
    updateUiSettings({ theme: value });
    return;
  }
  document.startViewTransition(async () => {
    updateUiSettings({ theme: value });
    await nextTick();
  });
}
</script>

<style lang="scss" scoped>
.ui {
  display: flex;
  flex-direction: column;
  gap: 24px;

  .intro,
  .description {
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 13px;
    line-height: 1.6;
  }

  .settingSection {
    min-width: 0;

    h3 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px;
      color: var(--el-text-color-primary);
      font-size: 14px;
      font-weight: 600;
    }

    .settingHeader {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;

      h3 {
        margin-bottom: 6px;
      }
      .settingValue {
        color: var(--el-text-color-secondary);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
    }

    .languageCards { margin-top: 14px; }

    .themeOptions {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
      gap: 10px;
      width: 100%;

      :deep(.el-radio) {
        height: auto;
        margin: 0;
        padding: 14px 10px;
        align-items: flex-start;
        background: var(--el-fill-color-extra-light);

        &.is-checked {
          background: var(--el-color-primary-light-9);
        }
        .el-radio__input {
          margin-top: 4px;
        }
        .el-radio__label {
          min-width: 0;
          padding-left: 8px;
        }
      }

      .themeLabel {
        display: flex;
        flex-direction: column;
        gap: 8px;
        white-space: normal;

        strong {
          font-size: 13px;
          font-weight: 500;
        }
        small {
          color: var(--el-text-color-secondary);
          font-size: 12px;
        }
      }
    }

    .backgroundOptions { margin-top: 8px; }

    .colorOptions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 14px;

      .colorSwatch {
        width: 30px;
        height: 30px;
        margin: 0;
        border: 0;
        color: #fff;
        background: var(--swatchColor);
        svg { filter: drop-shadow(0 1px 1px #000); }

        &[aria-pressed="true"] {
          outline: 2px solid var(--el-text-color-primary);
          outline-offset: 3px;
        }
        &:focus-visible {
          outline: 2px solid var(--el-text-color-primary);
          outline-offset: 3px;
        }
      }
    }

    .settingSlider {
      width: calc(100% - 48px);
      margin: 10px 24px 20px;

      :deep(.el-slider__stop) {
        background-color: var(--el-text-color-secondary);
        box-shadow: 0 0 0 1px var(--el-bg-color-overlay);
      }
    }
  }

  .appearancePreview {
    background: var(--pageBackground, var(--el-fill-color-extra-light));

    :deep(.el-card__body) {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 18px;
    }
    .previewIcon {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: var(--el-border-radius-base);
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
    }
    .previewText {
      flex: 1;
      min-width: 0;
      strong {
        font-size: 15px;
        font-weight: 500;
        color: var(--el-text-color-primary);
      }
      p {
        margin: 6px 0 0;
        color: var(--el-text-color-secondary);
        font-size: 12px;
        line-height: 1.6;
      }
    }
  }

  .settingsFooter {
    display: flex;
    align-items: center; flex-wrap: wrap; gap: 8px;
    justify-content: flex-end;
  }

  @media (max-width: 700px) {
    .settingSection .themeOptions {
      grid-template-columns: 1fr;
      .themeLabel {
        flex-direction: row;
        align-items: center;
        flex-wrap: wrap;
      }
    }
    .appearancePreview {
      :deep(.el-card__body) {
        flex-wrap: wrap;
        padding: 12px;
      }
    }
  }
}
</style>
