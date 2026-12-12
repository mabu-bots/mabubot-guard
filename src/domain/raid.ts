// Pure raid-detection logic (no Discord imports).
export type RaidStage = "normal" | "watch" | "alert" | "raid";

export interface JoinRecord {
  userId: string;
  atMs: number;
  accountCreatedAtMs: number;
}

export const YOUNG_ACCOUNT_MS = 7 * 24 * 60 * 60_000;
export const AUTO_ACTIVATE_JOINS_1MIN = 20;
export const AUTO_ACTIVATE_YOUNG_RATIO = 0.8;
export const VERIFY_WAIT_MS = 10 * 60_000; // 参加後10分
export const VERIFY_ACCOUNT_AGE_MS = 24 * 60 * 60_000; // 作成後24時間
export const RAID_SPAM_TIMEOUT_MS = 30 * 60_000;

// 🔢 窓の中の参加件数
export function countInWindow(
  joins: JoinRecord[],
  now: number,
  windowMs: number,
): number {
  return joins.filter((j) => now - j.atMs <= windowMs).length;
}

// 📊 窓の中の「作成7日未満アカウント」の割合（参加ゼロなら 0）
export function youngRatio(
  joins: JoinRecord[],
  now: number,
  windowMs: number,
): number {
  const recent = joins.filter((j) => now - j.atMs <= windowMs);
  if (!recent.length) return 0;
  const young = recent.filter(
    (j) => now - j.accountCreatedAtMs < YOUNG_ACCOUNT_MS,
  ).length;
  return young / recent.length;
}

// 🚦 段階判定: 検知だけで処分はしない（§5.8.2）
export function evaluateStage(
  joins: JoinRecord[],
  now: number,
  settings: {
    watch_joins: number;
    alert_joins_min: number;
    alert_joins_5min: number;
    young_ratio: number;
  },
): Exclude<RaidStage, "raid"> {
  const in1m = countInWindow(joins, now, 60_000);
  const in5m = countInWindow(joins, now, 5 * 60_000);
  const young = youngRatio(joins, now, 5 * 60_000);
  if (
    in1m >= settings.alert_joins_min ||
    in5m >= settings.alert_joins_5min ||
    (in5m >= settings.watch_joins && young >= 0.7)
  )
    return "alert";
  if (
    in5m >= settings.watch_joins ||
    (in5m >= 5 && young >= settings.young_ratio)
  )
    return "watch";
  return "normal";
}

// ⚡ 自動発動の二重条件（1分20人以上 かつ 新規率80%以上）
export function shouldAutoActivate(joins: JoinRecord[], now: number): boolean {
  return (
    countInWindow(joins, now, 60_000) >= AUTO_ACTIVATE_JOINS_1MIN &&
    youngRatio(joins, now, 5 * 60_000) >= AUTO_ACTIVATE_YOUNG_RATIO
  );
}

// 🔐 認証の3条件（§5.8.5）のうち時刻の2条件を判定する。
// ボタン押下そのものは呼び出し側で確認済みとする。通過できれば null。
export function verifyBlockReason(
  joinedAtMs: number,
  accountCreatedAtMs: number,
  now: number,
): string | null {
  if (now - accountCreatedAtMs < VERIFY_ACCOUNT_AGE_MS)
    return "アカウント作成から24時間が経過していません。経過後に再度お試しください（閲覧はそのまま可能です）。";
  if (now - joinedAtMs < VERIFY_WAIT_MS)
    return "参加から10分が経過していません。少し待ってから再度お試しください。";
  return null;
}

export const STAGE_ORDER: Record<RaidStage, number> = {
  normal: 0,
  watch: 1,
  alert: 2,
  raid: 3,
};

// 📋 低速モード対象チャンネルの JSON 配列を読み出す（壊れていれば空）
export function parseChannelList(json: string | null): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}
