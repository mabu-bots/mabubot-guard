// Command execution log formatting (fleet-wide one-line format).
export interface CommandExecLogInput {
  commandName: string;
  route: "slash" | "context" | "prefix";
  guildId: string | null;
  channelId: string | null;
  userId: string;
  error?: unknown;
  now?: Date;
}

export function formatCommandExecLog(input: CommandExecLogInput): string {
  const at = (input.now ?? new Date()).toISOString();
  const base =
    `[exec] ${at} cmd=${input.commandName} route=${input.route} ` +
    `guild=${input.guildId ?? "-"} channel=${input.channelId ?? "-"} ` +
    `user=${input.userId} result=${input.error ? "error" : "ok"}`;
  if (!input.error) return base;
  const raw =
    input.error instanceof Error ? input.error.message : String(input.error);
  // 📌 1行書式を保つため、空白類と引用符を潰して短くする
  const summary = raw
    .replace(/[\s"]+/g, " ")
    .trim()
    .slice(0, 120);
  return `${base} error="${summary}"`;
}

export function logCommandExec(input: CommandExecLogInput): void {
  console.log(formatCommandExecLog(input));
}
