<template>
  <el-popover v-model:visible="visible" trigger="click" placement="bottom-end" :width="280" :popperStyle="{ maxWidth: 'calc(100vw - 16px)' }">
    <template #reference>
      <button class="guideTrigger" type="button" title="本地创作指南" aria-label="本地创作指南" :aria-expanded="visible">
        <cloudMotion label="" :lightInk="false" />
      </button>
    </template>
    <section class="guideBook" aria-label="本地创作指南">
      <strong>本地创作指南</strong>
      <small>只显示操作说明，不发送消息。</small>
      <el-collapse accordion>
        <el-collapse-item v-for="item in guides" :key="item.title" :title="item.title" :name="item.title">{{ item.text }}</el-collapse-item>
      </el-collapse>
      <label>
        <el-switch :modelValue="uiSettings.edenGuide" @change="(v) => updateUiSettings({ edenGuide: v === true })" />
        使用 eden 字母向导
      </label>
    </section>
  </el-popover>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { uiSettings, updateUiSettings } from "@/stores/settings";
import cloudMotion from "./cloudMotion.vue";
const visible = ref(false);
const guides = [
  { title: "写分镜", text: "在画布点击「添加节点」，选择文本节点，点「编辑」写下主体、动作、景别与时长。" },
  { title: "导入首帧", text: "将自己的图片拖到画布，或在「添加节点」中选择上传。导入后会显示图片节点。" },
  { title: "找回最近项目", text: "返回创作首页，点最近项目的「继续创作」。也可以在侧栏的「项目」中选择其他工作目录。" },
];
</script>
<style scoped lang="scss">
.guideTrigger {
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0;
  width: 40px;
  min-width: 28px;
  height: 30px;
  border-radius: 5px;
  &:hover,
  &:focus-visible {
    background: var(--el-fill-color);
  }
  .cloudMotion {
    width: 100%;
    height: 30px;
  }
}
.guideBook {
  display: grid;
  gap: 8px;
  small {
    color: var(--el-text-color-secondary);
  }
  label {
    font-size: 12px;
  }
}
</style>
