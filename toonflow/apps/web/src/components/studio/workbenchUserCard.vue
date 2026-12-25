<template>
  <el-popover v-model:visible="visible" trigger="click" :placement="compact ? 'right-end' : 'top-start'" :showArrow="false" :width="248" @after-enter="focusFirst">
    <template #reference>
      <button ref="userButton" class="userButton" type="button" :aria-label="profileAriaLabel" :data-identity-source="identitySource" :aria-expanded="visible" aria-haspopup="dialog" :title="profileTitle" @keydown.down.prevent="visible = true">
        <span class="avatar" aria-hidden="true"><img v-if="showAvatarImage" :src="avatarImage" alt="" @error="avatarFailed = true" /><template v-else>{{ avatarInitial }}</template></span>
        <span v-if="!compact" class="userText">
          <template v-if="user.status==='ready'"><strong>{{ displayName }} <span v-if="user.simulated" class="badge">模拟</span></strong><small>{{ email }}</small><span v-if="profileMeta" class="profileMeta">{{ profileMeta }}</span></template>
          <template v-else><strong>用户资料不可用</strong><small>{{ user.code }}</small></template>
        </span>
        <icon-selector v-if="!compact" :size="15" />
      </button>
    </template>
    <section ref="card" class="accountCard" role="dialog" :aria-label="cardAriaLabel" @keydown="onKeys">
      <div class="cardIdentity"><span class="avatar" aria-hidden="true"><img v-if="showAvatarImage" :src="avatarImage" alt="" @error="avatarFailed = true" /><template v-else>{{ avatarInitial }}</template></span><span class="userText">
        <template v-if="user.status==='ready'"><strong>{{ displayName }} <span v-if="user.simulated" class="badge">模拟用户</span></strong><small>{{ email }}</small><span v-if="profileMeta" class="profileMeta">{{ profileMeta }}</span></template>
        <template v-else><strong>用户资料不可用</strong><small>{{ user.code }}</small></template>
      </span></div>
      <div v-if="!submenu" class="menuRows">
        <div v-if="licenseInfo" class="licenseRow" :title="`${productName} 账号：${licenseInfo.name}`">
          <icon-user-circle :size="16" />
          <span class="licenseName">{{ licenseInfo.name }}</span>
          <small class="licenseStatus" :class="licenseInfo.tone">{{ licenseInfo.status }}</small>
        </div>
        <button class="cardRow" data-focus type="button" @click="openSubmenu('language')" @keydown.right.prevent="openSubmenu('language')"><icon-language :size="16" />语言<icon-chevron-right :size="15" class="trailing" /></button>
        <button class="cardRow" data-focus type="button" @click="openSubmenu('appearance')" @keydown.right.prevent="openSubmenu('appearance')"><icon-sun-moon :size="16" />外观<icon-chevron-right :size="15" class="trailing" /></button>
        <button v-if="licenseInfo" class="cardRow" data-focus type="button" @click="openLicenseSettings"><icon-user-circle :size="16" />账号与授权</button>
        <button class="cardRow" data-focus type="button" @click="openSettings"><icon-settings :size="16" />设置</button>
        <button class="cardRow" data-focus type="button" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen"><icon-help :size="16" />本地使用帮助</button>
        <guideBook v-if="helpOpen" inline simple />
      </div>
      <div v-else class="menuRows" :aria-label="submenu === 'language' ? '语言选项' : '外观选项'">
        <button class="cardRow" data-focus type="button" @click="back"><icon-chevron-left :size="16" />{{ submenu === 'language' ? '语言' : '外观' }}</button>
        <template v-if="submenu === 'language'">
          <button v-for="language in languages" :key="language.code" class="cardRow" data-focus type="button" :aria-pressed="uiSettings.language === language.code" @click="chooseLanguage(language.code)">
            {{ language.name }}<icon-check v-if="uiSettings.language === language.code" :size="15" class="trailing" /></button>
        </template>
        <template v-else>
          <button v-for="theme in themes" :key="theme.id" class="cardRow" data-focus type="button" :aria-pressed="uiSettings.theme === theme.id" @click="chooseTheme(theme.id)">
            {{ theme.label }}<icon-check v-if="uiSettings.theme === theme.id" :size="15" class="trailing" /></button>
        </template>
      </div>
    </section>
  </el-popover>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue';
import { IconCheck, IconChevronLeft, IconChevronRight, IconHelp, IconLanguage, IconSelector, IconSettings, IconSunMoon, IconUserCircle } from '@tabler/icons-vue';
import { supportedLocales } from '@toonflow/i18n';
import { translate } from "@toonflow/i18n/vue";
import { uiSettings, updateUiSettings } from '@/stores/settings';
import { workbenchUserState } from '@/stores/userProfile';
import { licenseAvailable } from '@/lib/license';
import { licenseSnapshot } from '@/stores/license';
import guideBook from './guideBook.vue';
import { productDisplayName } from "@/lib/productIdentity";

const props = defineProps<{ compact?: boolean; shown?: boolean }>();
const emit = defineEmits<{ settings: [] }>();
const productName = productDisplayName();
const visible = ref(false);
const helpOpen = ref(false);
const submenu = ref<'language' | 'appearance'>();
const userButton = ref<HTMLButtonElement>();
const card = ref<HTMLElement>();
const avatarFailed = ref(false);
const languages = computed(() => [{ code: 'system' as const, name: translate('跟随系统') }, ...supportedLocales]);
const themes = computed(() => [{ id: 'system', label: translate('跟随系统') }, { id: 'light', label: translate('浅色') }, { id: 'dark', label: translate('深色') }, { id: 'studio', label: translate('创作室') }] as const);
const user = workbenchUserState;
const displayName = computed(() => user.value.status === 'ready' ? user.value.displayName : '');
const email = computed(() => user.value.status === 'ready' ? user.value.email : '');
const identitySource = computed(() => user.value.status === 'ready' ? user.value.source : user.value.code);
const avatarImage = computed(() => user.value.status === 'ready' && user.value.avatar.kind === 'image' ? user.value.avatar.value : '');
const showAvatarImage = computed(() => !!avatarImage.value && !avatarFailed.value);
const avatarInitial = computed(() => {
  if (user.value.status === 'error') return '?';
  if (user.value.avatar.kind === 'initial') return user.value.avatar.value;
  return Array.from(user.value.displayName)[0] ?? '用';
});
const profileMeta = computed(() => user.value.status === 'ready'
  ? [user.value.organization, user.value.jobTitle].filter(Boolean).join(' · ')
  : '');
