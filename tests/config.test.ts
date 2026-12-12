import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigError, loadConfig } from "../src/config/env.js";

const base = { DISCORD_TOKEN: "test-token" } as NodeJS.ProcessEnv;

describe("loadConfig", () => {
  it("defaults are safe: privileged intents OFF", () => {
    const c = loadConfig({ ...base });
    assert.equal(c.privilegedIntentsEnabled, false);
    assert.equal(c.dataDir, "./data");
    assert.equal(c.dbBackupRetention, 10);
    assert.equal(c.logLevel, "info");
    assert.deepEqual(c.warnings, []);
  });
  it("privileged intents opt-in accepts both spellings", () => {
    assert.equal(
      loadConfig({ ...base, ENABLE_PRIVILEGED_INTENTS: "true" })
        .privilegedIntentsEnabled,
      true,
    );
    assert.equal(
      loadConfig({ ...base, PRIVILEGED_INTENTS_ENABLED: "1" })
        .privilegedIntentsEnabled,
      true,
    );
    assert.equal(
      loadConfig({ ...base, ENABLE_PRIVILEGED_INTENTS: "false" })
        .privilegedIntentsEnabled,
      false,
    );
  });
  it("missing token fails with the production message", () => {
    assert.throws(() => loadConfig({}), /DISCORD_TOKEN is required/);
  });
  it("old DISCORD_GUILD_ID fallback still works, IDS wins", () => {
    assert.deepEqual(
      loadConfig({ ...base, DISCORD_GUILD_ID: "111111111111111111" }).guildIds,
      ["111111111111111111"],
    );
    assert.deepEqual(
      loadConfig({
        ...base,
        DISCORD_GUILD_ID: "111111111111111111",
        DISCORD_GUILD_IDS: "222222222222222222, 333333333333333333",
      }).guildIds,
      ["222222222222222222", "333333333333333333"],
    );
  });
  it("unknown look-alike keys warn (typo detection)", () => {
    const c = loadConfig({ ...base, DISCORD_TOKNE: "x" });
    assert.equal(c.warnings.length, 1);
    assert.match(c.warnings[0]!, /DISCORD_TOKNE/);
  });
  it("invalid values fail fast", () => {
    assert.throws(
      () => loadConfig({ ...base, DB_BACKUP_RETENTION: "abc" }),
      ConfigError,
    );
    assert.throws(
      () => loadConfig({ ...base, DB_BACKUP_RETENTION: "0" }),
      ConfigError,
    );
    assert.throws(
      () => loadConfig({ ...base, LOG_LEVEL: "loud" }),
      ConfigError,
    );
    assert.throws(
      () => loadConfig({ ...base, ENABLE_PRIVILEGED_INTENTS: "maybe" }),
      ConfigError,
    );
    assert.throws(
      () => loadConfig({ ...base, DISCORD_APPLICATION_ID: "not-an-id" }),
      ConfigError,
    );
  });
  it("punitive moderation actions are OFF by default, opt-in only", () => {
    assert.equal(loadConfig({ ...base }).moderationActionsEnabled, false);
    assert.equal(
      loadConfig({ ...base, MODERATION_ACTIONS_ENABLED: "true" })
        .moderationActionsEnabled,
      true,
    );
    assert.equal(
      loadConfig({ ...base, ENABLE_MODERATION_ACTIONS: "yes" })
        .moderationActionsEnabled,
      true,
    );
  });
});
