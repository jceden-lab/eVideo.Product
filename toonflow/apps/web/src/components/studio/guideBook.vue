<template>
  <section v-if="inline" class="guideBook" aria-label="创作指南">
    <p v-if="windowsInternalAlpha" class="guideBoundary">AI 创作生成的内容保存在当前项目中，与画布内容分别独立保存，目前不会自动同步。</p>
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
    <section class="guideBook" aria-label="创作指南">
      <strong>创作指南</strong>
      <p v-if="windowsInternalAlpha" class="guideBoundary">AI 创作生成的内容保存在当前项目中，与画布内容分别独立保存，目前不会自动同步。</p>
      <el-collapse accordion>
        <el-collapse-item v-for="item in simple ? guides.slice(0,2) : guides" :key="item.title" :title="item.title" :name="item.title">{{ item.text }}</el-collapse-item>
      </el-collapse>
      <section v-if="windowsInternalAlpha && tourCampaigns.length" class="tourReplay" aria-label="新手导览">
        <strong>新手导览</strong>
        <p class="guideBoundary">导览会一步一步介绍界面上的真实入口，期间不能操作业务功能。重播不会改动项目内容，也不会重置自动播放记录。</p>
        <div class="tourButtons">
          <el-button v-for="campaign in tourCampaigns" :key="campaign.id" size="small" :disabled="tourActive" @click="replay(campaign.id)">{{ translate(campaign.title) }}</el-button>
        </div>
      </section>
      <label v-if="!simple">
        <el-switch :modelValue="uiSettings.edenGuide" @change="(v) => updateUiSettings({ edenGuide: v === true })" />
        使用 eden 字母向导
      </label>
    </section>
  </el-popover>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { translate } from "@toonflow/i18n/vue";
import { IconHelp } from "@tabler/icons-vue";
import { windowsInternalAlpha } from "@toonflow/assets/productBrand";
import { uiSettings, updateUiSettings } from "@/stores/settings";
import cloudMotion from "./cloudMotion.vue";
import { startTour, tourActive, tourReplayMenu } from "@/lib/tour";
const visible = ref(false);
const tourCampaigns = computed(() => tourReplayMenu());
async function replay(campaignId: string) {
  visible.value = false;
  await startTour(campaignId, { manual: true });
}
defineProps<{ simple?: boolean; inline?: boolean }>();
const guides = computed(() => [
  windowsInternalAlpha
    ? { title: translate("写分镜"), text: translate("在画布点击「添加节点」，选择文本节点，点「编辑」写下主体、动作、景别与时长。内容只保存在画布中，不会自动同步到 AI 创作。") }
    : { title: translate("写分镜"), text: translate("在画布点击「添加节点」，选择文本节点，点「编辑」写下主体、动作、景别与时长。") },
  windowsInternalAlpha
    ? { title: translate("导入首帧"), text: translate("将自己的图片拖到画布，或在「添加节点」中选择上传，导入后会显示图片节点。图片保存在画布中，不会自动同步到 AI 创作。") }
    : { title: translate("导入首帧"), text: translate("将自己的图片拖到画布，或在「添加节点」中选择上传。导入后会显示图片节点。") },
  windowsInternalAlpha
    ? { title: translate("故事板"), text: translate("当前版本暂未显示「故事板 · 分镜索引」入口；故事板内容与 AI 创作内容分别独立保存，目前不会自动同步。") }
    : { title: translate("从分镜到交接"), text: translate("在「故事板」选镜并保存正文。可关联主体、比较并明确采用画面版本，或为已有白模试摆机位；机位不会改变采用版。在「剧集交接」按集登记交给下一岗位的依据。") },
  { title: translate("找回最近项目"), text: translate("返回创作首页，点最近项目的「继续创作」。也可以在侧栏的「项目列表」中选择其他工作目录。") },
]);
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
  .guideBoundary {
    margin: 0;
    padding: 8px 10px;
    box-sizing: border-box;
    border-radius: 6px;
    background: var(--el-fill-color-lighter);
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }
  .tourReplay {
    display: grid;
    gap: 6px;
    padding-top: 6px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
  .tourButtons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    :deep(.el-button + .el-button) { margin-inline-start: 0; }
  }
}
</style>
