<template>
  <div class="agentConversation">
    <messageList
      :messages="messages"
      :directory="directory"
      :active="active"
      :disabled="disabled"
      :locked="locked"
      :busy="busy"
      :remoteRunning="remoteRunning"
      :compacting="compacting"
      :editingId="editingId"
      :deletingId="deletingId"
      :branchingId="branchingId"
      :voiceActive="voiceActive"
      @fillPrompt="input?.fillPrompt($event)"
      @copy="copyMessage"
      @edit="input?.editMessage($event)"
      @branch="!locked && !remoteRunning && emit('branch', $event)"
      @delete="deleteMessage"
      @planApproved="executeApprovedPlan"
      @cancelEdit="input?.cancelEdit()" />
    <div v-if="compacting" class="compactionStatus" role="status">
      <el-icon class="is-loading" aria-hidden="true"><icon-loader-2 :size="14" /></el-icon>
      <span>正在压缩上下文…</span>
    </div>
    <div v-if="resumeNotice" class="resumeNotice" role="status">
      <icon-alert-triangle :size="15" aria-hidden="true" />
      <span v-if="resumeNotice === 'running'">{{ translate("上一次回复仍在进行中，界面刷新后无法显示实时进度。稍后可以点「重新读取对话」查看结果。") }}</span>
      <span v-else>{{ translate("上一次回复没有正常结束（应用刷新或重启导致中断）。需要的话请重新发送你的要求。") }}</span>
      <el-button text size="small" :loading="reloading" @click="reloadSession">{{ translate("重新读取对话") }}</el-button>
    </div>
    <section v-if="queuedMessages.length" class="messageQueue" aria-label="排队消息">
      <div v-for="message in queuedMessages" :key="message.id" class="queueMessage">
        <icon-list-details class="queueIcon" :size="14" aria-hidden="true" />
        <p class="queueContent" :title="message.content">{{ message.content }}</p>
        <div class="queueActions">
          <el-button class="queueSteer" text size="small" :disabled="queueLocked" :loading="queueAction?.id === message.id && queueAction.type === 'steer'" title="发送引导，按这条消息继续当前任务，已完成的操作不会撤销" @click="updateQueuedMessage(message, 'steer')">
            <icon-corner-down-right v-if="!(queueAction?.id === message.id && queueAction.type === 'steer')" :size="14" aria-hidden="true" />
            <span>引导</span>
          </el-button>
          <el-button class="queueIconButton" text circle :disabled="queueLocked" :loading="queueAction?.id === message.id && queueAction.type === 'delete'" aria-label="删除排队消息" title="删除" @click="updateQueuedMessage(message, 'delete')"><icon-trash v-if="!(queueAction?.id === message.id && queueAction.type === 'delete')" :size="14" /></el-button>
          <el-button class="queueIconButton" text circle :disabled="queueLocked" :loading="queueAction?.id === message.id && queueAction.type === 'edit'" aria-label="编辑排队消息" title="编辑，暂时移出队列" @click="updateQueuedMessage(message, 'edit')"><icon-pencil v-if="!(queueAction?.id === message.id && queueAction.type === 'edit')" :size="14" /></el-button>
        </div>
      </div>
    </section>
    <messageInput
      ref="input"
      v-model:selectedModel="selectedModel"
      v-model:reasoningEffort="reasoningEffort"
      v-model:editingId="editingId"
      v-model:voiceActive="voiceActive"
      v-model:restoringAttachment="restoringAttachment"
      :active="active"
      :disabled="disabled || compacting || (busy && (!sessionFile || !remoteRunning))"
      :busy="busy"
      :submitting="submitting"
      :remoteRunning="remoteRunning"
      :stopping="stopping || projectStops > 0"
      :deletingId="deletingId"
      :directory="directory"
      :contextUsage="contextUsage"
      :stats="stats"
      :contextWindow="contextWindow"
      @submit="submitMessage"
      @stop="stopMessage" />
  </div>
</template>

<script setup lang="ts">
import { locale, translate } from "@toonflow/i18n/vue";
import { computed, inject, onBeforeUnmount, reactive, ref, watch } from "vue";
import axios from "axios";
import { IconAlertTriangle, IconCornerDownRight, IconListDetails, IconLoader2, IconPencil, IconTrash } from "@tabler/icons-vue";
import { ElMessage } from "element-plus";
import { getReadableFileExtension, getReadableFileMimeType } from "@toonflow/server/documentFormats";
import { useNodeModelSelection } from "@toonflow/nodes-scaffold/nodeAi";
import useWorkspaceFiles from "@/lib/workspaceFiles";
import { onAgentStopped, stopAgent } from "@/lib/agentControl";
import { writeClipboardText } from "@/lib/clipboard";
import { showNotification } from "@/lib/notification";
import { userFacingError } from "@/lib/userFacingError";
import { productDisplayName } from "@/lib/productIdentity";
import anonymousData from "@/lib/anonymousData";
import { modelChoices, refreshModelChoices } from "@/stores/settings";
import { useWorkspaceStore } from "@/stores/workspace";
import type { AgentAttachment, AgentConversation, AgentMessage } from "./types";
import type { AgentEvent, AgentQueue, AgentQueuedMessage } from "@toonflow/server/agent/types";
import { createConversationStream, createReplyStream, readAgentEvents } from "./replyStream";
import { isProjectContentChangedEvent, projectContentUpdatedEvent } from "@/lib/projectContentModel";
import { mentionPlainText } from "./mentionText";
import type { CanvasContext } from "@toonflow/tool-canvas/runtime";
import messageList from "./conversation/messageList.vue";
import messageInput from "./conversation/messageInput.vue";

