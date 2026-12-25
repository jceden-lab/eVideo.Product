import type { AgentToolCall, AgentStats, AgentContext, AgentSubAgent, AgentMention, AgentQueue, AgentMessageDelivery, AgentUserMessageOrigin } from "@toonflow/server/agent/types";

export type AgentAttachment = { name: string; path: string; mimeType: string; file?: File };

export type AgentMessagePart =
  | { id: string; type: "text"; content: string }
  | { id: string; type: "thinking"; content: string; collapsed?: boolean; duration?: number }
  | { id: string; type: "tool"; tool: AgentToolCall; collapsed?: boolean };

export type AgentMessage = {
  id: string;
  entryId?: string;
  queueId?: string;
  replyTo?: string;
  delivery?: AgentMessageDelivery;
  /** planConfirmation：由计划卡确认触发的内部执行指令，界面只显示一行系统提示。 */
  origin?: AgentUserMessageOrigin;
  role: "user" | "assistant";
  content: string;
  attachments?: AgentAttachment[];
  mentions?: AgentMention[];
  parts?: AgentMessagePart[];
  streaming?: boolean;
  error?: string;
  /** 用户主动停止不是失败：界面使用中性状态展示。 */
  stopped?: boolean;
  report?: { file: string; name: string };
  agentMessage?: { fromFile: string; fromName: string; toFile: string; toName: string; startsTurn?: boolean };
};

export type AgentHistory = { file: string; name: string; modified: string; messageCount: number };

export type AgentConversation = {
  file: string;
  name: string;
  messages: AgentMessage[];
  providerId?: string;
  modelId?: string;
  thinkingLevel?: string;
  stats?: AgentStats;
  contextUsage?: AgentContext;
  parentFile?: string;
  subAgents?: AgentSubAgent[];
  running?: boolean;
  runId?: string;
  queue?: AgentQueue;
};
