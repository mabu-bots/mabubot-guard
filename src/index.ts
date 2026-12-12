// Composition root: config -> store -> client -> handlers. No business
// logic lives here.
import { Client, EmbedBuilder, GatewayIntentBits, Partials } from "discord.js";
import { ConfigError, loadConfig } from "./config/env.js";
import { createLogger } from "./platform/logger.js";
import { GuardStore } from "./platform/store.js";
import { handleChatInputCommand } from "./discord/commands.js";
import { registerEvents } from "./discord/events.js";
import { RaidManager } from "./discord/raid.js";
import { applyWatching } from "./discord/watching.js";
import {
  EMBED_COLOR_ERROR,
  EMBED_FOOTER,
  configureEmbedFooter,
} from "./discord/embeds.js";
import { logCommandExec } from "./domain/exec-log.js";
import { attachReadyWatchdog } from "./discord/watchdog.js";
import { stopPresenceCycle } from "./discord/presence-cycle.js";

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  process.exit(1);
}
const log = createLogger(config.logLevel, "mabubot-guard");
for (const warning of config.warnings) log.warn(warning);
configureEmbedFooter(config.embedFooter);
if (!config.privilegedIntentsEnabled)
  log.warn(
    "ENABLE_PRIVILEGED_INTENTS is not set: GuildMembers/MessageContent " +
      "intents are OFF, so join detection and spam content checks are " +
      "degraded. Set ENABLE_PRIVILEGED_INTENTS=true (and enable the " +
      "intents in the Developer Portal) for full functionality.",
  );
if (!config.moderationActionsEnabled)
  log.warn(
    "MODERATION_ACTIONS_ENABLED is not set: punitive actions (timeout/" +
      "kick/ban/clear, anti-spam auto-timeout/delete, raid-mode " +
      "activation/quarantine) are DISABLED; detection and logging only. " +
      "Set MODERATION_ACTIONS_ENABLED=true to enable them.",
  );

const store = new GuardStore(config.dataDir, {
  backupRetention: config.dbBackupRetention,
  logger: log,
});

const intents = [
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMessages,
  GatewayIntentBits.GuildModeration,
];
if (config.privilegedIntentsEnabled) {
  intents.push(
    GatewayIntentBits.GuildMembers, // privileged: raid join detection
    GatewayIntentBits.MessageContent, // privileged: anti-spam content
  );
}
const client = new Client({
  intents,
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.GuildMember,
    Partials.User,
  ],
});

const stopWatchdog = attachReadyWatchdog(client);
const raid = new RaidManager(client, store, {
  moderationActionsEnabled: config.moderationActionsEnabled,
});

client.once("ready", () => {
  log.info(`Logged in as ${client.user?.tag}`);
  raid.start();
  applyWatching(client, store);
  // Commands are registered only by `npm run sync:commands`.
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isButton()) {
    try {
      const id = interaction.customId;
      if (id === "raidverify") {
        await raid.handleVerifyButton(interaction);
        return;
      }
      if (
        id.startsWith("raidon:") ||
        id.startsWith("raidoff:") ||
        id.startsWith("raidignore:")
      ) {
        if (!(await RaidManager.requireModerator(interaction))) return;
        const guild = interaction.guild;
        if (!guild) return;
        if (id.startsWith("raidon:")) {
          const result = await raid.activate(guild, interaction.user.id);
          await interaction.reply({ content: result, ephemeral: true });
        } else if (id.startsWith("raidoff:")) {
          const result = await raid.deactivate(guild, interaction.user.id);
          await interaction.reply({ content: result, ephemeral: true });
        } else {
          const eventId = Number(id.split(":")[1]);
          const ev = Number.isFinite(eventId)
            ? store.getRaidEvent(eventId)
            : null;
          if (ev && !ev.activated_by) {
            store.updateRaidEvent(ev.id, {
              ended_at: new Date().toISOString(),
              false_positive: 1,
            });
          } else if (ev) {
            await raid.deactivate(guild, interaction.user.id, true);
          }
          await interaction.reply({
            content: "誤報として閉じました。",
            ephemeral: true,
          });
        }
        return;
      }
    } catch (error) {
      log.error("raid button failed:", error);
    }
    return;
  }
  if (!interaction.isChatInputCommand()) return;
  const execLog = {
    commandName: interaction.commandName,
    route: "slash" as const,
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    userId: interaction.user.id,
  };
  try {
    await handleChatInputCommand(interaction, client, store, raid, {
      moderationActionsEnabled: config.moderationActionsEnabled,
    });
    logCommandExec(execLog);
  } catch (error) {
    logCommandExec({ ...execLog, error });
    log.error("interaction failed", error);
    const embed = new EmbedBuilder()
      .setTitle("⚠️ 処理に失敗しました")
      .setDescription("処理に失敗しました。")
      .setColor(EMBED_COLOR_ERROR)
      .setFooter({ text: EMBED_FOOTER })
      .setTimestamp(new Date());
    if (interaction.replied || interaction.deferred) {
      await interaction
        .followUp({ embeds: [embed], ephemeral: true })
        .catch(() => undefined);
    } else {
      await interaction
        .reply({ embeds: [embed], ephemeral: true })
        .catch(() => undefined);
    }
  }
});

registerEvents(client, store, raid, {
  moderationActionsEnabled: config.moderationActionsEnabled,
});

client.on("error", (error) => log.error("client error:", error));
client.on("shardError", (error) => log.error("shard error:", error));
process.on("unhandledRejection", (reason) =>
  log.error("unhandled rejection:", reason),
);
process.on("uncaughtException", (error) =>
  log.error("uncaught exception:", error),
);

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(`received ${signal}, shutting down`);
  raid.stop();
  stopWatchdog();
  stopPresenceCycle();
  client.destroy();
  store.close();
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

try {
  await client.login(config.token);
} catch (error) {
  log.error("login failed:", error);
  store.close();
  process.exit(1);
}
