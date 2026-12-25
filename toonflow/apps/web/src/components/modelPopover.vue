<template>
  <div class="modelPopover">
    <el-popover
      v-model:visible="visible"
      trigger="click"
      placement="top-start"
      :width="340"
      :offset="10"
      :showArrow="false"
      popperClass="agentModelPopover"
      :popperStyle="{ padding: '20px', maxWidth: 'calc(100vw - 24px)' }">
      <template #reference>
        <el-button class="modelButton" text :disabled="controlsDisabled" aria-label="模型与思考强度设置" :title="modelButtonTitle">
          <modelIcon v-if="selectedModelChoice" :model="selectedModelChoice.modelId" :size="14" />
          <span v-if="selectedModelChoice" class="aiBadge" :class="{ synthetic: selectedModelChoice.executionKind === 'synthetic' }">{{ aiBadgeLabel }}</span>
          <modelLabel class="modelName" :label="selectedModelChoice?.label ?? chatCatalogLabel" :providerId="selectedModelChoice?.providerId" />
          <template v-if="reasoningLevels.length">
            ·
            <span class="reasoningLabel">{{ reasoningLabel }}</span>
          </template>
          <component :is="visible ? IconChevronUp : IconChevronDown" :size="14" aria-hidden="true" />
        </el-button>
      </template>
      <el-form class="modelOptions" labelPosition="top">
        <el-form-item label="模型">
          <el-select :modelValue="selectedModelChoice ? selectedModel : ''" filterable :disabled="controlsDisabled" :teleported="false" placeholder="选择模型" aria-label="选择模型" :noDataText="chatCatalogLabel" @update:modelValue="selectedModel = $event" @change="reasoningEffort = ''">
            <template #prefix><modelIcon v-if="selectedModelChoice" :model="selectedModelChoice.modelId" :size="18" /></template>
            <template #label="{ label }"><modelLabel :label="label" :providerId="selectedModelChoice?.providerId" /></template>
            <template v-if="!modelChoices.length" #empty>
              <modelLoginGuide v-if="!windowsInternalAlpha && !multiTenantEnabled && !toonflowAccountToken && openSettingsPanel" @login="visible = false" />
              <div v-else-if="windowsInternalAlpha" class="catalogGuide" role="status">
                <span>{{ chatCatalogLabel }}</span>
                <small>请先在「设置 → 模型」中添加对话模型连接并填写 API Key，再回到这里选择模型。</small>
                <el-button v-if="openSettingsPanel" type="primary" size="small" @click="openModelSettings">前往模型设置</el-button>
              </div>
              <div v-else class="catalogEmpty">{{ chatCatalogLabel }}</div>
            </template>
            <el-option-group v-for="provider in modelGroups" :key="provider.id" :label="provider.label">
              <el-option v-for="model in provider.models" :key="model.value" :label="model.label" :value="model.value" :disabled="model.credentialStatus === 'missing' || model.credentialStatus === 'unavailable'">
                <div class="modelOption">
                  <modelIcon :model="model.modelId" :size="16" />
                  <modelLabel class="modelOptionLabel" :label="model.label" :providerId="provider.id" />
                  <small v-if="model.credentialStatus === 'missing'">凭据缺失</small>
                  <small v-else-if="model.credentialStatus === 'unavailable'">凭据不可用</small>
                </div>
              </el-option>
            </el-option-group>
          </el-select>
        </el-form-item>
        <p v-if="selectedModelChoice" class="modelScopeHint" role="note">{{ aiScopeHint }}</p>
        <el-form-item v-if="reasoningLevels.length" label="思考强度">
          <div class="reasoningSettings">
            <div class="reasoningGrid" role="radiogroup" aria-label="思考强度" :aria-describedby="`${reasoningId}Hint`" :style="{ gridTemplateColumns: `repeat(${reasoningColumns}, minmax(0, 1fr))` }">
              <label v-for="option in reasoningOptions" :key="option.value" class="reasoningOption">
                <input v-model="reasoningEffort" type="radio" :name="reasoningId" :value="option.value" :disabled="controlsDisabled" />
                <span class="reasoningOptionLabel">{{ option.label }}</span>
              </label>
            </div>
            <div :id="`${reasoningId}Hint`" class="reasoningHint">默认由模型决定</div>
          </div>
        </el-form-item>
      </el-form>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, useId, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-vue";
import { modelIcon } from "@toonflow/model-icons";
import { useNodeModelSelection } from "@toonflow/nodes-scaffold/nodeAi";
import modelLabel from "@toonflow/node-shared/modelLabel";
import type { ThinkingLevel } from "@toonflow/server/modelReasoning";
import { chatCatalogLabel, chatCatalogLoading, modelChoices, multiTenantEnabled, refreshModelChoices, toonflowAccountToken } from "@/stores/settings";
import modelLoginGuide from "./modelLoginGuide.vue";
import { windowsInternalAlpha } from '@toonflow/assets/productBrand';

