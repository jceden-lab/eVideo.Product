<template>
  <el-dialog
    :modelValue="visible"
    :title="translate('登记本机视频')"
    width="min(560px, 94vw)"
    alignCenter
    appendToBody
    :closeOnClickModal="!busy"
    :closeOnPressEscape="!busy"
    :showClose="!busy"
    @update:modelValue="onVisibleChange">
    <div class="localVideo">
      <p class="hint">
        {{ translate("登记会把项目里的一个视频文件记录为「项目素材」。登记后它会出现在左侧「素材」里，可以在剪辑计划中选作片段素材；不会上传到任何地方，也不会修改视频内容。") }}
      </p>
      <section class="pick">
        <span class="pickLabel">{{ translate("选择本机视频文件") }}</span>
        <input ref="fileInput" class="fileInput" type="file" :accept="localVideoAccept" hidden @change="onPick" />
        <el-button :disabled="busy" @click="fileInput?.click()">{{ translate("选择视频文件…") }}</el-button>
        <span v-if="picked" class="pickedName" :title="picked.name">{{ picked.name }} · {{ formatVideoSize(picked.size) }}</span>
        <span v-else class="pickedName muted">{{ translate("还没有选择文件") }}</span>
      </section>
      <p v-if="checkMessage" class="problem" role="alert">{{ checkMessage }}</p>
      <section v-if="scanning || candidates.length" class="candidates">
        <span class="pickLabel">{{ translate("或者登记项目里已有的视频") }}</span>
        <p v-if="scanning" class="hint" role="status">{{ translate("正在查看项目里的视频文件…") }}</p>
        <ul v-else>
          <li v-for="path in candidates" :key="path">
            <span :title="path">{{ path }}</span>
            <el-button size="small" :disabled="busy" @click="registerExisting(path)">{{ translate("登记") }}</el-button>
          </li>
        </ul>
      </section>
      <p v-if="error" class="problem" role="alert">{{ error }}</p>
    </div>
    <template #footer>
      <el-button :disabled="busy" @click="close">{{ translate("取消") }}</el-button>
      <el-button type="primary" :loading="busy" :disabled="!picked || !!checkMessage" @click="registerPicked">{{ translate("登记为项目素材") }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { translate } from "@toonflow/i18n/vue";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { registerProjectAsset } from "@/lib/projectModel";
import {
  checkLocalVideoFile, formatVideoSize, isExclusiveWriteConflict, localVideoAccept, registrationFailureMessage, unregisteredProjectVideos,
  videoAssetTargetPath, type LocalVideoFileInfo, type ProjectFileEntry,
} from "@/lib/localVideoRegistration";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D2）：本机用户视频登记。
 *
 * 流程完全复用现有安全接口：先把选中的视频以独占写入放进项目内 assets/videos/，
 * 再调用 POST /api/project/registerAsset 由服务端决定素材类型、哈希与工程 revision。
 * 取消、无效文件、重复登记、并发冲突与失败都有明确反馈；不建设完整素材管理器。
 */

const props = defineProps<{ modelValue: boolean; directory: string; revision: number; registeredPaths: string[] }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean]; registered: [path: string] }>();

const visible = computed(() => props.modelValue);
const busy = ref(false);
const scanning = ref(false);
const error = ref("");
const checkMessage = ref("");
const picked = ref<File | null>(null);
const pickedInfo = ref<LocalVideoFileInfo | null>(null);
const fileInput = ref<HTMLInputElement>();
const candidates = ref<string[]>([]);
/** 项目里当前已有的全部文件路径（含尚未登记的文件），用来生成不重复的目标文件名。 */
const existingPaths = ref<string[]>([]);

function reset() {
  picked.value = null;
  pickedInfo.value = null;
  checkMessage.value = "";
  error.value = "";
  if (fileInput.value) fileInput.value.value = "";
}

function close() {
  if (busy.value) return;
  emit("update:modelValue", false);
}

function onVisibleChange(value: boolean) {
  if (!value) close();
}

function onPick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  error.value = "";
  if (!file) { picked.value = null; pickedInfo.value = null; checkMessage.value = ""; return; }
  const info = { name: file.name, type: file.type, size: file.size };
  const check = checkLocalVideoFile(info);
  pickedInfo.value = info;
  if (!check.ok) {
    picked.value = null;
    checkMessage.value = check.message;
    return;
  }
  checkMessage.value = "";
  picked.value = file;
}

