// Safety gate for punitive moderation actions. They are OFF by default
// and require MODERATION_ACTIONS_ENABLED=true (explicit opt-in). Manual
// commands, the anti-spam auto-timeout/delete and raid-mode activation /
// quarantine all check this gate; restorative actions (deactivate raid
// mode, verify, untimeout is punitive-gated like the rest) and read-only
// or record-only features (warn list/add, status, detection notices)
// keep working while disabled.
export const MODERATION_DISABLED_MESSAGE =
  "処罰アクションは無効化されています。サーバー管理者が環境変数 MODERATION_ACTIONS_ENABLED=true を設定すると有効になります。";

export const PUNITIVE_MOD_SUBCOMMANDS = new Set([
  "timeout",
  "untimeout",
  "kick",
  "ban",
  "unban",
  "clear",
]);

export function isPunitiveModSubcommand(sub: string): boolean {
  return PUNITIVE_MOD_SUBCOMMANDS.has(sub);
}
