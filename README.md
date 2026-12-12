# mabubot-guard

Discord bot for moderation, anti-spam, raid defence and a watching-status
presence. TypeScript + discord.js v14, Node.js >= 22 (24 recommended),
SQLite via the built-in `node:sqlite` (no native dependencies).
Standalone: it does not connect to any other bot or service.

📜 Changelog: [CHANGELOG.md](CHANGELOG.md) · Parity checklist:
[docs/parity.md](docs/parity.md)

## ✨ Features

- **🛡️ Moderation**: warns (stored in SQLite), timeout/untimeout, kick,
  ban/unban, bulk message clear, and a moderation log channel. Every
  action checks the executor's permissions and role hierarchy
  (self/bot/owner/Administrator targets are refused; unknown executor
  position fails closed). Pre-emptive ban of non-members is allowed.
- **🚨 Anti-spam**: 6+ messages in 5s or 5 identical in 10s triggers a
  10-minute timeout + deletion of the spam across channels + mod-log
  entry (moderators and the owner are exempt; 60s re-trigger cooldown;
  the log records success/failure truthfully).
- **🛡️ Raid defence**: join bursts and young-account ratio are monitored
  in stages (normal → watch → alert) with mod-log notifications. Raid
  mode (button approval or `/raid on`) pauses invites, applies slowmode
  to configured channels and quarantines new joiners; deactivation
  restores the previous slowmode exactly. Quarantined members verify via
  button + 10 minutes since joining + account age 24h. Auto-activation
  is off unless enabled per guild (`/raid set auto-activate`, double
  condition: 20+ joins/min and 80%+ young accounts). Joining or being
  new never causes an automatic ban/kick.
- **👀 Presence**: minute-alternating Playing status; `/watching` stores a
  custom text for compatibility (display stays in the cycle format).

## ⚠️ Safety defaults (read before deploying)

Punitive actions are **explicit opt-in and OFF by default**:

- Without `MODERATION_ACTIONS_ENABLED=true`, `/mod timeout|untimeout|
  kick|ban|unban|clear` are refused, anti-spam is detection-only
  (mod-log notice, no timeout/delete), and raid mode cannot be
  activated or quarantine anyone. Warns, status, detection notices,
  raid deactivation and verification keep working.
- Without `ENABLE_PRIVILEGED_INTENTS=true`, the GuildMembers and
  MessageContent privileged intents are off, so join detection and spam
  content checks are degraded.

To restore the previous production behaviour, set **both** to `true`
(and enable the privileged intents in the Developer Portal).

## ⌨️ Commands

`/mod` permissions differ per subcommand (warn/timeout/untimeout:
Moderate Members; kick: Kick Members; ban/unban: Ban Members;
clear/log: Manage Guild). `/raid` is moderator+ (set/setup/watch-off:
Manage Guild). `/watching` requires Manage Guild.

| コマンド | 説明 | 備考 |
| --- | --- | --- |
| `/mod warn add user:<ユーザー> [reason:<理由>]` | 警告を追加（SQLiteに保存） | メンバーをモデレート |
| `/mod warn list user:<ユーザー>` | 警告履歴を表示 | メンバーをモデレート |
| `/mod timeout user:<ユーザー> duration:<期間> [reason:<理由>]` | タイムアウト（期間は `10m` / `1h` / `1d` / `30分` / `2時間`、最大28日） | メンバーをモデレート |
| `/mod untimeout user:<ユーザー>` | タイムアウト解除 | メンバーをモデレート |
| `/mod kick user:<ユーザー> [reason:<理由>]` | キック | メンバーをキック |
| `/mod ban user:<ユーザー> [delete-days:<0〜7>] [reason:<理由>]` | BAN（過去メッセージの削除日数も指定可） | メンバーをBAN |
| `/mod unban user-id:<ユーザーID>` | BAN解除 | メンバーをBAN |
| `/mod clear count:<1〜100>` | メッセージを一括削除（14日より前のメッセージは削除できません） | サーバーの管理 |
| `/mod log set channel:<#チャンネル>` | モデレーションログの通知先を設定 | サーバーの管理 |
| `/mod log disable` | モデレーションログを止める | サーバーの管理 |
| `/raid status` | 現在の段階・直近の参加・設定を表示 | モデレーター |
| `/raid on [minutes:<5〜720>]` | レイドモードを手動で発動 | モデレーター |
| `/raid off` | レイドモードを解除し、適用した変更をすべて戻す | モデレーター |
| `/raid set [watch-joins] [alert-1min] [alert-5min] [young-percent] [auto-activate] [gating-always] [slowmode-seconds] [duration-minutes]` | 検知の閾値などを設定 | 管理者 |
| `/raid setup [slowmode-channel] [verify-channel] [talk-role] [quarantine-role]` | 対象チャンネルとロールを設定（認証チャンネル指定時は認証メッセージを投稿） | 管理者 |
| `/raid watch-off [minutes:<1〜1440>]` | 検知の通知を一時停止（記録は継続、既定120分） | 管理者 |
| `/watching set text:<文言>` | プレゼンスのカスタム文言を保存（Bot全体に適用、SQLiteに保存） | サーバーの管理 |
| `/watching show` | 現在表示中のプレゼンスを表示 | サーバーの管理 |
| `/watching reset` | カスタム文言を消去 | サーバーの管理 |
| `/ping` | 応答確認 | |
| `/help` | コマンド一覧を表示 | 公開表示 |