const props = defineProps<{ active: boolean; initialSession: AgentConversation | null; initialModel?: string; sessionFile?: string; disabled: boolean; branchingId?: string }>();
const emit = defineEmits<{ session: [file: string]; sent: [prompt: string]; event: [event: AgentEvent]; branch: [message: AgentMessage] }>();
const workspaceStore = useWorkspaceStore();
const directory = workspaceStore.project?.directory;
const createCanvasContext = inject<(() => CanvasContext | undefined) | undefined>("canvas", undefined);
const messages = ref<AgentMessage[]>((props.initialSession?.messages ?? []).map(message => ({ ...message })));
const stream = createConversationStream(messages);
const remoteRunning = ref(props.initialSession?.running ?? false);
const stats = ref(props.initialSession?.stats);
const contextUsage = ref(props.initialSession?.contextUsage);
const busy = ref(false);
const submitting = ref(false);
const queue = ref<AgentQueue>(props.initialSession?.queue ?? { runId: "", revision: 0, steering: [], followUp: [] });
const queueAction = ref<{ id: string; type: "steer" | "delete" | "edit" }>();
const queuedMessages = computed(() => queue.value.followUp);
const stopping = ref(false);
const projectStops = ref(0);
const compacting = ref(false);
const deletingId = ref<string>();
const restoringAttachment = ref(false);
const input = ref<InstanceType<typeof messageInput>>();
const voiceActive = ref(false);
const locked = computed(() => props.disabled || busy.value || submitting.value || stopping.value || projectStops.value > 0 || deletingId.value !== undefined || restoringAttachment.value || voiceActive.value);
const editingId = ref<string>();
const queueLocked = computed(() => !props.active || props.disabled || submitting.value || stopping.value || projectStops.value > 0
  || compacting.value || deletingId.value !== undefined || restoringAttachment.value || voiceActive.value || editingId.value !== undefined);
let controller: AbortController | undefined;
let queueController: AbortController | undefined;
let runId = props.initialSession?.runId;
// 新一轮结束后仍保留标识，避免旧 HTTP 流重新取得回复归并权。
let lastSessionRunId = runId;
const pendingRunIds = new Set<string>();
let connected = false;
let receivingForwardedStream = false;
const pendingMessage = props.initialSession?.parentFile ? undefined : workspaceStore.pendingAgentMessage;
const rememberedChatModel = directory ? workspaceStore.lastChatModelByDirectory[directory] : "";
const selectedModel = ref(pendingMessage?.model || (props.initialSession?.providerId && props.initialSession.modelId
  ? JSON.stringify([props.initialSession.providerId, props.initialSession.modelId])
  : props.initialModel || rememberedChatModel || ""));
const reasoningEffort = ref(pendingMessage?.reasoningEffort ?? props.initialSession?.thinkingLevel ?? "");
const selectedModelChoice = useNodeModelSelection(modelChoices, selectedModel);
const contextWindow = computed(() => contextUsage.value?.contextWindow ?? selectedModelChoice.value?.contextWindow ?? 262144);
let pendingRequestId = pendingMessage?.requestId;
let pendingConsuming = false;
const restoredFailedPendingIds = new Set<string>();

/**
 * M5-WP4：刷新或重启后的恢复提示。
 * 服务端已经在会话快照里给出 running 与中断状态（sessions.ts），这里只做用户可见的表达，
 * 不重新实现任何服务端恢复、重试或幂等逻辑。
 */
function initialResumeNotice(): "" | "running" | "interrupted" {
  const session = props.initialSession;
  if (!session) return "";
  if (session.running) return "running";
  const tail = session.messages.at(-1);
  if (tail?.role === "assistant" && tail.streaming) return "interrupted";
  return "";
}
const resumeNotice = ref<"" | "running" | "interrupted">(initialResumeNotice());
const reloading = ref(false);

async function reloadSession() {
  const file = props.sessionFile;
  if (!file || !directory || reloading.value) return;
  reloading.value = true;
  try {
    const { data } = await axios.get<{ code: number; data: AgentConversation; message?: string }>("/api/agent/get", {
      params: { directory, sessionFile: file }, headers: { "x-toonflow-workspace": "1" },
    });
    if (data.code !== 200 || !data.data) throw new Error(data.message || translate("重新读取对话失败"));
    stream.finish();
    messages.value = data.data.messages.map(message => ({ ...message }));
    remoteRunning.value = data.data.running ?? false;
    runId = data.data.runId;
    lastSessionRunId = runId;
    stats.value = data.data.stats;
    contextUsage.value = data.data.contextUsage;
    resumeNotice.value = data.data.running ? "running" : "";
  } catch (cause) {
    ElMessage.error(userFacingError(cause, translate("重新读取对话失败")));
  } finally {
    reloading.value = false;
  }
}

function acceptPendingRequest() {
  if (!pendingRequestId) return;
  workspaceStore.acceptPendingAgentMessage(pendingRequestId);
  pendingRequestId = undefined;
}

function failPendingRequest(message: string) {
  if (!pendingRequestId) return;
  workspaceStore.failPendingAgentMessage(pendingRequestId, message);
}

watch(selectedModel, value => {
  if (directory) workspaceStore.rememberChatModel(directory, value);
}, { flush: "post" });
function showSteeringMessage(message: AgentQueuedMessage) {
  if (messages.value.some(item => item.role === "user" && (item.queueId === message.id || item.id === message.id))) return;
  const user = messages.value.findLast(item => item.role === "user");
  messages.value.push({
    id: message.id, queueId: message.id, role: "user", content: message.content,
    delivery: { mode: "steer", taskMessageId: user?.delivery?.taskMessageId ?? user?.entryId ?? user?.id ?? message.id },
  });
}

