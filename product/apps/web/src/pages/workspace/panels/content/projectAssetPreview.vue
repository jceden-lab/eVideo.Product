<template>
  <figure class="projectAssetPreview" :class="{ compact, ready: status === 'ready' }">
    <img v-if="status === 'ready' && mode === 'image'" :src="url" :alt="name" />
    <videoPlayer v-else-if="status === 'ready' && mode === 'video'" :src="url" :label="`${name} 视频预览`" />
    <audio v-else-if="status === 'ready' && mode === 'audio'" :src="url" controls :aria-label="`${name} 音频预览`" />
    <div v-else class="assetNotice" :role="status === 'error' ? 'alert' : 'status'">{{ message }}</div>
  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { translate } from "@toonflow/i18n/vue";
import videoPlayer from "@/components/videoPlayer.vue";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { isSafeProjectRelativePath, sha256Hex } from "@/lib/editOutput";
import { previewModeForAsset, type ProjectContentAsset } from "@/lib/projectContentModel";

/**
 * 素材预览：只显示工程中真实登记、且确实能读到的文件。
 * 读取失败、文件缺失或与登记的 SHA-256 不一致时只显示原因，不显示占位图或任何虚构产物。
 */
const props = defineProps<{ directory: string; asset: ProjectContentAsset; name: string; compact?: boolean }>();

const status = ref<"loading" | "ready" | "error" | "unsupported">("loading");
const message = ref(translate("正在读取素材…"));
const url = ref("");
const mode = computed(() => previewModeForAsset(props.asset));
let objectUrl = "";

function clearObjectUrl() {
  if (!objectUrl) return;
  URL.revokeObjectURL(objectUrl);
  objectUrl = "";
  url.value = "";
}

function failureMessage(cause: unknown) {
  const response = (cause as { response?: { status?: number; data?: { message?: unknown } } } | undefined)?.response;
  const detail = typeof response?.data?.message === "string" ? response.data.message : "";
  if (response?.status === 404) return translate("素材文件不存在，可能已被移动或删除。");
  if (response?.status === 400 || response?.status === 403) return detail || translate("素材路径无效或无权访问。");
  return detail || (cause instanceof Error && cause.message ? cause.message : translate("读取素材失败。"));
}

function fallbackMime(asset: ProjectContentAsset) {
  return asset.kind === "image" ? "image/png" : asset.kind === "video" ? "video/mp4" : "audio/mpeg";
}

watch(() => [props.directory, props.asset.id, props.asset.path, props.asset.sha256] as const, async (_, __, cleanup) => {
  let active = true;
  cleanup(() => { active = false; clearObjectUrl(); });
  clearObjectUrl();
  if (mode.value === "none") {
    status.value = "unsupported";
    message.value = translate("这类素材只登记了文件，暂不支持直接预览。");
    return;
  }
  if (!isSafeProjectRelativePath(props.asset.path)) {
    status.value = "error";
    message.value = translate("素材路径无效，已停止预览。");
    return;
  }
  status.value = "loading";
  message.value = translate("正在读取素材…");
  try {
    const bytes = await useWorkspaceFiles(props.directory).read(props.asset.path);
    if (!active) return;
    if (props.asset.sha256) {
      const actual = (await sha256Hex(bytes)).toLowerCase();
      if (!active) return;
      if (actual !== props.asset.sha256.toLowerCase()) {
        status.value = "error";
        message.value = translate("素材文件与工程登记的记录不一致，已停止预览。");
        return;
      }
    }
    objectUrl = URL.createObjectURL(new Blob([bytes], { type: props.asset.mimeType || fallbackMime(props.asset) }));
    url.value = objectUrl;
    status.value = "ready";
    message.value = "";
  } catch (cause) {
    if (!active) return;
    status.value = "error";
    message.value = failureMessage(cause);
  }
}, { immediate: true });

onBeforeUnmount(clearObjectUrl);
</script>

<style scoped lang="scss">
.projectAssetPreview {
  margin: 0;
  display: grid;
  place-items: center;
  min-height: 120px;
  border-radius: var(--ui-radius);
  background: var(--el-fill-color-light);
  overflow: hidden;

  img {
    display: block;
    max-width: 100%;
    max-height: 320px;
    object-fit: contain;
  }

  video,
  :deep(.videoPlayer) { width: 100%; }

  audio { width: min(100%, 420px); margin: 12px; }

  &.compact {
    min-height: 84px;
    img { max-height: 132px; }
  }

  .assetNotice {
    padding: 14px 16px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
    text-align: center;
    overflow-wrap: anywhere;
  }
}
</style>
