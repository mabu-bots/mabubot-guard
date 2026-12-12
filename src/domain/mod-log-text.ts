import { formatDuration } from "./duration.js";

export function autoTimeoutLogDescription(input: {
  userId: string;
  timeoutMs: number;
  in5s: number;
  sameIn10s: number;
  succeeded: boolean;
}): string {
  const reason = `理由：短時間の連投（${input.in5s}件/5秒）または同一内容の連投（${input.sameIn10s}件/10秒）を検知`;
  if (input.succeeded) {
    return `<@${input.userId}> を ${formatDuration(input.timeoutMs)} タイムアウトしました。\n${reason}`;
  }
  return `<@${input.userId}> への ${formatDuration(input.timeoutMs)} タイムアウトに失敗しました（権限・ロール階層を確認してください）。\n${reason}`;
}

// Detection-only wording used while punitive actions are disabled: the
// log must never claim a timeout/delete happened when it did not.
export function spamDetectionOnlyDescription(input: {
  userId: string;
  in5s: number;
  sameIn10s: number;
}): string {
  return `<@${input.userId}> の連投を検知しました（${input.in5s}件/5秒、同一内容 ${input.sameIn10s}件/10秒）。処罰アクションは無効化されているため、タイムアウト・削除は行っていません（MODERATION_ACTIONS_ENABLED=true で有効化）。`;
}