for (const message of queue.value.steering) showSteeringMessage(message);

function applyQueue(next: AgentQueue) {
  if (!runId || next.runId !== runId || (next.runId === queue.value.runId && next.revision <= queue.value.revision)) return;
  queue.value = { runId: next.runId, revision: next.revision, steering: next.steering, followUp: next.followUp };
  for (const message of next.steering) showSteeringMessage(message);
}

function clearQueue() {
  queue.value = { ...queue.value, steering: [], followUp: [] };
}

function applyEvent(event: AgentEvent) {
  notifyProjectContent(event);
  switch (event.type) {
    case "subAgent":
    case "subAgentEvent": emit("event", event); break;
    case "report":
      if (event.parentFile !== props.sessionFile) { emit("event", event); break; }
      if (!messages.value.some(message => message.id === event.id)) messages.value.push({
        id: event.id, role: "assistant", content: event.content,
        parts: [{ id: event.id, type: "text", content: event.content }], report: { file: event.file, name: event.name },
      });
      break;
    case "agentMessage":
      if (event.toFile !== props.sessionFile) { emit("event", event); break; }
      if (!messages.value.some(message => message.id === event.id)) messages.value.push({
        id: event.id, role: "assistant", content: event.content,
        parts: [{ id: event.id, type: "text", content: event.content }],
        agentMessage: { fromFile: event.fromFile, fromName: event.fromName, toFile: event.toFile, toName: event.toName, startsTurn: event.startsTurn },
      });
      if (event.startsTurn) stream.receive(event);
      break;
    case "compaction": compacting.value = event.active; break;
    case "queue": applyQueue(event); break;
    case "session":
      if (runId !== event.runId) {
        stream.finish();
        for (const message of messages.value) {
          if (message.role === "assistant" && message.streaming) createReplyStream(message).finish();
        }
        compacting.value = false;
        clearQueue();
      }
      runId = event.runId;
      lastSessionRunId = event.runId;
      emit("session", event.file);
      break;
    case "stats": stats.value = event.stats; contextUsage.value = event.contextUsage; break;
    default: stream.receive(event);
  }
}

/**
 * 工程内容视图联动（M3）：受控工具写入工程或本轮结束时，通知项目内容视图重新读取 /api/project/get。
 * 只派发 window 自定义事件，不改变事件归并、工具执行、确认或持久化语义。
 */
function notifyProjectContent(event: AgentEvent) {
  if (!directory || !isProjectContentChangedEvent(event)) return;
  window.dispatchEvent(new CustomEvent(projectContentUpdatedEvent, { detail: { directory } }));
}

function receiveEvent(event: AgentEvent) {
  if (event.type === "done" || event.type === "error") {
    receivingForwardedStream = false;
    remoteRunning.value = false;
    runId = undefined;
    compacting.value = false;
    clearQueue();
  } else if (["session", "userMessage", "text", "thinking", "tool", "queue", "compaction", "stats"].includes(event.type)) {
    receivingForwardedStream = true;
    if (["session", "userMessage", "text", "thinking", "tool"].includes(event.type)) remoteRunning.value = true;
  }
  applyEvent(event);
  if (event.type === "done" || event.type === "error") {
    // 历史快照尚未接入实时归并器时，也要结束其中保留的生成状态。
    for (const message of messages.value) {
      if (message.role === "assistant" && message.streaming) createReplyStream(message).finish();
    }
  }
}

defineExpose({
  receiveEvent, beginProjectStop, getRunId: () => runId, getSelectedModel: () => selectedModel.value,
  /** M5-WP4：是否正在生成或等待远端回复。 */
  isRunning: () => busy.value || submitting.value || remoteRunning.value || projectStops.value > 0,
  /** 项目内容视图的下一步引导：只把建议写入输入框草稿，不自动发送，也不绕过用户确认。 */
  fillPrompt: (prompt: string) => input.value?.fillPrompt(prompt) ?? Promise.resolve(false),
});

function submitMessage(mode?: "steer" | "followUp") {
  if (busy.value || remoteRunning.value) return sendQueuedMessage(mode ?? "followUp");
  return sendMessage(editingId.value ? messages.value.find(item => item.id === editingId.value) : undefined);
}

