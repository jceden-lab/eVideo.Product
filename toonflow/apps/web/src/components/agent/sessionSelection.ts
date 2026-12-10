export function preferredAgentSession<T extends { file: string }>(history: T[], remembered?: string) {
  return history.find(item => item.file === remembered) ?? history[0];
}
