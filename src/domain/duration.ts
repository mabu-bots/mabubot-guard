// Pure duration parsing/formatting (no Discord imports).
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}日`);
  if (hours) parts.push(`${hours}時間`);
  if (minutes) parts.push(`${minutes}分`);
  // 📌 より大きい単位で割り切れる場合を除き、秒は常に出す
  if (seconds || !parts.length) parts.push(`${seconds}秒`);
  return parts.join("");
}

// 🕐 期間のパース（/mod timeout など）。
// `30s` / `10m` / `1h` / `1d` / `1w`、日本語の `30秒` / `10分` /
// `2時間` / `3日` / `1週間`、組み合わせ `1時間30分` / `1d12h` を受ける。
// 単位なしの数値だけの場合は分として読む。使えない入力は null。
export function parseDurationMs(input: string): number | null {
  const text = input
    .trim()
    .replace(/[０-９]/g, (c) => String("０１２３４５６７８９".indexOf(c)))
    .replace(/　/g, " ")
    .replace(/\s+/g, "");
  if (!text) return null;
  const unitMs: Array<[RegExp, number]> = [
    [/(\d+(?:\.\d+)?)(?:週間|週|w)/, 7 * 86400000],
    [/(\d+(?:\.\d+)?)(?:日|d)/, 86400000],
    [/(\d+(?:\.\d+)?)(?:時間|時|h)/, 3600000],
    [/(\d+(?:\.\d+)?)(?:分|min|m)/, 60000],
    [/(\d+(?:\.\d+)?)(?:秒|sec|s)/, 1000],
  ];
  let total = 0;
  let matched = false;
  let rest = text;
  for (const [re, ms] of unitMs) {
    const m = rest.match(re);
    if (m) {
      matched = true;
      total += Number(m[1]) * ms;
      rest = rest.replace(m[0], "");
    }
  }
  if (!matched && /^\d+(?:\.\d+)?$/.test(rest)) {
    total = Number(rest) * 60000;
    matched = true;
    rest = "";
  }
  if (!matched || rest !== "" || total <= 0) return null;
  return total;
}

// ------------------------------------------
// 🔧 汎用ユーティリティ
// ------------------------------------------
// 📄 埋め込みの説明文の上限（4096字）を超えないよう行を連結する。
// 入らなかった行は捨て、件数を omitted で返す（返信全体を失敗させない）。
export function joinLinesWithinLimit(
  lines: string[],
  maxChars = 3800,
): { text: string; omitted: number } {
  const kept: string[] = [];
  let length = 0;
  for (const line of lines) {
    const next = length + (kept.length ? 1 : 0) + line.length;
    if (next > maxChars) break;
    kept.push(line);
    length = next;
  }
  return { text: kept.join("\n"), omitted: lines.length - kept.length };
}