async function sendQueuedMessage(streamingBehavior: "steer" | "followUp") {
  const instance = input.value;
  const draft = instance?.getDraft();
  const prompt = draft?.prompt.trim();
  const model = selectedModelChoice.value;
  const expectedRunId = runId;
  const sessionFile = props.sessionFile;
  if (!props.active || props.disabled || submitting.value || stopping.value || projectStops.value > 0 || compacting.value
    || deletingId.value || restoringAttachment.value || voiceActive.value || editingId.value || !instance || !draft || !prompt) return;
  if (draft.attachments.length || draft.mentionedIds.length) return ElMessage.warning("生成中的排队和引导仅支持文字，附件和提及请在本轮结束后发送");
  if (!directory || !sessionFile || !expectedRunId) return ElMessage.warning("对话正在准备，请稍后发送");
  if (!model) return ElMessage.warning("请先选择模型");
  const requestController = new AbortController();
  const requestRunId = crypto.randomUUID();
  queueController = requestController;
  submitting.value = true;
  pendingRunIds.add(requestRunId);
  let accepted = false;
  try {
    await refreshModelChoices(true, requestController.signal);
    const currentModel = selectedModelChoice.value;
    if (!currentModel) throw new Error("请先选择模型");
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Accept-Language": locale.value, "Content-Type": "application/json", "x-toonflow-workspace": "1" },
      body: JSON.stringify({ prompt, directory, sessionFile, runId: requestRunId, expectedRunId,
        providerId: currentModel.providerId, modelId: currentModel.modelId, thinkingLevel: reasoningEffort.value || undefined, streamingBehavior }),
      signal: requestController.signal,
    });
    // 队列快照由原回复流发送；这个短请求只确认接收，不能结束或覆盖正在生成的回复。
    for await (const event of readAgentEvents(response, requestController.signal)) {
      if (event.type !== "accepted" || event.runId !== expectedRunId) continue;
      accepted = true;
      if (event.message?.mode === "steer") showSteeringMessage(event.message);
      const currentDraft = instance.getDraft();
      if (input.value === instance && currentDraft.prompt === draft.prompt && !currentDraft.attachments.length && !currentDraft.mentionedIds.length) {
        await instance.clearDraft();
      }
    }
    if (!accepted) throw new Error("服务端未确认接收，请重试");
  } catch (error) {
    if (!accepted && !requestController.signal.aborted) {
      let message = error instanceof Error ? error.message : translate("发送失败，请重试");
      let refreshed = false;
      if ((error as { terminal?: boolean })?.terminal && !controller && !busy.value && runId === expectedRunId) {
        try {
          const { data } = await axios.get<{ code: number; data: AgentConversation; message?: string }>("/api/agent/get", {
            params: { directory, sessionFile }, headers: { "x-toonflow-workspace": "1" }, signal: requestController.signal, timeout: 10000,
          });
          if (data.code !== 200) throw new Error(data.message || "读取对话失败");
          const session = data.data;
          if (!requestController.signal.aborted && !controller && !busy.value && runId === expectedRunId && props.sessionFile === sessionFile
            && input.value === instance && (!session.running || session.runId !== expectedRunId)) {
            stream.finish();
            messages.value = session.messages.map(message => ({ ...message }));
            stats.value = session.stats;
            contextUsage.value = session.contextUsage;
            remoteRunning.value = session.running ?? false;
            runId = session.runId;
            receivingForwardedStream = false;
            compacting.value = false;
            queue.value = session.queue ?? { runId: session.runId ?? "", revision: 0, steering: [], followUp: [] };
            for (const message of queue.value.steering) showSteeringMessage(message);
            message = translate("会话状态已更新，草稿已保留，请重新发送");
            refreshed = true;
          }
        } catch {
          message += translate("；读取最新会话状态失败，请重新打开对话");
        }
      }
      if (!requestController.signal.aborted) {
        if (refreshed) ElMessage.warning(message);
        else ElMessage.error(message);
      }
    }
  } finally {
    pendingRunIds.delete(requestRunId);
    queueController = undefined;
    submitting.value = false;
  }
}

async function copyMessage(content: string) {
  try {
    await writeClipboardText(content);
    ElMessage.success("已复制");
  } catch {
    ElMessage.error("复制失败，请重试");
  }
}

async function updateQueuedMessage(message: AgentQueuedMessage, action: "steer" | "delete" | "edit") {
  const instance = input.value;
  const draft = instance?.getDraft();
  const queueRunId = queue.value.runId;
  if (queueLocked.value || !instance || !draft || !directory || !props.sessionFile || !queueRunId || queueRunId !== runId) return;
  if (action === "edit" && (draft.prompt.trim() || draft.attachments.length || draft.mentionedIds.length)) {
    return ElMessage.warning("请先发送或清空输入框，再编辑排队消息");
  }
  submitting.value = true;
  queueAction.value = { id: message.id, type: action };
  try {
    // 队列操作不随停止生成中断，避免服务端已完成操作却丢失确认结果。
    const { data } = await axios<{ code: number; message?: string; data: {
      message?: AgentQueuedMessage; queue: AgentQueue;
    } }>({
      url: action === "steer" ? "/api/agent/queue/steer" : "/api/agent/queue",
      method: action === "steer" ? "POST" : "DELETE",
      data: { directory, sessionFile: props.sessionFile, runId: queueRunId, messageId: message.id },
      headers: { "x-toonflow-workspace": "1" },
      timeout: 10000,
    });
    if (data.code !== 200) throw new Error(data.message || "操作排队消息失败");
    applyQueue(data.data.queue);
    if (action === "steer") showSteeringMessage(data.data.message ?? message);
    if (action === "edit") await instance.fillQueuedMessage(data.data.message?.content ?? message.content);
  } catch (error) {
    if (axios.isAxiosError(error) && !error.response) {
      if (action === "edit") {
        await instance.fillQueuedMessage(message.content);
        ElMessage.warning("取回结果未确认，文字已保留到输入框；原消息可能仍会执行，请核对对话后再发送");
      } else ElMessage.warning("操作结果未确认，请核对队列状态后重试");
    } else {
      const detail = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
      ElMessage.error(detail || (error instanceof Error ? error.message : "操作排队消息失败"));
    }
  } finally {
    queueAction.value = undefined;
    submitting.value = false;
  }
}

async function deleteMessage(item: AgentMessage) {
  if (locked.value || remoteRunning.value || item.streaming || item.report || item.agentMessage) return;
  deletingId.value = item.id;
  try {
    if (item.entryId || item.replyTo) {
      if (!directory || !props.sessionFile) throw new Error("请重新打开对话后再删除");
      const { data } = await axios.delete<{ code: number; data: AgentConversation; message?: string }>("/api/agent/message", {
        data: {
          directory, sessionFile: props.sessionFile,
          ...(item.replyTo ? { replyTo: item.replyTo } : { entryIds: [item.entryId!] }),
        },
        headers: { "x-toonflow-workspace": "1" },
      });
      if (data.code !== 200) throw new Error(data.message || "删除消息失败");
      stats.value = data.data.stats;
      contextUsage.value = data.data.contextUsage;
    }
    messages.value = messages.value.filter(message => message.id !== item.id &&
      !(item.replyTo && message.role === "assistant" && !message.report && !message.agentMessage && message.replyTo === item.replyTo));
  } catch (error) {
    const message = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
    ElMessage.error(message || (error instanceof Error ? error.message : "删除消息失败"));
  } finally {
    deletingId.value = undefined;
  }
}

