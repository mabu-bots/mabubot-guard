// Pure presence-cycle text/scheduling logic (no Discord imports).
export const PRESENCE_SEND_LEAD_MS = 200;
// ⏱️ 経過時間を分粒度で整形する（1時間26分 / 26分 / 0分）
export function formatElapsedMinutes(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0
    ? `${hours}時間${String(minutes).padStart(2, "0")}分`
    : `${minutes}分`;
}

// 🎮 時刻 at におけるプレゼンス文字列を返す
export function presenceCycleText(
  botName: string,
  startedAt: number,
  at: Date,
): string {
  const phase = Math.floor(at.getTime() / 60_000) % 2;
  if (phase === 1) {
    const jst = new Date(at.getTime() + 9 * 3_600_000);
    const hh = String(jst.getUTCHours()).padStart(2, "0");
    const mm = String(jst.getUTCMinutes()).padStart(2, "0");
    return `${botName} | 現在時刻 ${hh}:${mm} JST`;
  }
  return `${botName} | 起動して ${formatElapsedMinutes(at.getTime() - startedAt)}`;
}

// ⏰ 次の分の境界と、その値で先行送信すべき時刻を返す。送信予定時刻を
// 過ぎている場合は翌分の境界へ前進する（過ぎた予定で即時発火を繰り返すと
// 送信を連打して Gateway レート制限にかかるため、この前進処理が必須）。
export function nextPresenceSend(nowMs: number): {
  sendAt: number;
  boundary: number;
} {
  let boundary = Math.floor(nowMs / 60_000) * 60_000 + 60_000;
  let sendAt = boundary - PRESENCE_SEND_LEAD_MS;
  if (sendAt <= nowMs) {
    boundary += 60_000;
    sendAt = boundary - PRESENCE_SEND_LEAD_MS;
  }
  return { sendAt, boundary };
}