const identityLabel = computed(() => user.value.status === 'error'
  ? translate('用户资料不可用')
  : user.value.simulated ? translate('模拟用户') : translate('用户'));
const openSettingsPanel = inject<(id: string) => void>('openSettingsPanel');
const licenseInfo = computed(() => {
  if (!licenseAvailable) return null;
  const snapshot = licenseSnapshot.value;
  const name = snapshot?.userName ?? translate('未登录');
  switch (snapshot?.state) {
    case 'AUTHORIZED': return { name, status: translate('已授权'), tone: 'ok' };
    case 'RESTRICTED': return { name, status: translate('受限'), tone: 'warn' };
    case 'AUTHENTICATING': return { name, status: translate('正在登录'), tone: 'pending' };
    case 'LOGGING_OUT': return { name, status: translate('正在退出'), tone: 'pending' };
    default: return { name: translate('未登录'), status: '', tone: 'idle' };
  }
});
const profileAriaLabel = computed(() => user.value.status === 'error'
  ? translate("用户资料不可用，错误码 {0}", [user.value.code])
  : `${displayName.value}，${identityLabel.value}`);
const profileTitle = computed(() => user.value.status === 'error' ? translate('用户资料不可用') : displayName.value);
const cardAriaLabel = computed(() => user.value.status === 'error' ? translate('用户资料不可用') : translate("{0}操作", [identityLabel.value]));
watch(avatarImage, () => { avatarFailed.value = false; });
watch(() => props.shown, shown => { if (!shown) visible.value = false; });
watch(visible, value => { if (!value) { submenu.value = undefined; helpOpen.value = false; } });

function rows() { return Array.from(card.value?.querySelectorAll<HTMLButtonElement>('button[data-focus]') ?? []); }
function focusFirst() { if (visible.value) rows()[0]?.focus({ preventScroll: true }); }
function openSubmenu(value: 'language' | 'appearance') {
  submenu.value = value;
  void nextTick(() => (rows().find(item => item.getAttribute('aria-pressed') === 'true') ?? rows()[0])?.focus());
}
function back() {
  const position = submenu.value === 'appearance' ? 1 : 0;
  submenu.value = undefined;
  void nextTick(() => rows()[position]?.focus());
}
function chooseLanguage(language: 'system' | typeof supportedLocales[number]['code']) { updateUiSettings({ language }); back(); }
function chooseTheme(theme: 'system' | 'light' | 'dark' | 'studio') { updateUiSettings({ theme }); back(); }
function closeCard() {
  visible.value = false;
  void nextTick(() => userButton.value?.focus({ preventScroll: true }));
}
function onKeys(event: KeyboardEvent) {
  if (event.key === 'Escape' || event.key === 'ArrowLeft' && submenu.value) {
    event.preventDefault(); event.stopPropagation();
    if (submenu.value) back(); else closeCard();
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const items = rows();
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
}
function openSettings() { visible.value = false; emit('settings'); }
function openLicenseSettings() {
  visible.value = false;
  if (openSettingsPanel) openSettingsPanel('license');
  else emit('settings');
}
</script>

<style scoped lang="scss">
.userButton,.cardIdentity,.cardRow { display:flex; align-items:center; gap:8px; }
.userButton,.cardRow { width:100%; min-height:34px; border:0; border-radius:7px; padding:5px 7px; color:inherit; background:transparent; font:inherit; text-align:start; cursor:pointer; }
.userButton:hover,.cardRow:hover,.cardRow[aria-pressed=true] { background:var(--workbenchSubtle,var(--el-fill-color)); }
.userButton:focus-visible,.cardRow:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-2px; }
.avatar { width:32px; height:32px; flex:none; overflow:hidden; border-radius:8px; display:grid; place-items:center; background:var(--workbenchSubtle,var(--el-fill-color)); color:var(--el-text-color-primary); font-weight:650; img {width:100%;height:100%;object-fit:cover;} }
.userText { display:grid; gap:2px; flex:1; min-width:0; strong {font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} small,.profileMeta {font-size:.75rem;color:var(--el-text-color-secondary);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;} .profileMeta{font-size:.7rem;} }
.badge { font-size:.75rem; margin-inline-start:3px; color:var(--el-text-color-secondary); font-weight:400; }
.trailing { margin-inline-start:auto; }
.licenseRow { display:flex; align-items:center; gap:8px; min-height:30px; padding:4px 7px; color:var(--el-text-color-regular); font-size:.82rem; }
.licenseName { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.licenseStatus { font-size:.72rem; &.ok { color:var(--el-color-success); } &.warn { color:var(--el-color-warning); } &.pending { color:var(--el-color-primary); } &.idle { color:var(--el-text-color-secondary); } }
.accountCard { max-height:min(480px, 70dvh); overflow:auto; color:var(--el-text-color-primary);
  .cardIdentity { padding:3px 4px 10px; margin-bottom:5px; border-bottom:1px solid var(--el-border-color); }
  .menuRows { display:grid; gap:2px; }
}
</style>
