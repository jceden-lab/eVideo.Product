<template>
  <div v-if="windowsInternalAlpha" class="modelLoginGuide" role="status">暂无可用模型</div>
  <div v-else class="modelLoginGuide">
    <span>登录 Toonflow 后即可使用官方模型，无需手动配置 API Key。</span>
    <el-button type="primary" size="small" @click.stop="openLogin">前往登录</el-button>
  </div>
</template>

<script setup lang="ts">
import { inject } from "vue";
import { windowsInternalAlpha } from '@toonflow/assets/productBrand';

const emit = defineEmits<{ login: [] }>();
const openSettingsPanel = inject<(id: string) => void>("openSettingsPanel");

function openLogin() {
  emit("login");
  openSettingsPanel?.("account");
}
</script>

<style lang="scss" scoped>
.modelLoginGuide {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 16px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
  white-space: normal;
}
</style>
