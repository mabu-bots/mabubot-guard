// Environment parsing and validation. This is the ONLY module that reads
// process.env. Old variable names keep working; renamed/new flags accept
// both spellings (see aliases below). Unknown keys that look like ours are
// reported as warnings so typos (e.g. DISCORD_TOKNE) are visible at startup
// instead of silently doing nothing.
import type { LogLevel } from "../platform/logger.js";

export interface BotConfig {
  token: string;
  applicationId: string | null;
  dataDir: string;
  dbBackupRetention: number;
  logLevel: LogLevel;
  embedFooter: string;
  /** Privileged Gateway intents (GuildMembers + MessageContent) are opt-in. */
  privilegedIntentsEnabled: boolean;
  /** Punitive moderation actions are explicit opt-in (default OFF). */
  moderationActionsEnabled: boolean;
  watchingText: string | null;
  guildIds: string[];
  warnings: string[];
}

export class ConfigError extends Error {}

const KNOWN_KEYS = new Set([
  "DISCORD_TOKEN",
  "DISCORD_APPLICATION_ID",
  "DISCORD_GUILD_ID",
  "DISCORD_GUILD_IDS",
  "DATA_DIR",
  "DB_BACKUP_RETENTION",
  "LOG_LEVEL",
  "EMBED_FOOTER",
  "ENABLE_PRIVILEGED_INTENTS",
  "PRIVILEGED_INTENTS_ENABLED",
  "MODERATION_ACTIONS_ENABLED",
  "ENABLE_MODERATION_ACTIONS",
  "WATCHING_TEXT",
]);
const OUR_PREFIX =
  /^(DISCORD|DATA|DB|LOG|EMBED|WATCHING|MODERATION|ENABLE|PRIVILEGED)_/;

function parseBool(env: NodeJS.ProcessEnv, names: string[]): boolean {
  for (const name of names) {
    const raw = env[name]?.trim().toLowerCase();
    if (!raw) continue;
    if (["1", "true", "yes", "on"].includes(raw)) return true;
    if (["0", "false", "no", "off"].includes(raw)) return false;
    throw new ConfigError(
      `${name} must be a boolean (true/false), got: ${env[name]}`,
    );
  }
  return false;
}

function parseSnowflake(name: string, raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (!/^\d{17,20}$/.test(value))
    throw new ConfigError(
      `${name} must be a Discord snowflake ID (17-20 digits).`,
    );
  return value;
}

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  opts: { requireToken?: boolean; requireApplicationId?: boolean } = {},
): BotConfig {
  const warnings: string[] = [];
  for (const key of Object.keys(env)) {
    if (OUR_PREFIX.test(key) && !KNOWN_KEYS.has(key))
      warnings.push(
        `unknown environment variable ${key} (typo? it is ignored)`,
      );
  }
  const token = env.DISCORD_TOKEN?.trim() ?? "";
  if (opts.requireToken !== false && !token)
    throw new ConfigError(
      "DISCORD_TOKEN is required. Copy .env.example to .env and set it.",
    );
  const applicationId = parseSnowflake(
    "DISCORD_APPLICATION_ID",
    env.DISCORD_APPLICATION_ID,
  );
  if (opts.requireApplicationId && !applicationId)
    throw new ConfigError(
      "DISCORD_TOKEN and DISCORD_APPLICATION_ID are required.",
    );
  const guildIds = [
    ...new Set(
      (env.DISCORD_GUILD_IDS ?? env.DISCORD_GUILD_ID ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .map((id) => parseSnowflake("DISCORD_GUILD_IDS", id) as string),
    ),
  ];
  const retentionRaw = env.DB_BACKUP_RETENTION?.trim();
  const dbBackupRetention = retentionRaw ? Number(retentionRaw) : 10;
  if (!Number.isInteger(dbBackupRetention) || dbBackupRetention < 1)
    throw new ConfigError(
      `DB_BACKUP_RETENTION must be a positive integer, got: ${retentionRaw}`,
    );
  const logLevelRaw = (env.LOG_LEVEL?.trim().toLowerCase() ||
    "info") as LogLevel;
  if (!["debug", "info", "warn", "error"].includes(logLevelRaw))
    throw new ConfigError(
      `LOG_LEVEL must be debug|info|warn|error, got: ${env.LOG_LEVEL}`,
    );
  return {
    token,
    applicationId,
    dataDir: env.DATA_DIR?.trim() || "./data",
    dbBackupRetention,
    logLevel: logLevelRaw,
    embedFooter: env.EMBED_FOOTER?.trim() || "✨ まぶさば",
    privilegedIntentsEnabled: parseBool(env, [
      "ENABLE_PRIVILEGED_INTENTS",
      "PRIVILEGED_INTENTS_ENABLED",
    ]),
    moderationActionsEnabled: parseBool(env, [
      "MODERATION_ACTIONS_ENABLED",
      "ENABLE_MODERATION_ACTIONS",
    ]),
    watchingText: env.WATCHING_TEXT?.trim() || null,
    guildIds,
    warnings,
  };
}
