<template>
  <div class="modelCatalog">
    <header class="catalogHead">
      <div><h3>模型供应商</h3><p>{{ nativeCatalog ? '本机配置 · 正常内测仍禁用模型调用' : '浏览器临时预览 · 不保存凭据，刷新后清空' }}</p></div>
      <el-button type="primary" :disabled="busy || !ready" @click="drawer?.open(catalog.revision)"><icon-plus :size="16" /> 新增供应商</el-button>
    </header>
    <section class="accountCards" aria-label="只读模拟账号与组织">
      <div><icon-user :size="18" /><span><b>林知夏 <small>模拟用户</small></b><small>lin.zhixia@example.test</small></span></div>
      <div><icon-building :size="18" /><span><b>星灯创作组 <small>模拟组织</small></b><small>示例成员 · 只读</small></span></div>
    </section>
    <p v-if="error" class="catalogError" role="alert">{{ error }} <el-button text :disabled="busy" @click="load">重新读取</el-button></p>
    <section v-if="ready" class="providerList" aria-label="手动配置的供应商">
      <div v-if="!catalog.providers.length" class="empty">尚未添加供应商。可从协议选择页载入模拟模板。</div>
      <article v-for="provider in catalog.providers" :key="provider.id" class="providerCard">
        <header><span class="avatar">{{ provider.name.slice(0, 1) }}</span><div class="identity"><b>{{ provider.name }}</b><small>{{ interfaces[provider.api].family }} · {{ interfaces[provider.api].label }} · {{ serviceHost(provider.baseUrl) }}</small></div>
          <label class="toggle"><input type="checkbox" :checked="provider.enabled" :disabled="busy" @change="toggle(provider, $event)" />{{ provider.enabled ? '启用' : '停用' }}</label>
        </header>
        <footer><small>{{ provider.models.length }} 个模型 · {{ provider.keyStatus === 'stored' ? '已保护密钥' : provider.keyStatus === 'unavailable' ? '密钥需要重设' : '未设置密钥' }}</small>
          <div class="actions"><el-button text :disabled="busy" :aria-label="`编辑 ${provider.name}`" @click="drawer?.open(catalog.revision, provider)"><icon-pencil :size="17" /></el-button>
            <el-button text :disabled="busy" :aria-label="`移除 ${provider.name}`" @click="change({ kind: 'provider', revision: catalog.revision, id: provider.id, key: 'clear' })"><icon-trash :size="17" /></el-button></div>
        </footer>
      </article>
    </section>
    <section v-if="ready" aria-labelledby="defaultModelTitle">
      <h3 id="defaultModelTitle">默认模型</h3><p>仅保存配置；模拟图片和视频不会出现在正常内测的可执行列表。</p>
      <div class="defaultGrid"><label v-for="role in choices" :key="role.id">{{ role.label }}
        <select :value="role.selected" :disabled="busy || !role.options.length" @change="chooseDefault(role, $event)">
          <option value="">未指定</option><option v-for="option in role.options" :key="option.key" :value="option.key">{{ option.label }}</option>
        </select></label></div>
    </section>
    <providerDrawer ref="drawer" :busy="busy" @apply="change($event, true)" @reload="loadDraftRevision" />
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessageBox } from "element-plus";
import { IconBuilding, IconPencil, IconPlus, IconTrash, IconUser } from "@tabler/icons-vue";
import providerDrawer from "./providerDrawer.vue";
import { capabilities, interfaces, nativeCatalog, modelOptions, reconcileDefaults, readCatalog, saveCatalog, type CatalogChange, type CatalogProvider, type CatalogSnapshot } from "./catalogPreview";