function abortRequest() {
  if (controller) remoteRunning.value = true;
  controller?.abort();
  queueController?.abort();
}

function beginProjectStop() {
  const runIds = [...pendingRunIds, ...(runId ? [runId] : [])];
  const wasRunning = !!controller || remoteRunning.value;
  projectStops.value++;
  abortRequest();
  let finished = false;
  return {
    runIds,
    finish(success: boolean) {
      if (finished) return;
      finished = true;
      if (success) {
        for (const id of runIds) pendingRunIds.delete(id);
        // 项目停止已断开转发来源；本地主流仍由自己的 finally 收尾。
        if (!controller) receiveEvent({ type: "done" });
      }
      else if (wasRunning) remoteRunning.value = true;
      projectStops.value--;
    },
  };
}

async function stopMessage() {
  if (!directory || stopping.value || projectStops.value > 0 || (!controller && !remoteRunning.value)) return;
  const runIds = [...pendingRunIds, ...(runId ? [runId] : [])];
  stopping.value = true;
  queueController?.abort();
  // 已建立的流继续接收子任务结束事件；准备阶段先取消，避免停止后才发出请求。
  if (!connected) abortRequest();
  try {
    await stopAgent(directory, runIds);
    for (const id of runIds) pendingRunIds.delete(id);
    // 停止确认可能先于原流的最终文本和队列落盘事件，不能提前拆掉归并器。
    if ((!runId || runIds.includes(runId)) && !controller && !receivingForwardedStream) receiveEvent({ type: "done" });
  } catch (error) {
    remoteRunning.value = !!runId || pendingRunIds.size > 0;
    ElMessage.error(error instanceof Error ? error.message : "停止生成失败，请重试");
  } finally {
    stopping.value = false;
  }
}

async function uploadAttachments(attachments: AgentAttachment[], directory: string, signal: AbortSignal) {
  if (!attachments.some(item => item.file)) return;
  const files = useWorkspaceFiles(directory);
  for (const path of ["assets", "assets/chat"]) {
    await files.mkdir(path).catch(error => {
      if (error?.response?.data?.data?.code !== "EEXIST") throw error;
    });
    signal.throwIfAborted();
  }
  for (const attachment of attachments) {
    if (!attachment.file) continue;
    attachment.mimeType = getReadableFileMimeType(attachment.name, attachment.mimeType) ?? attachment.mimeType;
    const readableExtension = getReadableFileExtension(attachment.name, attachment.mimeType);
    const extension = readableExtension ? `.${readableExtension}` : attachment.name.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0].toLowerCase() ?? "";
    const path = `assets/chat/${crypto.randomUUID()}${extension}`;
    await files.write(path, attachment.file, true, signal);
    attachment.path = path;
    attachment.file = undefined;
    signal.throwIfAborted();
  }
}

async function sendCanvasResult(event: Extract<AgentEvent, { type: "canvasCall" }>, canvasContext: CanvasContext | undefined, signal: AbortSignal) {
  let body: string;
  try {
    signal.throwIfAborted();
    if (!canvasContext) throw Object.assign(new Error("当前页面没有激活的画布"), { code: "CANVAS_UNAVAILABLE" });
    const result = await canvasContext.call(event, signal);
    body = JSON.stringify({ directory, callId: event.callId, result: result ?? null });
  } catch (error) {
    body = JSON.stringify({ directory, callId: event.callId, error: (error instanceof Error && error.message ? error.message : translate("画布操作失败")).slice(0, 8000), unavailable: (error as { code?: string })?.code === "CANVAS_UNAVAILABLE" });
  }
  const cancelled = signal.aborted;
  if (cancelled) body = JSON.stringify({ directory, callId: event.callId, error: translate("画布操作已取消"), cancelled: true });
  try {
    const response = await fetch("/api/agent/canvasResult", {
      method: "POST",
      headers: { "Accept-Language": locale.value, "Content-Type": "application/json", "x-toonflow-workspace": "1" },
      body,
      keepalive: cancelled,
      signal: cancelled ? AbortSignal.timeout(5000) : signal,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || "画布操作结果回传失败");
    }
  } catch (error) {
    // 局部停止也可能发生在回传途中，不能因此断开父任务的流。
    if (!signal.aborted) throw error;
  }
}

async function executeApprovedPlan(planId: string) {
  // 这是由计划卡确认触发的内部执行指令：照常交给 Agent 执行，但以 planConfirmation 来源记录，界面不把它当普通用户发言展示。
  const started = await sendMessage(undefined, `已确认创作计划 ${planId}。如果该计划是多镜头计划（Creative Plan v2），请调用 executeCreativePlan 按步骤依赖执行尚未完成的步骤；旧版单镜头计划请按顺序调用 executeCreativeStep。每一步完成后核对真实结果；遇到失败、中断或状态未知立即停止，不要重复提交已成功或状态未知的任务。`, "planConfirmation");
  if (started === false) ElMessage.warning("计划已确认，但当前没有开始执行。请检查对话模型后，点击计划卡上的「继续执行」。");
}

