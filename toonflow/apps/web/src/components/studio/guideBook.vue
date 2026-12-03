<template>
  <section v-if="inline" class="guideBook" aria-label="本地创作指南">
    <el-collapse accordion>
      <el-collapse-item v-for="item in guides.slice(0, 2)" :key="item.title" :title="item.title" :name="item.title">{{ item.text }}</el-collapse-item>
    </el-collapse>
  </section>
  <el-popover v-else v-model:visible="visible" trigger="click" placement="bottom-end" :width="280" :popperStyle="{ maxWidth: 'calc(100vw - 16px)' }">
    <template #reference>
      <button class="guideTrigger" type="button" title="帮助" aria-label="帮助" :aria-expanded="visible">
        <icon-help v-if="simple" :size="18" /><cloudMotion v-else label="" :lightInk="false" />
      </button>
    </template>
    <section class="guideBook" aria-label="本地创作指南">
      <strong>创作指南</strong>
      <el-collapse accordion>
        <el-collapse-item v-for="item in simple ? guides.slice(0,2) : guides" :key="item.title" :title="item.title" :name="item.title">{{ item.text }}</el-collapse-item>
      </el-collapse>
      <label v-if="!simple">
        <el-switch :modelValue="uiSettings.edenGuide" @change="(v) => updateUiSettings({ edenGuide: v === true })" />
        使用 eden 字母向导
      </label>
    </section>
  </el-popover>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { IconHelp } from "@tabler/icons-vue";
import { uiSettings, updateUiSettings } from "@/stores/settings";
import cloudMotion from "./cloudMotion.vue";
const visible = ref(false);
defineProps<{ simple?: boolean; inline?: boolean }>();
const guides = [
  { title: "写分镜", text: "在画布点击「添加节点」，选择文本节点，点「编辑」写下主体、动作、景别与时长。" },
  { title: "导入首帧", text: "将自己的图片拖到画布，或在「添加节点」中选择上传。导入后会显示图片节点。" },
  { title: "从分镜到交接", text: "在「故事板」选镜并保存正文。可关联主体、比较并明确采用画面版本，或为已有白模试摆机位；机位不会改变采用版。在「剧集交接」按集登记交给下一岗位的依据。" },
  { title: "找回最近项目", text: "返回创作首页，点最近项目的「继续创作」。也可以在侧栏的「项目列表」中选择其他工作目录。" },
];
</script>
<style scoped lang="scss">
.guideTrigger {
  color: var(--el-text-color-regular);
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
