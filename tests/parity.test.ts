import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { allCommands } from "../src/discord/commands.js";
import { GuardStore } from "../src/platform/store.js";

// Fixtures were extracted from the production copy (original/) before the
// redesign: command definitions via allCommands.map(c => c.toJSON()) and
// the CREATE TABLE/INDEX statements from the original store. They contain
// no secrets or real IDs.
const fixtureDir = join(process.cwd(), "tests", "fixtures");

function normalizeSql(sql: string): string[] {
  return sql
    .split(";")
    .map((s) =>
      s
        .replace(/IF NOT EXISTS/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .sort();
}

describe("parity with production", () => {
  it("slash command definitions are identical to production", () => {
    const expected = JSON.parse(
      readFileSync(join(fixtureDir, "commands.json"), "utf8"),
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(allCommands.map((c) => c.toJSON()))),
      expected,
    );
  });
  it("SQLite schema is identical to production (existing DB opens unconverted)", () => {
    const dir = mkdtempSync(join(tmpdir(), "parity-"));
    try {
      const store = new GuardStore(dir);
      store.close();
      const db = new DatabaseSync(join(dir, "mabubot-guard.db"), {
        readOnly: true,
      });
      const rows = db
        .prepare(
          "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
        )
        .all() as Array<{ sql: string }>;
      db.close();
      const expected = normalizeSql(
        readFileSync(join(fixtureDir, "schema.sql"), "utf8"),
      );
      assert.deepEqual(
        normalizeSql(rows.map((r) => r.sql).join(";")),
        expected,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("spam/raid thresholds match production", async () => {
    const s = await import("../src/domain/spam.js");
    const r = await import("../src/domain/raid.js");
    assert.deepEqual(
      [
        s.SPAM_COUNT,
        s.SPAM_WINDOW_MS,
        s.SPAM_SAME_COUNT,
        s.SPAM_SAME_WINDOW_MS,
        s.AUTO_TIMEOUT_MS,
      ],
      [6, 5_000, 5, 10_000, 600_000],
    );
    assert.equal(r.RAID_SPAM_TIMEOUT_MS, 30 * 60_000);
    assert.equal(r.AUTO_ACTIVATE_JOINS_1MIN, 20);
    assert.equal(r.AUTO_ACTIVATE_YOUNG_RATIO, 0.8);
  });
});