async function sendMessage(source?: AgentMessage, promptOverride?: string, origin?: "planConfirmation") {
  const instance = input.value;
  const draft = promptOverride ? undefined : instance?.getDraft();
  const editing = source && editingId.value === source.id;
  const prompt = (promptOverride ?? (source && !editing ? source.content : (draft?.prompt ?? ""))).trim();
  const attachments = reactive((!promptOverride && source && !editing ? source.attachments ?? [] : promptOverride ? [] : draft?.attachments ?? []).map(item => ({ ...item })));
  const mentionedIds = !promptOverride && source && !editing ? (source.mentions ?? []).filter(mention => prompt.includes(`{{mention:${mention.id}}}`)).map(mention => mention.id)
    : draft?.mentionedIds ?? [];
  const references = !promptOverride && source && !editing ? source.mentions ?? [] : promptOverride ? [] : draft?.mentions ?? [];
  const mentions = references.filter(mention => mentionedIds.includes(mention.id)).map(mention => ({ ...mention }));
  if (mentionedIds.some(id => !mentions.some(mention => mention.id === id))) {
    ElMessage.warning("存在无法读取的提及，请删除后重新选择");
    return false;
  }
  if (!source && editingId.value !== undefined) return;
  const resendIndex = source ? messages.value.findIndex(item => item.id === source.id) : -1;
  if (source && (source.role !== "user" || resendIndex < 0)) return;
  const resendFrom = source ? source.entryId ?? messages.value.slice(resendIndex + 1).find(item => item.role === "user" && item.entryId)?.entryId : undefined;
  if (locked.value || !instance || (!prompt && !attachments.length)) return;
  const model = selectedModelChoice.value;
  if (!directory) {
    ElMessage.warning("请先打开项目");
    return false;
  }
  if (!model) {
    ElMessage.warning("请先选择模型");
    return false;
  }

  const requestController = new AbortController();
  const requestRunId = crypto.randomUUID();
  const submittedDraft = !source && draft ? { prompt: draft.prompt, attachmentCount: draft.attachments.length } : undefined;
  const wasRemoteRunning = remoteRunning.value;
  const initialSessionRunId = lastSessionRunId;
  const isSuperseded = () => lastSessionRunId !== initialSessionRunId && lastSessionRunId !== requestRunId;
  const canvasContext = createCanvasContext?.();
  controller = requestController;
  if (!remoteRunning.value) runId = requestRunId;
  connected = false;
  busy.value = true;
  compacting.value = false;
  const reply = reactive<AgentMessage>({ id: crypto.randomUUID(), role: "assistant", content: "", parts: [], streaming: true });
  const userMessage = reactive<AgentMessage>({ id: crypto.randomUUID(), role: "user", content: prompt, attachments, mentions, ...(origin ? { origin } : {}) });
  let ownsStream = !remoteRunning.value;
  let forwarded = false;
  if (!source) {
    messages.value.push(userMessage);
    if (ownsStream) messages.value.push(reply);
  }
  let accepted = false;
  if (ownsStream) stream.begin(reply);
  const handledCanvasCalls = new Set<string>();
  const pendingQuestions = new Map<string, string>();
  const notifiedQuestions = new Set<string>();
  // ACT: 保留到本流结束，停止后才读到的缓冲调用也不能再执行。
  const stoppedRunIds = new Set<string>();
  let canvasCall: { controller: AbortController; runIds: string[] } | undefined;
  const unlistenStop = onAgentStopped(runIds => {
    for (const id of runIds) stoppedRunIds.add(id);
    if (canvasCall?.runIds.some(id => stoppedRunIds.has(id))) canvasCall.controller.abort();
  });
  const finishStats = anonymousData.startAgent();
  try {
    requestController.signal.throwIfAborted();
    await uploadAttachments(attachments, directory, requestController.signal);
    await refreshModelChoices(true, requestController.signal);
    const currentModel = selectedModelChoice.value;
    if (!currentModel) throw new Error("请先选择模型");
    if (!isSuperseded()) remoteRunning.value = true;
    pendingRunIds.add(requestRunId);
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Accept-Language": locale.value, "Content-Type": "application/json", "x-toonflow-workspace": "1" },
      body: JSON.stringify({ prompt, mentions, attachments: attachments.map(({ name, path, mimeType }) => ({ name, path, mimeType })), directory, runId: requestRunId, providerId: currentModel.providerId, modelId: currentModel.modelId, thinkingLevel: reasoningEffort.value || undefined, sessionFile: props.sessionFile, resendFrom, ...(origin ? { origin } : {}), canvas: canvasContext ? { id: canvasContext.id, tools: canvasContext.tools } : undefined }),
      signal: requestController.signal,
    });
    connected = response.ok;
    for await (const event of readAgentEvents(response, requestController.signal)) {
      if (isSuperseded() && !["subAgent", "subAgentEvent", "report", "agentMessage"].includes(event.type)) {
        if (event.type === "userMessage") {
          const existing = messages.value.find(message => message.role === "user"
            && (message.entryId === event.id || (event.queueId && message.queueId === event.queueId)));
          const message: AgentMessage = existing ?? (!accepted && !event.queueId ? userMessage : { id: event.id, role: "user", content: event.content ?? "" });
          Object.assign(message, { entryId: event.id, queueId: event.queueId ?? message.queueId, content: event.content ?? message.content, attachments: event.attachments, mentions: event.mentions, delivery: event.delivery, origin: event.origin ?? message.origin });
          if (!existing && message !== userMessage) messages.value.push(message);
          if (message === userMessage) {
            if (!accepted) { reply.replyTo = event.id; reply.delivery = event.delivery; }
            accepted = true;
          }
        }
        continue;
      }
      // 子任务复用发起委派时的画布与取消通道，界面切换不改变工具执行目标。
      let toolEvent: AgentEvent = event;
      let scope = "";
      const canvasRunIds: string[] = [requestRunId];
      while (toolEvent.type === "subAgentEvent") {
        canvasRunIds.push(toolEvent.runId);
        scope += `${toolEvent.file}/`;
        toolEvent = toolEvent.event;
      }
      if (toolEvent.type === "question") {
        pendingQuestions.set(`${scope}${toolEvent.toolCallId}`, toolEvent.callId);
        if (!notifiedQuestions.has(toolEvent.callId) && !stopping.value && !projectStops.value
          && !requestController.signal.aborted && !canvasRunIds.some(id => stoppedRunIds.has(id))) {
          notifiedQuestions.add(toolEvent.callId);
          void showNotification({ title: productDisplayName(), body: translate("AI 创作正在等待你的确认") })
            .catch(error => console.warn("系统通知发送失败", error));
        }
      }
      if (toolEvent.type === "tool" && toolEvent.tool.status !== "running") {
        pendingQuestions.delete(`${scope}${toolEvent.tool.id}`);
        if (toolEvent.tool.name === "installMarketPlugin" && toolEvent.tool.status === "success" && toolEvent.tool.result) {
          const result = JSON.parse(toolEvent.tool.result);
          if (result.installed === true) {
            const { type, name } = result;
            window.dispatchEvent(new CustomEvent("toonflow:plugin-installed", { detail: { type, name } }));
            if (type === "ext") window.dispatchEvent(new CustomEvent("toonflow:ext-updated", { detail: { name } }));
          }
        }
      }
      if (toolEvent.type === "canvasCall") {
        if (handledCanvasCalls.has(toolEvent.callId)) throw new Error("收到重复的画布调用");
        handledCanvasCalls.add(toolEvent.callId);
        canvasCall = { controller: new AbortController(), runIds: canvasRunIds };
        if (canvasRunIds.some(id => stoppedRunIds.has(id))) canvasCall.controller.abort();
        try {
          await sendCanvasResult(toolEvent, canvasContext, AbortSignal.any([requestController.signal, canvasCall.controller.signal]));
        } finally { canvasCall = undefined; }
        continue;
      }
      switch (event.type) {
        case "accepted":
          runId = event.runId;
          remoteRunning.value = true;
          forwarded = true;
          if (event.message) {
            const existing = messages.value.find(message => message.role === "user" && message.queueId === event.message.id);
            if (existing && existing !== userMessage) messages.value = messages.value.filter(message => message !== userMessage);
            else {
              userMessage.queueId = event.message.id;
              if (event.message.mode === "steer" && !userMessage.entryId) {
                const previousUser = messages.value.findLast(message => message.role === "user" && message !== userMessage);
                userMessage.delivery = { mode: "steer", taskMessageId: previousUser?.delivery?.taskMessageId ?? previousUser?.entryId ?? previousUser?.id ?? event.message.id };
              }
            }
          }
          if (ownsStream) {
            stream.finish();
            messages.value = messages.value.filter(message => message !== reply);
          }
          break;
        case "userMessage":
          runId = requestRunId;
          remoteRunning.value = true;
          if (!accepted) {
            if (!ownsStream) {
              messages.value.push(reply);
              stream.begin(reply);
            }
            userMessage.entryId = event.id;
            userMessage.queueId = event.queueId;
            userMessage.delivery = event.delivery;
            userMessage.origin = event.origin ?? userMessage.origin;
            reply.replyTo = event.id;
            reply.delivery = event.delivery;
            if (source) {
              messages.value.splice(resendIndex, messages.value.length - resendIndex, userMessage, reply);
              stats.value = undefined;
              contextUsage.value = undefined;
              await instance.restoreEditingDraft();
            }
            accepted = true;
            ownsStream = true;
            acceptPendingRequest();
            if (submittedDraft && input.value === instance) {
              const currentDraft = instance.getDraft();
              if (currentDraft.prompt === submittedDraft.prompt && currentDraft.attachments.length === submittedDraft.attachmentCount) {
                await instance.clearDraft();
              }
            }
          }
          applyEvent(event);
          break;
        case "stats":
          if (source && !accepted) break;
          applyEvent(event);
          break;
        default: applyEvent(event);
      }
    }
    if (ownsStream && !forwarded && !isSuperseded()) {
      remoteRunning.value = false;
      clearQueue();
    }
    pendingRunIds.delete(requestRunId);
    if (runId === requestRunId) runId = undefined;
    if (source && !accepted) throw new Error("服务端未确认重发，请重新打开对话后重试");
    finishStats("success");
    emit("sent", mentionPlainText(prompt, mentions) || attachments[0]?.name || translate("新对话"));
    if (accepted && ownsStream && !forwarded && !isSuperseded() && !props.initialSession?.parentFile && !stopping.value && !projectStops.value
      && !requestController.signal.aborted && !stoppedRunIds.has(requestRunId)) {
      void showNotification({ title: productDisplayName(), body: translate("AI 创作已完成回复") })
        .catch(error => console.warn("系统通知发送失败", error));
    }
    return true;
  } catch (error) {
    if ((error as { terminal?: boolean })?.terminal) {
      pendingRunIds.delete(requestRunId);
      if (!isSuperseded() && (!wasRemoteRunning || runId === requestRunId)) {
        remoteRunning.value = false;
        runId = undefined;
        clearQueue();
      }
    }
    finishStats(requestController.signal.aborted ? "cancelled" : "failed");
    const stopped = requestController.signal.aborted || stoppedRunIds.has(requestRunId);
    const responseMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
    const message = stopped ? translate("已停止生成") : responseMessage || (error instanceof Error ? error.message : translate("发送失败，请重试"));
    if (stopped) {
      reply.stopped = true;
      userMessage.stopped = true;
    }
    failPendingRequest(message);
    if ((source && !accepted) || !ownsStream) { userMessage.error = message; ElMessage.error(message); }
    else if (isSuperseded()) {
      reply.error = message;
      reply.streaming = false;
      if (!messages.value.includes(reply)) { userMessage.error = message; ElMessage.error(message); }
    }
    else stream.receive({ type: "error", message });
    return false;
  } finally {
    unlistenStop();
    // ACT: Bun 的流断开事件可能不触发；主动结束仍在等待的提问，不依赖断开通知。
    for (const callId of pendingQuestions.values()) {
      void fetch("/api/agent/answer", {
        method: "POST", headers: { "Accept-Language": locale.value, "Content-Type": "application/json", "x-toonflow-workspace": "1" },
        body: JSON.stringify({ directory, callId, cancelled: true }), keepalive: true,
      }).catch(() => {});
    }
    if (ownsStream && !forwarded && !isSuperseded()) stream.finish();
    if (!isSuperseded() && stoppedRunIds.has(requestRunId) && (!runId || runId === requestRunId)) {
      remoteRunning.value = false;
      runId = undefined;
      clearQueue();
    }
    if (!isSuperseded()) compacting.value = false;
    busy.value = false;
    controller = undefined;
    connected = false;
  }
}

