import { reactive, ref } from "vue";

export const approvalMode = ref<"ask" | "risk">("ask");
export const homeDirectory = ref("");
const drafts = new Map<string, { text: string; files: File[] }>();

export function sessionDraft(directory = "") {
  let draft = drafts.get(directory);
  if (!draft) {
    draft = reactive({ text: "", files: [] as File[] });
    drafts.set(directory, draft);
  }
  return draft;
}