Command registration happens only via `npm run sync:commands` (overwrite
sync with verification); the bot never syncs on startup.
`npm run clear:commands` deletes all commands of the application
(global, plus guild-scoped ones when `DISCORD_GUILD_IDS` is set).

## 🚀 Quickstart

1. Create a Discord application + bot in the
   [Developer Portal](https://discord.com/developers/applications).
2. Enable the privileged intents you need (see below), invite the bot
   with View Channel / Send Messages / Embed Links / Moderate Members /
   Kick Members / Ban Members / Manage Messages / Manage Roles, and put
   the bot's role above the roles it must act on.
3. Configure and run:

```bash
cp .env.example .env   # set DISCORD_TOKEN / DISCORD_APPLICATION_ID
npm ci
npm run build
npm run sync:commands  # first run / after command changes
npm start
```

> [!NOTE]
> `.env` is not loaded automatically by the bot itself. Export the
> variables in your shell, use systemd `EnvironmentFile=`
> (see `deploy/mabubot-guard.service`), or start via pm2
> (`pm2 start deploy/ecosystem.config.cjs`), which reads `.env` for you.
> Without a token the process exits immediately with a clear error and
> sends nothing.

Development: `npm run dev`, `npm run typecheck`, `npm test`,
`npm run check` (layer boundaries + public-readiness scan),
`npm run format:check`. `./build.sh` / `build.bat` run install →
typecheck → build → test in one go.

## ⚙️ Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DISCORD_TOKEN` | yes | Bot token |
| `DISCORD_APPLICATION_ID` | for sync/clear | Application ID |
| `MODERATION_ACTIONS_ENABLED` | for punitive actions | `true` enables timeout/kick/ban/clear, anti-spam auto-timeout/delete, raid activation/quarantine. **Default off** (detection/logging only). Alias: `ENABLE_MODERATION_ACTIONS` |
| `ENABLE_PRIVILEGED_INTENTS` | for full function | `true` enables GuildMembers + MessageContent intents (also enable them in the Developer Portal). **Default off**. Alias: `PRIVILEGED_INTENTS_ENABLED` |
| `DATA_DIR` | no | SQLite directory. Default `./data` (`data/mabubot-guard.db`) |
| `WATCHING_TEXT` | no | Custom presence text (a `/watching set` value takes precedence) |
| `DB_BACKUP_RETENTION` | no | Startup DB backups kept under `data/backups/`. Default `10` |
| `LOG_LEVEL` | no | `debug`/`info`/`warn`/`error`. Default `info` |
| `EMBED_FOOTER` | no | Embed footer text. Default `✨ まぶさば` |
| `DISCORD_GUILD_IDS` / `DISCORD_GUILD_ID` | no | Guild IDs for `clear:commands` (comma-separated; old singular name still works) |

Unknown variables that look like ours (e.g. `DISCORD_TOKNE`) produce a
startup warning so typos are visible. Invalid values fail fast.

## 🔐 Intents & permissions

- Intents: Guilds, GuildMessages, GuildModeration always; GuildMembers +
  MessageContent (both privileged) only with
  `ENABLE_PRIVILEGED_INTENTS=true`.
- Permissions: View Channel, Send Messages, Embed Links, Moderate
  Members, Kick Members, Ban Members, Manage Messages, Manage Roles
  (quarantine/talk roles). Timeout/kick/ban only affect members below
  the bot's highest role.

## 🔀 Migrating from the previous deployment

- The DB format is unchanged: point `DATA_DIR` at the existing `data/`
  directory (or copy `mabubot-guard.db` plus `-wal`/`-shm` while
  stopped) and the bot opens it unconverted — warns, mod-log channel,
  raid settings/events/quarantine and the watching text all carry over.
  Schema parity is covered by tests (`tests/parity.test.ts`). Note that
  per-guild raid settings such as `auto_activate`/`gating_always` are
  preserved, but they only take effect once
  `MODERATION_ACTIONS_ENABLED=true`.
- **Required new settings** to restore previous behaviour:
  `ENABLE_PRIVILEGED_INTENTS=true` and `MODERATION_ACTIONS_ENABLED=true`.
  Start with them off to verify detection/logging first if you prefer.
- Do not run the old and new builds at the same time (double timeouts,
  deletions and log notices).

## 🗂️ Structure

- `src/config/` env parsing/validation (only place reading `process.env`)
- `src/platform/` logger, SQLite store, DB backup, READY watchdog core
- `src/domain/` pure logic (duration, hierarchy, spam, raid stages,
  safety gate, presence, exec log)
- `src/discord/` discord.js adapters (commands, events, mod, raid
  manager, embeds, sync/clear)
- `src/index.ts` composition root only

Layer rules are enforced by `scripts/check-boundaries.mjs`;
`scripts/check-public.mjs` scans for secrets/personal data. Both run in CI.

## License

MIT — see [LICENSE](LICENSE). (`"private": true` in package.json is kept
until the owner decides on publishing.)