watch(() => {
  const message = workspaceStore.pendingAgentMessage;
  // M5 D-07：首页提交的需求在默认的「项目内容」视图下也要能送达。画布上下文只在画布视图激活时才存在
  // （canvasHost.getCanvasContext 在非激活时返回 undefined），它不是发送前提——手动在对话里发送时
  // 同样允许没有画布上下文（请求体省略 canvas），这里保持一致。
  return message?.state === "queued" && !props.initialSession?.parentFile && props.active && !locked.value && !!input.value
    && (!(busy.value || remoteRunning.value) || !message.attachments?.length) ? message : null;
}, async message => {
  if (!message || pendingConsuming) return;
  const instance = input.value;
  if (!message || !instance || message.directory !== directory) return;
  pendingConsuming = true;
  pendingRequestId = message.requestId;
  let filled = false;
  try {
    filled = await instance.fillPrompt(message.prompt, message.attachments ?? []);
  } catch {
    failPendingRequest(translate("首条消息未能载入项目对话，请重试"));
    pendingConsuming = false;
    return;
  }
  if (!props.active) {
    // M5 D-07：面板在送达过程中被收起（例如切换视图）不是失败；保持排队，等面板再次展开时重新送达，
    // 不把首页提交的需求降级成需要用户重新输入的草稿。
    pendingConsuming = false;
    return;
  }
  if (!filled || input.value !== instance || workspaceStore.pendingAgentMessage?.requestId !== message.requestId) {
    failPendingRequest(translate("首条消息未能载入项目对话，请重试"));
    pendingConsuming = false;
    return;
  }
  if (!workspaceStore.beginPendingAgentMessage(message.requestId)) {
    pendingConsuming = false;
    return;
  }
  const accepted = await submitMessage();
  if (!accepted && workspaceStore.pendingAgentMessage?.requestId === message.requestId
    && workspaceStore.pendingAgentMessage.state === "submitting") {
    failPendingRequest(translate("首条消息尚未提交，请选择可用模型后重试"));
  }
  pendingConsuming = false;
}, { flush: "post" });