const selectedModel = defineModel<string>({ default: "" });
const reasoningEffort = defineModel<string>("reasoningEffort", { default: "" });
const props = withDefaults(defineProps<{ active?: boolean; disabled?: boolean }>(), { active: true, disabled: false });
const visible = ref(false);
const controlsDisabled = computed(() => props.disabled || chatCatalogLoading.value);
const openSettingsPanel = inject<(id: string) => void>("openSettingsPanel");
const reasoningId = useId();
const reasoningLabels = computed<Record<ThinkingLevel, string>>(() => ({
  off: translate("关闭"), minimal: translate("最小"), low: translate("低"), medium: translate("中"),
  high: translate("高"), xhigh: translate("极高"), max: translate("最高"),
}));
const selectedModelChoice = useNodeModelSelection(modelChoices, selectedModel);
const modelGroups = computed(() => {
  const groups = new Map<string, { id: string; label: string; models: Array<(typeof modelChoices.value)[number]> }>();
  for (const model of modelChoices.value) {
    const group = groups.get(model.providerId);
    if (group) group.models.push(model);
    else groups.set(model.providerId, { id: model.providerId, label: model.providerLabel, models: [model] });
  }
  return [...groups.values()];
});
const reasoningLevels = computed(() => selectedModelChoice.value?.reasoningLevels ?? []);
const aiBadgeLabel = computed(() => selectedModelChoice.value?.executionKind === "synthetic" ? translate("本机合成") : translate("真实 AI"));
// 按钮较窄时名称会被省略号截断，悬停提示给出完整名称与来源，不增加布局宽度。
const modelButtonTitle = computed(() => {
  const choice = selectedModelChoice.value;
  return choice ? `${choice.label} · ${aiBadgeLabel.value}` : chatCatalogLabel.value;
});
const aiScopeHint = computed(() => selectedModelChoice.value?.executionKind === "synthetic"
  ? translate("当前使用本机合成模型：只用于工程测试，不会连接任何外部模型服务。")
  : translate("当前使用真实 AI 对话：消息会发送到你在「设置 → 模型」中配置的模型服务。"));
function openModelSettings() {
  visible.value = false;
  openSettingsPanel?.("modelCatalog");
}
const reasoningOptions = computed(() => [{ label: translate("默认"), value: "" }, ...reasoningLevels.value.map(value => ({ label: reasoningLabels.value[value], value }))]);
const reasoningColumns = computed(() => Math.min(4, reasoningOptions.value.length > 4 ? Math.ceil(reasoningOptions.value.length / 2) : reasoningOptions.value.length));
const reasoningLabel = computed(() => reasoningOptions.value.find(item => item.value === reasoningEffort.value)?.label ?? translate("默认"));

watch(modelChoices, items => {
  if (selectedModelChoice.value) return;
  const next = windowsInternalAlpha
    ? items.find(item => item.isDefault && item.credentialStatus === "stored")?.value
    : items[0]?.value;
  selectedModel.value = next ?? "";
}, { immediate: true });
watch([() => selectedModelChoice.value?.reasoningLevels, reasoningEffort], ([levels, effort]) => {
  if (levels && effort && !levels.includes(effort as ThinkingLevel)) reasoningEffort.value = "";
}, { immediate: true, flush: "post" });
watch(() => !props.active || props.disabled, close => { if (close) visible.value = false; });
watch(visible, value => { if (value) void refreshModelChoices().catch(() => {}); });
</script>

<style lang="scss">
.modelPopover {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;

  .modelButton {
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    height: 28px;
    padding: 0 8px;
    color: var(--el-text-color-regular);

    > span {
      display: flex;
      gap: 6px;
      min-width: 0;
    }
    svg {
      flex-shrink: 0;
    }

    .reasoningLabel {
      flex-shrink: 0;
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    .modelName {
      min-width: 64px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: left;
    }

    .aiBadge {
      flex-shrink: 0;
      padding: 0 6px;
      border-radius: 8px;
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      font-size: 11px;
      line-height: 18px;

      &.synthetic {
        background: var(--el-fill-color-light);
        color: var(--el-text-color-secondary);
      }
    }
  }
}

@media (max-width: 640px) {
  .modelPopover .modelButton .modelName { min-width: 0; }
}

.agentModelPopover {
  .modelOptions {
    .el-form-item {
      margin-bottom: 20px;

      &:last-child {
        margin-bottom: 0;
      }
      .el-form-item__label {
        margin-bottom: 8px;
        font-weight: 500;
        color: var(--el-text-color-primary);
      }
      .el-select {
        width: 100%;

        .modelOption {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;

          .modelOptionLabel {
            flex: 1;
          }

          small {
            flex: none;
            color: var(--el-text-color-secondary);
            font-size: 11px;
          }
        }
      }
      .reasoningSettings {
        width: 100%;

        .reasoningGrid {
          display: grid;
          gap: 6px;

          .reasoningOption {
            position: relative;
            min-width: 0;

            input {
              position: absolute;
              width: 1px;
              height: 1px;
              overflow: hidden;
              clip-path: inset(50%);

              &:checked + .reasoningOptionLabel {
                border-color: var(--el-color-primary-light-5);
                background: var(--el-color-primary-light-9);
                color: var(--el-color-primary);
                font-weight: 600;
              }
              &:focus-visible + .reasoningOptionLabel {
                outline: 2px solid var(--el-color-primary);
                outline-offset: 2px;
              }
              &:disabled + .reasoningOptionLabel {
                opacity: .5;
                cursor: not-allowed;
              }
            }
            .reasoningOptionLabel {
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 32px;
              padding: 4px 8px;
              border: 1px solid var(--el-border-color-lighter);
              border-radius: var(--el-border-radius-base);
              background: var(--el-fill-color-light);
              color: var(--el-text-color-regular);
              font-size: 12px;
              line-height: 20px;
              cursor: pointer;
              transition: background-color .15s, border-color .15s, color .15s;
            }
            &:hover input:not(:disabled) + .reasoningOptionLabel {
              border-color: var(--el-color-primary-light-5);
              color: var(--el-color-primary);
            }
          }
        }
        .reasoningHint {
          margin-top: 8px;
          color: var(--el-text-color-secondary);
          font-size: 12px;
          line-height: 18px;
        }
      }
    }
  }
}

.catalogEmpty {
  padding: 8px 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  text-align: center;
}

.catalogGuide {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 12px 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
  white-space: normal;

  small {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.modelScopeHint {
  margin: -6px 0 16px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}
</style>