const drawer = ref<InstanceType<typeof providerDrawer>>();
const catalog = ref<CatalogSnapshot>({ revision: 0, providers: [], defaults: {} });
const busy = ref(false);
const ready = ref(false);
const error = ref("");
const choices = computed(() => capabilities.map(role => {
  const selected = catalog.value.defaults[role.id];
  return { ...role, selected: selected ? JSON.stringify([selected.providerId, selected.modelId]) : "", options: modelOptions(role.id, catalog.value.providers) };
}));
function serviceHost(baseUrl: string) { return new URL(baseUrl).host; }
async function load() {
  if (busy.value) return;
  busy.value = true; error.value = "";
  try { catalog.value = await readCatalog(); ready.value = true; }
  catch (cause) { error.value = cause instanceof Error ? cause.message : "读取模型配置失败。"; }
  finally { busy.value = false; }
}
async function loadDraftRevision() {
  await load();
  if (!error.value) drawer.value?.reopen(catalog.value);
  else drawer.value?.showError(error.value);
}
onMounted(load);
async function change(request: CatalogChange, editing = false) {
  if (busy.value) return;
  busy.value = true; error.value = "";
  try {
    if (request.kind === "provider") {
      const providers = catalog.value.providers.filter(provider => provider.id !== request.id);
      if (request.provider) providers.push(request.provider);
      const { affected } = reconcileDefaults({ providers, defaults: catalog.value.defaults });
      if (affected.length || !request.provider) {
        const effect = affected.length ? `以下默认项会清为「未指定」：${affected.map(role => role.label).join('、')}。不会自动选择替代模型。` : '项目里的旧引用不会改写。';
        try { await ElMessageBox.confirm(effect, request.provider ? '更改模型配置？' : '移除供应商？', { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }); }
        catch { return; }
      }
    }
    catalog.value = await saveCatalog(request);
    if (editing) drawer.value?.close();
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "保存模型配置失败。";
    if (editing) drawer.value?.showError(message);
    else error.value = message;
  } finally { busy.value = false; }
}
function toggle(provider: CatalogProvider, event: Event) {
  const input = event.target as HTMLInputElement;
  const enabled = input.checked;
  input.checked = provider.enabled;
  void change({ kind: "provider", revision: catalog.value.revision, id: provider.id, provider: { ...provider, enabled }, key: "preserve" });
}
function chooseDefault(role: typeof choices.value[number], event: Event) {
  const input = event.target as HTMLSelectElement;
  const model = role.options.find(item => item.key === input.value)?.ref ?? null;
  input.value = role.selected;
  void change({ kind: "default", revision: catalog.value.revision, capability: role.id, model });
}
</script>
<style scoped lang="scss">
.modelCatalog { display:grid; gap:20px; color:var(--el-text-color-primary);
  h3 { margin:0 0 5px;font-size:1rem;font-weight:650; }
  p,small { margin:0;color:var(--el-text-color-secondary);font-size:.75rem; }
  .catalogHead,article header,article footer { display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap; }
  .accountCards,.defaultGrid { display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px; }
  .accountCards > div,.providerCard { border:1px solid var(--el-border-color);border-radius:var(--ui-radius);background:var(--el-bg-color);padding:11px 13px; }
  .accountCards > div { display:flex;align-items:center;gap:8px;span { display:grid;min-width:0; } b small { margin-inline-start:5px; } }
  .providerList { display:grid;gap:8px; }
  .providerCard { .avatar { display:grid;place-items:center;flex:0 0 32px;height:32px;background:var(--el-fill-color);border-radius:8px; }
    .identity { flex:1;min-width:0;display:grid;overflow-wrap:anywhere; } footer { margin-top:5px; } .actions .el-button { padding:5px;margin:0; }
    .toggle { display:flex;align-items:center;gap:4px;white-space:nowrap; } }
  .defaultGrid { margin-top:9px;label { display:grid;gap:5px; } select { min-width:0;padding:7px;border-radius:6px;border:1px solid var(--workbenchControlBorder,var(--el-border-color));background:var(--el-bg-color);color:var(--el-text-color-primary);font:inherit; } }
  .empty { background:var(--el-fill-color-light);padding:18px;border-radius:8px;text-align:center; }
  .catalogError { color:var(--el-color-danger); }
}
</style>
