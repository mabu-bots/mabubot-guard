# Parity checklist — mabubot-guard

Production copy (`original/`) vs this redesign. Machine-checked items run
in `npm test` (`tests/parity.test.ts`); fixtures under `tests/fixtures/`
were extracted from the production copy before the redesign and contain
no secrets or real IDs.

## Machine-checked

- [x] Slash commands: 5 top-level (`mod`, `raid`, `watching`, `ping`,
  `help`), all subcommands/groups/options/descriptions/default
  permissions identical (`tests/fixtures/commands.json`, deep-equal vs
  `allCommands.toJSON()`).
- [x] SQLite schema identical (`settings`, `warns`, `mod_log`,
  `idx_warns_guild_user`, `raid_settings`, `raid_events`,
  `raid_quarantine`; `tests/fixtures/schema.sql` vs a freshly created
  DB). Existing production DB (`data/mabubot-guard.db`) opens
  unconverted, including per-guild raid settings.
- [x] Thresholds: spam 6/5s, same-content 5/10s, auto-timeout 10min
  (30min in raid mode), raid auto-activate 20 joins/min + 80% young.
- [x] Ported production tests: duration parsing, hierarchy checks,
  raid stages/verify, store, backup, presence cycle, READY watchdog,
  exec-log format, watching permission/text.

## Manually verified (code carried over, strings unchanged)

- [x] Japanese user-facing strings: help text, mod replies, raid
  notices/buttons (`raidverify`, `raidon:`, `raidoff:`, `raidignore:`),
  watching replies, error embeds — handler bodies moved unchanged into
  `src/discord/`; only imports/log prefixes and the safety gate added.
- [x] Automatic features: anti-spam detection/exemptions/cooldown,
  raid stage transitions and calm-down, quarantine + verification
  (button + 10min + 24h), slowmode save/restore, invite pause,
  presence cycle, READY watchdog, startup DB backup, exec log format.
- [x] Scheduled jobs: raid tick (30s), spam-map prune (10min), presence
  cycle, watchdog interval (all stopped on SIGINT/SIGTERM).
- [x] Env compatibility: `DISCORD_TOKEN`, `DISCORD_APPLICATION_ID`,
  `DATA_DIR`, `WATCHING_TEXT`, `DB_BACKUP_RETENTION`,
  `DISCORD_GUILD_ID(S)` unchanged.

## Intentional changes (safety/public-readiness)

- Punitive actions are opt-in: without `MODERATION_ACTIONS_ENABLED=true`
  no timeout/untimeout/kick/ban/unban/clear, no anti-spam
  auto-timeout/delete (detection-only mod-log notice with new wording),
  no raid activation/quarantine. New refusal message explains the flag.
  Restorative actions (raid deactivate, verify) and record-only
  features (warns, status) work while disabled. Covered by
  `tests/safety.test.ts` and `tests/config.test.ts`.
- Privileged intents are opt-in: `ENABLE_PRIVILEGED_INTENTS=true`
  required for GuildMembers/MessageContent (startup warning when off).
- `EMBED_FOOTER` / `LOG_LEVEL` added; defaults preserve production.
- Invalid `DB_BACKUP_RETENTION` now fails fast (previously `NaN`).
- Personal infrastructure references removed from docs/comments; no
  guild/channel/role IDs were hardcoded in production code (mod-log /
  raid channels and roles are per-guild DB settings, as before).
