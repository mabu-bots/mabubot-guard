import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { ChatInputCommandInteraction, Client, Guild } from "discord.js";
import {
  MODERATION_DISABLED_MESSAGE,
  isPunitiveModSubcommand,
} from "../src/domain/safety.js";
import { evaluateSpam, type RecentMessage } from "../src/domain/spam.js";
import { spamDetectionOnlyDescription } from "../src/domain/mod-log-text.js";
import { handleModCommand } from "../src/discord/mod.js";
import { RaidManager } from "../src/discord/raid.js";
import { GuardStore } from "../src/platform/store.js";

describe("safety gate (punitive actions opt-in)", () => {
  it("classifies punitive /mod subcommands", () => {
    for (const sub of ["timeout", "untimeout", "kick", "ban", "unban", "clear"])
      assert.equal(isPunitiveModSubcommand(sub), true, sub);
    for (const sub of ["add", "list", "set", "disable"])
      assert.equal(isPunitiveModSubcommand(sub), false, sub);
  });
  it("spam detection thresholds are unchanged", () => {
    const now = 100_000;
    const msgs: RecentMessage[] = Array.from({ length: 6 }, (_, i) => ({
      atMs: now - i * 100,
      content: `m${i}`,
      messageId: `${i}`,
      channelId: "c",
    }));
    assert.equal(evaluateSpam(msgs, now, "m0").triggered, true);
    assert.equal(evaluateSpam(msgs.slice(0, 5), now, "x").triggered, false);
    const same: RecentMessage[] = Array.from({ length: 5 }, (_, i) => ({
      atMs: now - i * 1000,
      content: "spam",
      messageId: `${i}`,
      channelId: "c",
    }));
    assert.equal(evaluateSpam(same, now, "spam").triggered, true);
  });
  it("detection-only log never claims a timeout happened", () => {
    const text = spamDetectionOnlyDescription({
      userId: "1",
      in5s: 6,
      sameIn10s: 5,
    });
    assert.match(text, /検知/);
    assert.match(text, /行っていません/);
    assert.doesNotMatch(text, /タイムアウトしました/);
  });
  it("/mod timeout is refused while disabled (no Discord action)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "safety-"));
    try {
      const store = new GuardStore(dir);
      let reply: unknown = null;
      const interaction = {
        guildId: "111111111111111111",
        guild: {},
        options: {
          getSubcommand: () => "timeout",
          getSubcommandGroup: () => null,
        },
        replied: false,
        deferred: false,
        reply: async (payload: unknown) => {
          reply = payload;
        },
      } as unknown as ChatInputCommandInteraction;
      await handleModCommand(interaction, {} as Client, store, {});
      const embeds = (
        reply as { embeds: Array<{ data: { description: string } }> }
      ).embeds;
      assert.match(embeds[0]!.data.description, /MODERATION_ACTIONS_ENABLED/);
      store.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("raid activation is refused while disabled", async () => {
    const dir = mkdtempSync(join(tmpdir(), "safety-"));
    try {
      const store = new GuardStore(dir);
      const raid = new RaidManager({} as Client, store, {});
      const result = await raid.activate(
        { id: "111111111111111111" } as Guild,
        "222222222222222222",
      );
      assert.equal(result, MODERATION_DISABLED_MESSAGE);
      assert.equal(
        store.getRaidSettings("111111111111111111").raid_until_ms,
        0,
      );
      store.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
