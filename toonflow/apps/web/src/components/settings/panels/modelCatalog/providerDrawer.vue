<template>
  <el-drawer v-model="visible" :title="title" size="min(660px, 100vw)" :closeOnClickModal="false" :closeOnPressEscape="!busy" :showClose="!busy" @close="resetOperation">
    <section v-if="!draft" class="protocolChooser" aria-label="选择协议">
      <p>选择供应商接口。模型能力和图片、视频适配器分别配置。</p>
      <div v-for="(info, api) in interfaces" :key="api" class="protocolCard">
        <div><b>{{ info.family }}</b><small>{{ info.label }}</small></div>
        <el-button @click="choose(api, false)">手动配置</el-button>
        <el-button text :aria-label="`载入 ${info.label} 模拟模板`" @click="choose(api, true)">模拟模板</el-button>
      </div>
    </section>
    <form v-else :id="formId" class="providerForm" @submit.prevent="submit">
      <div class="pair">
        <label>供应商名称<el-input v-model="draft.name" maxlength="80" autocomplete="off" /></label>
        <label>接口协议<select v-model="draft.api" @change="protocolChanged"><option v-for="(info, api) in interfaces" :key="api" :value="api">{{ info.family }} · {{ info.label }}</option></select></label>
      </div>
      <label>基础地址<el-input v-model="draft.baseUrl" maxlength="2048" placeholder="https://provider.example.test/v1" autocomplete="off" spellcheck="false" /></label>
      <small v-if="endpoint">配置预览（不会访问）：<code>{{ endpoint }}</code></small>
      <div class="pair">
        <label>API Key<select v-model="keyAction" :disabled="!nativeCatalog">
          <option value="preserve">{{ draft.keyStatus === 'stored' ? '保留已保护的密钥' : draft.keyStatus === 'unavailable' ? '密钥不可解锁，请替换或清除' : '未设置' }}</option>
          <option value="replace">设置新密钥</option><option value="clear">清除密钥</option></select></label>
        <label v-if="keyAction === 'replace'">新 API Key<input v-model="secret" type="password" maxlength="4096" autocomplete="new-password" spellcheck="false" /></label>
      </div>
      <small v-if="originalUrl && originalUrl.trim() !== draft.baseUrl.trim() && keyAction === 'preserve'">若请求地址改变，旧密钥不会被保留。</small>
      <details class="advanced">
        <summary>高级请求设置</summary>
        <div class="pair"><label>超时（秒）<input v-model.number="draft.timeout" type="number" min="1" max="600" /></label>
          <label>重试次数<input v-model.number="draft.retries" type="number" min="0" max="5" /></label></div>
        <div v-if="draft.api === 'anthropic-messages'" class="pair"><label>Anthropic 版本<el-input v-model="draft.anthropicVersion" /></label><label>Anthropic Beta<el-input v-model="draft.anthropicBeta" /></label></div>
        <label v-else>OpenAI 组织 ID<el-input v-model="draft.organization" /></label>
        <header><b>自定义请求头</b><el-button size="small" nativeType="button" @click="draft.headers.push({ name: '', value: '' })">添加请求头</el-button></header>
        <div v-for="(header, index) in draft.headers" :key="index" class="headerRow"><el-input v-model="header.name" aria-label="请求头名称" placeholder="名称" /><el-input v-model="header.value" aria-label="请求头值" placeholder="值（不含凭据）" /><el-button text :aria-label="`移除请求头 ${index + 1}`" @click="draft.headers.splice(index, 1)"><icon-trash :size="16" /></el-button></div>
      </details>
      <section class="modelRows" aria-label="供应商模型">
        <header><h3>模型</h3><div class="actions">
          <el-button size="small" :disabled="!!operation || busy" @click="inspect('discover')">发现模拟模型</el-button>
          <el-button size="small" :disabled="!!operation || busy" @click="inspect('test')">测试模拟连接</el-button>
          <el-button v-if="operation" size="small" @click="resetOperation">取消测试</el-button></div></header>
        <p v-if="notice" role="status">{{ notice }}</p>
        <details v-for="(model, index) in draft.models" :key="rowKeys[index]" class="modelDetails" :open="index === activeIndex">
          <summary>{{ model.name || model.id || `新模型 ${index + 1}` }}<small>{{ model.enabled ? '启用' : '停用' }} · {{ model.adapter ? '本机模拟媒体' : '配置条目' }}</small></summary>
          <div class="modelBody">
            <div class="pair"><label>模型 ID<el-input v-model.trim="model.id" maxlength="160" autocomplete="off" spellcheck="false" /></label><label>显示名<el-input v-model="model.name" maxlength="80" /></label></div>
            <fieldset><legend>能力</legend><label v-for="role in capabilities" :key="role.id"><input v-model="model.capabilities" type="checkbox" :value="role.id" />{{ role.label }}</label></fieldset>
            <div class="pair">
              <label>媒体适配器<select v-model="model.adapter"><option :value="undefined">未绑定（不可执行媒体任务）</option><option v-if="model.capabilities.includes('image') || model.adapter === 'loopback-image'" value="loopback-image">本机模拟图片</option><option v-if="model.capabilities.includes('video') || model.adapter === 'loopback-video'" value="loopback-video">本机模拟视频</option></select></label>
              <label v-if="draft.api !== 'anthropic-messages'">文字协议<select v-model="model.api"><option :value="undefined">继承供应商</option><option value="openai-completions">Chat Completions</option><option value="openai-responses">Responses</option></select></label>
            </div>
            <small v-if="model.adapter === 'loopback-image'">{{ localMediaProfiles["loopback-image"].imageSizes.join(" / ") }} · {{ localMediaProfiles["loopback-image"].imageRatios.join(" / ") }} · 参考图／局部重绘上下文。仅隔离测试宿主可执行。</small>
            <small v-if="model.adapter === 'loopback-video'">文生视频、首帧／首尾帧、图／视频／音频有序引用、可选音轨、运动幅度。
              {{ localMediaProfiles["loopback-video"].durationResolutionMap.map(pair => `${pair.duration.join(" / ")} 秒 × ${pair.resolution.join(" / ")}`).join("；") }}。仅隔离测试宿主可执行。</small>
            <div class="pair"><label>上下文上限<input :value="model.contextWindow" type="number" min="1" max="100000000" @input="updateLimit(model, 'contextWindow', $event)" /></label><label>输出上限<input :value="model.maxOutput" type="number" min="1" max="100000000" @input="updateLimit(model, 'maxOutput', $event)" /></label></div>
            <footer><label class="check"><input v-model="model.reasoning" type="checkbox" />推理</label><label class="check"><input v-model="model.enabled" type="checkbox" />启用模型</label><el-button text :aria-label="`移除模型 ${index + 1}`" @click="removeModel(index)"><icon-trash :size="16" /></el-button></footer>
          </div>
        </details>
        <el-button class="addModel" nativeType="button" @click="append(newModel())">手动添加模型</el-button>
      </section>
      <p v-if="error" class="formError" role="alert">{{ error }} <el-button v-if="conflict" text @click="emit('reload')">放弃草稿并重新读取</el-button></p>
    </form>
    <template #footer><el-button :disabled="busy" @click="close">取消</el-button><el-button v-if="draft" type="primary" :disabled="busy" :loading="busy" nativeType="submit" :form="formId">{{ nativeCatalog ? '保存' : '应用到预览' }}</el-button></template>
  </el-drawer>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from "vue";
