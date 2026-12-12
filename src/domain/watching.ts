export const DEFAULT_WATCHING_TEXT = "まぶさばを見守り中";
export const WATCHING_SETTING_KEY = "watching_text";

// 🔍 カスタム文言を解決する: 保存値 → 環境変数 → 既定値
export function resolveWatchingText(
  stored: string | null | undefined,
  envText: string | null | undefined,
): string {
  if (stored?.trim()) return stored.trim();
  if (envText?.trim()) return envText.trim();
  return DEFAULT_WATCHING_TEXT;
}
