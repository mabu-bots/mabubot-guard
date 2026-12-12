// Anti-spam thresholds and pure detection (no Discord imports).
// 閾値: 同一ユーザーから 5秒に6件以上、または10秒に同一内容が
// 5件以上 → 10分タイムアウト（処罰アクション有効時のみ）。
export const SPAM_WINDOW_MS = 5_000;
export const SPAM_COUNT = 6;
export const SPAM_SAME_WINDOW_MS = 10_000;
export const SPAM_SAME_COUNT = 5;
export const AUTO_TIMEOUT_MS = 10 * 60_000;
export const AUTO_TIMEOUT_COOLDOWN_MS = 60_000;

export interface RecentMessage {
  atMs: number;
  content: string;
  messageId: string;
  channelId: string;
}

export function evaluateSpam(
  recent: RecentMessage[],
  now: number,
  content: string,
): { in5s: number; sameIn10s: number; triggered: boolean } {
  const in5s = recent.filter((r) => now - r.atMs <= SPAM_WINDOW_MS).length;
  const sameIn10s = recent.filter(
    (r) => r.content === content && content.length > 0,
  ).length;
  return {
    in5s,
    sameIn10s,
    triggered: in5s >= SPAM_COUNT || sameIn10s >= SPAM_SAME_COUNT,
  };
}