watch(() => {
  const message = workspaceStore.pendingAgentMessage;
  return message?.state === "failed" && !props.initialSession?.parentFile && props.active && !!input.value
    && message.directory === directory && !restoredFailedPendingIds.has(message.requestId) ? message : null;
}, async message => {
  const instance = input.value;
  if (!message || !instance) return;
  restoredFailedPendingIds.add(message.requestId);
  pendingRequestId = message.requestId;
  const filled = await instance.fillPrompt(message.prompt, message.attachments ?? []).catch(() => false);
  if (!filled && workspaceStore.pendingAgentMessage?.requestId === message.requestId) {
    restoredFailedPendingIds.delete(message.requestId);
  }
}, { flush: "post" });

onBeforeUnmount(abortRequest);
</script>

<style lang="scss">
.agentConversation {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  .compactionStatus {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
    margin: 0 12px 8px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  .resumeNotice {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
    margin: 0 12px 8px;
    padding: 6px 8px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--ui-radius);
    background: var(--el-fill-color-lighter);
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
    span { flex: 1; min-width: 0; }
    svg { flex: none; }
  }

  .messageQueue {
    flex-shrink: 0;
    max-height: 160px;
    margin: 0 24px -1px;
    border: 1px solid var(--el-border-color-light);
    border-bottom: 0;
    border-radius: 14px 14px 0 0;
    background: var(--el-fill-color-extra-light);
    overflow-y: auto;

    .queueMessage {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 10px;
      color: var(--el-text-color-regular);
      font-size: 12px;

      & + .queueMessage { border-top: 1px solid var(--el-border-color-extra-light); }

      .queueIcon {
        flex-shrink: 0;
        color: var(--el-text-color-secondary);
      }

      .queueContent {
        flex: 1;
        min-width: 0;
        margin: 0;
        overflow: hidden;
        line-height: 24px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .queueActions {
        display: flex;
        flex-shrink: 0;
        align-items: center;
        gap: 2px;

        .el-button {
          height: 24px;
          margin: 0;
          color: var(--el-text-color-secondary);
        }

        .queueSteer {
          padding: 0 5px;

          > span { gap: 3px; }
        }

        .queueIconButton {
          width: 24px;
          padding: 0;
        }
      }
    }
  }
}
</style>