import { IconTrash } from "@tabler/icons-vue";
import { localMediaProfiles } from "../../../../../../../packages/modelCatalog/media";
import { capabilities, interfaces, requestAddress, normalizeProvider, newProvider, newModel, simulatedModels, nativeCatalog, inspectCatalog, type CatalogChange, type CatalogModel, type CatalogProvider, type CatalogSnapshot, type InterfaceId } from "./catalogPreview";

const { busy } = defineProps<{ busy: boolean }>();
const emit = defineEmits<{ apply: [request: CatalogChange]; reload: [] }>();
const visible = ref(false);
const draft = ref<CatalogProvider>();
const draftId = ref("");
const originalUrl = ref("");
const revision = ref(0);
const rowKeys = ref<string[]>([]);
const activeIndex = ref(-1);
const error = ref("");
const notice = ref("");
const secret = ref("");
const keyAction = ref<"preserve" | "replace" | "clear">("preserve");
const operation = shallowRef<AbortController>();
const formId = useId();
const title = computed(() => !draft.value ? "选择供应商协议" : originalUrl.value ? "编辑供应商" : "新增供应商");
const endpoint = computed(() => draft.value ? requestAddress(draft.value.baseUrl, draft.value.api) : "");
const conflict = computed(() => error.value.includes("重新读取"));
watch(keyAction, action => { if (action !== "replace") secret.value = ""; });
onBeforeUnmount(resetOperation);
function open(atRevision: number, provider?: CatalogProvider) {
  resetOperation();
  revision.value = atRevision;
  draftId.value = provider?.id ?? "";
  originalUrl.value = provider?.baseUrl ?? "";
  draft.value = provider ? JSON.parse(JSON.stringify(provider)) : undefined;
  rowKeys.value = draft.value?.models.map(() => crypto.randomUUID()) ?? [];
  activeIndex.value = -1; error.value = ""; notice.value = ""; keyAction.value = "preserve";
  visible.value = true;
}
function choose(api: InterfaceId, template: boolean) {
  draft.value = newProvider(api);
  if (!template) return;
  draft.value.name = `本机模拟 ${interfaces[api].label}`;
  draft.value.baseUrl = "https://evideo.example.test/v1";
  for (const model of simulatedModels(api)) append(model);
  activeIndex.value = -1;
  notice.value = "模拟模板：不访问配置地址，不需要密钥。";
}
function reopen(snapshot: CatalogSnapshot) { open(snapshot.revision, snapshot.providers.find(provider => provider.id === draftId.value)); }
function showError(message: string) { error.value = message; }
function close() { visible.value = false; resetOperation(); }
function resetOperation() {
  operation.value?.abort(); operation.value = undefined;
  if (!visible.value) secret.value = "";
}
function protocolChanged() {
  resetOperation(); notice.value = "";
  if (!draft.value) return;
  for (const model of draft.value.models) delete model.api;
}
function append(model: CatalogModel) {
  if (!draft.value) return;
  draft.value.models.push(model); rowKeys.value.push(crypto.randomUUID()); activeIndex.value = draft.value.models.length - 1;
}
function removeModel(index: number) { draft.value?.models.splice(index, 1); rowKeys.value.splice(index, 1); activeIndex.value = -1; }
function updateLimit(model: CatalogModel, field: "contextWindow" | "maxOutput", event: Event) { const input = event.target as HTMLInputElement; model[field] = input.value ? input.valueAsNumber : undefined; }
async function inspect(action: "discover" | "test") {
  if (!draft.value || operation.value) return;
  const controller = operation.value = new AbortController();
  notice.value = "正在检查本机模拟接口…";
  try {
    const result = await inspectCatalog(action, draft.value.api, controller.signal);
    if (controller.signal.aborted || !draft.value) return;
    if (result.models) {
      const available = result.models.filter(model => !draft.value!.models.some(item => item.id === model.id));
      for (const model of available) append(model);
      notice.value = available.length ? `已将 ${available.length} 个模拟文字模型加入草稿。` : "没有新的模拟模型。";
    } else notice.value = result.output ?? "";
  } catch (cause) { if (!controller.signal.aborted) notice.value = cause instanceof Error ? cause.message : "模拟检查未完成。"; }
  finally { if (operation.value === controller) operation.value = undefined; }
}
function submit() {
  if (!draft.value || busy) return;
  try {
    const provider = normalizeProvider(draft.value);
    if (keyAction.value === "replace" && !secret.value.trim()) throw new Error("请输入新的 API Key。");
    error.value = "";
    emit("apply", { kind: "provider", revision: revision.value, id: provider.id, provider, key: keyAction.value, ...(keyAction.value === "replace" ? { secret: secret.value } : {}) });
  } catch (cause) { error.value = cause instanceof Error ? cause.message : "模型配置无效。"; }
}
defineExpose({ open, reopen, close, showError });
</script>
<style scoped lang="scss">
.protocolChooser,.providerForm { display:grid;gap:12px;color:var(--el-text-color-primary);
  p,small { margin:0;color:var(--el-text-color-secondary);font-size:.75rem;overflow-wrap:anywhere; }
  .protocolCard { display:flex;align-items:center;flex-wrap:wrap;gap:7px;padding:12px;border:1px solid var(--el-border-color);border-radius:8px;div { display:grid;flex:1;min-width:120px; } .el-button { margin-left:0; } }
}
.providerForm {
  label:not(.check,fieldset label) { display:grid;gap:5px;min-width:0; }
  .pair { display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px; }
  select,input[type=number],input[type=password] { min-width:0;width:100%;height:34px;border:1px solid var(--workbenchControlBorder,var(--el-border-color));border-radius:6px;padding:0 7px;background:var(--el-bg-color);color:inherit;font:inherit; }
  header,footer,.headerRow,.actions { display:flex;align-items:center;gap:6px;flex-wrap:wrap; h3,b { margin:0 auto 0 0; } .el-button { margin-left:0; } }
  .headerRow { flex-wrap:nowrap;.el-input { min-width:0; } }
  .advanced,.modelDetails { padding:9px 11px;border:1px solid var(--el-border-color);border-radius:8px;summary { cursor:pointer; small { margin-inline-start:8px; } } }
  .advanced > :not(summary) { margin-top:10px; }
  .modelRows,.modelBody { display:grid;gap:8px; } .modelBody { margin-top:10px; }
  .addModel { justify-self:start; }
  fieldset { display:flex;gap:5px 12px;flex-wrap:wrap;padding:0;border:0;margin:0;legend { color:var(--el-text-color-secondary);font-size:.75rem;margin-bottom:4px; } }
  .check,fieldset label { display:flex;align-items:center;gap:4px; }
  p.formError { color:var(--el-color-danger); }
}
</style>
