import type { PendingAgentMessage } from "@/stores/workspace";

export function shouldOpenProjectChat(input: {
  embedded: boolean;
  directory?: string;
  pending?: PendingAgentMessage | null;
  drawerPage?: "document" | "chat";
}) {
  return input.embedded
    && !!input.directory
    && input.pending?.directory === input.directory
    && input.drawerPage !== "chat";
}
