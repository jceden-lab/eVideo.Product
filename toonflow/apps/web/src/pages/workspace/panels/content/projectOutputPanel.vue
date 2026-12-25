<template>
  <section class="outputPanel" aria-labelledby="projectOutputTitle">
    <header class="outputHead">
      <div>
        <span class="eyebrow">{{ translate("成片") }}</span>
        <h2 id="projectOutputTitle">{{ headline }}</h2>
      </div>
      <el-button v-if="plans.length" text size="small" :loading="loading" @click="refresh">{{ translate("刷新状态") }}</el-button>
    </header>

    <p v-if="error" class="outputProblem" role="alert">
      {{ error }}<el-button text size="small" @click="refresh">{{ translate("重新读取") }}</el-button>
    </p>

    <template v-else-if="!plans.length">
      <p v-if="loading" class="outputHint" role="status">{{ translate("正在读取剪辑计划…") }}</p>
      <p v-else class="outputHint">{{ translate("这个项目还没有剪辑计划。在「AI 创作」里提出剪辑要求并确认后，剪辑计划和成片状态会显示在这里。") }}</p>
    </template>

    <template v-else>
      <div v-if="latest" class="outputState">
        <el-tag size="small" :type="stageTagType(latest.stage)">{{ latest.stageLabel }}</el-tag>
        <span class="outputDetail">{{ latest.detail }}</span>
      </div>
      <el-progress v-if="latest?.stage === 'rendering'" :percentage="latest.percent" :strokeWidth="6" />

      <div v-if="output" class="outputDelivery">
        <projectAssetPreview v-if="outputAsset" :directory="directory" :asset="outputAsset" :name="outputAssetName" />
        <p v-else class="outputProblem" role="alert">
          {{ translate("工程里找不到这条剪辑计划登记的成片素材，它可能已被移动或删除；不会自动重新生成。") }}
        </p>
        <div class="outputActions">
          <el-button size="small" :loading="saving" :disabled="!outputAsset || saving" @click="saveOutput">{{ translate("另存成片…") }}</el-button>
          <el-button size="small" :disabled="!outputAsset" @click="revealOutput">{{ translate("在文件夹中定位") }}</el-button>
          <el-button size="small" :loading="exporting" @click="exportZip">{{ translate("导出项目 ZIP") }}</el-button>
        </div>
        <p v-if="actionError" class="outputProblem" role="alert">{{ actionError }}</p>
        <p class="outputHint">{{ translate("成片已经保存为项目素材，也会随项目一起导出。") }}</p>
      </div>

      <ul v-if="others.length" class="outputHistory">
        <li v-for="item in others" :key="item.planId">
          <span class="historyTitle" :title="item.title">{{ item.title }}</span>
          <span class="historyStage">{{ item.stageLabel }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { translate } from "@toonflow/i18n/vue";
import saveFile from "@/lib/saveFile";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import projectAssetPreview from "./projectAssetPreview.vue";
import { isSafeProjectRelativePath } from "@/lib/editOutput";
import { currentOutputSummary, summarizeEditOutputs, type EditOutputStage } from "@/lib/projectEditOutputs";
import { useProjectEditOutputs } from "@/lib/useProjectEditOutputs";
import { assetDisplayName, type ProjectContentAsset } from "@/lib/projectContentModel";
import { userFacingError } from "@/lib/userFacingError";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D6 / WP3）：项目内容视图里的成片与作品状态。
 * 只展示真实存在的剪辑计划与成片素材；渲染中自动轮询，结束后自动刷新项目内容。
 */
const props = defineProps<{ directory: string; assets: ProjectContentAsset[] }>();

const active = ref(true);
const { plans, loading, error, refresh } = useProjectEditOutputs(computed(() => props.directory), active);
const summary = computed(() => currentOutputSummary(plans.value));
const latest = computed(() => summary.value.latest);
const output = computed(() => summary.value.output);
const others = computed(() => summarizeEditOutputs(plans.value)
  .filter(item => item.planId !== latest.value?.planId)
  .slice(0, 3)
  .map(item => ({ planId: item.planId, title: item.title, stageLabel: item.stageLabel })));

const outputAsset = computed(() => {
  const id = output.value?.outputAssetId;
  return id ? props.assets.find(asset => asset.id === id) ?? null : null;
});
const outputAssetName = computed(() => {
  const asset = outputAsset.value;
  if (!asset) return "";
  return assetDisplayName(asset, props.assets.findIndex(item => item.id === asset.id));
});
const headline = computed(() => {
  if (error.value) return translate("成片状态暂时无法读取");
  if (!plans.value.length) return translate("还没有成片");
  if (output.value) return output.value.stageLabel;
  return latest.value?.stageLabel ?? translate("还没有成片");
});

function stageTagType(stage: EditOutputStage) {
  if (stage === "succeeded") return "success";
  if (stage === "failed" || stage === "interrupted") return "danger";
  if (stage === "rendering") return "warning";
  if (stage === "cancelled") return "info";
  return undefined;
}

const saving = ref(false);
const exporting = ref(false);
const actionError = ref("");

async function saveOutput() {
  const asset = outputAsset.value;
  if (!asset || saving.value) return;
  if (!isSafeProjectRelativePath(asset.path)) {
    actionError.value = translate("成片路径无效，已阻止保存。");
    return;
  }
  saving.value = true;
  actionError.value = "";
  try {
    const bytes = await useWorkspaceFiles(props.directory).read(asset.path);
    await saveFile(new Blob([bytes], { type: asset.mimeType || "video/mp4" }), asset.path.split("/").pop() || "eVideo-成片.mp4");
  } catch (cause) {
    actionError.value = userFacingError(cause, translate("保存成片失败，请重试。"));
  } finally {
    saving.value = false;
  }
}

async function revealOutput() {
  const asset = outputAsset.value;
  if (!asset) return;
  if (!isSafeProjectRelativePath(asset.path)) {
    actionError.value = translate("成片路径无效，已阻止定位。");
    return;
  }
  actionError.value = "";
  try {
    await useWorkspaceFiles(props.directory).reveal(asset.path);
  } catch (cause) {
    actionError.value = userFacingError(cause, translate("定位成片失败，请重试。"));
  }
}

async function exportZip() {
  if (exporting.value) return;
  exporting.value = true;
  actionError.value = "";
  try {
    const blob = await useWorkspaceFiles(props.directory).exportZip();
    const name = props.directory.split(/[\\/]/).filter(Boolean).pop() ?? "eVideo-project";
    await saveFile(blob, `${name}.zip`);
  } catch (cause) {
    actionError.value = userFacingError(cause, translate("导出项目失败，请重试。"));
  } finally {
    exporting.value = false;
  }
}
</script>

<style scoped lang="scss">
.outputPanel {
  display: grid;
  gap: 10px;
  padding: 16px 18px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--ui-radius-large);
  background: var(--el-bg-color);

  .outputHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; h2 { margin: 4px 0 0; font-size: 16px; } }
  .eyebrow { color: var(--el-text-color-secondary); font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
  .outputState { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .outputDetail { color: var(--el-text-color-regular); font-size: 13px; overflow-wrap: anywhere; }
  .outputHint { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
  .outputProblem { margin: 0; color: var(--el-color-danger); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
  .outputDelivery { display: grid; gap: 8px; }
  .outputActions { display: flex; flex-wrap: wrap; gap: 8px; }
  .outputHistory {
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 4px;
    li { display: flex; justify-content: space-between; gap: 8px; color: var(--el-text-color-secondary); font-size: 12px; }
    .historyTitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }
}
</style>