async function collectProjectVideos() {
  const files = useWorkspaceFiles(props.directory);
  const entries: ProjectFileEntry[] = [];
  const queue = [""];
  let visited = 0;
  while (queue.length && visited < 60) {
    const path = queue.shift()!;
    visited += 1;
    const listed = await files.list(path);
    for (const entry of listed.entries) {
      entries.push({ name: entry.name, path: entry.path, type: entry.type });
      const hidden = /^\.(agent|evideo-render)(\/|$)/.test(entry.path);
      if (entry.type === "directory" && !hidden && entry.path.split("/").length < 4) queue.push(entry.path);
    }
  }
  return entries;
}

async function scan() {
  if (!props.directory) return;
  scanning.value = true;
  try {
    const entries = await collectProjectVideos();
    existingPaths.value = entries.map(entry => entry.path);
    candidates.value = unregisteredProjectVideos(entries, props.registeredPaths);
  } catch (cause) {
    candidates.value = [];
    error.value = registrationFailureMessage(cause, translate("读取项目文件列表失败，请稍后重试。"));
  } finally {
    scanning.value = false;
  }
}

async function registerPath(path: string) {
  await registerProjectAsset(props.directory, props.revision, path);
  ElMessage.success(translate("视频已登记为项目素材"));
  emit("registered", path);
}

async function registerExisting(path: string) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await registerPath(path);
    reset();
    emit("update:modelValue", false);
  } catch (cause) {
    error.value = registrationFailureMessage(cause, translate("登记视频失败，请重试。"));
    await scan();
  } finally {
    busy.value = false;
  }
}

async function registerPicked() {
  const file = picked.value;
  const info = pickedInfo.value;
  if (busy.value || !file || !info) return;
  const check = checkLocalVideoFile({ ...info, size: file.size });
  if (!check.ok) { checkMessage.value = check.message; return; }
  // 已登记素材 + 项目里已有的同名文件（哪怕还没登记）都要避开，不能覆盖。
  const takenPaths = () => [...props.registeredPaths, ...existingPaths.value];
  let target = videoAssetTargetPath(file.name, takenPaths());
  if (!target) { error.value = translate("无法为这个视频生成项目内的文件名，请重命名后再试。"); return; }
  busy.value = true;
  error.value = "";
  let copied = "";
  try {
    for (let attempt = 0; attempt < 3 && target; attempt += 1) {
      try {
        await useWorkspaceFiles(props.directory).write(target, file, true);
        copied = target;
        break;
      } catch (cause) {
        // 独占写入撞到同名文件：名字在计算之后被占用了（别的窗口同时登记，或磁盘上已有同名文件）。
        // 原有文件不会被覆盖，这里换下一个不重复的名字重试。
        if (!isExclusiveWriteConflict(cause)) throw cause;
        existingPaths.value = [...existingPaths.value, target];
        target = videoAssetTargetPath(file.name, takenPaths());
      }
    }
    if (!copied) { error.value = translate("无法为这个视频生成项目内的文件名，请重命名后再试。"); return; }
    await registerPath(copied);
    reset();
    emit("update:modelValue", false);
  } catch (cause) {
    error.value = copied
      ? translate("视频已复制到项目（{0}），但还没有登记为素材：{1}", [copied, registrationFailureMessage(cause, translate("请稍后重试。"))])
      : registrationFailureMessage(cause, translate("登记视频失败，请重试。"));
    await scan();
  } finally {
    busy.value = false;
  }
}

watch(() => props.modelValue, value => {
  if (!value) { reset(); candidates.value = []; existingPaths.value = []; return; }
  void scan();
});
</script>

<style scoped lang="scss">
.localVideo {
  display: grid;
  gap: 12px;
  font-size: 13px;
  line-height: 1.7;
  .hint { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; }
  .pick { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .pickLabel { color: var(--el-text-color-regular); font-size: 12px; font-weight: 600; }
  .pickedName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--el-text-color-regular); font-size: 12px; }
  .pickedName.muted { color: var(--el-text-color-placeholder); }
  .problem { margin: 0; color: var(--el-color-danger); font-size: 12px; overflow-wrap: anywhere; }
  .candidates {
    display: grid;
    gap: 6px;
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; max-height: 180px; overflow: auto; }
    li { display: flex; align-items: center; gap: 8px; padding: 4px 8px; border: 1px solid var(--el-border-color-lighter); border-radius: var(--ui-radius); }
    li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  }
}
</style>
