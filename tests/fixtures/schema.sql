CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS warns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        moderator_id TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        created_at_ms INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS mod_log (
        guild_id TEXT PRIMARY KEY,
        channel_id TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_warns_guild_user ON warns (guild_id, user_id);
      CREATE TABLE IF NOT EXISTS raid_settings (
        guild_id TEXT PRIMARY KEY,
        watch_joins INTEGER NOT NULL DEFAULT 10,
        alert_joins_min INTEGER NOT NULL DEFAULT 10,
        alert_joins_5min INTEGER NOT NULL DEFAULT 30,
        young_ratio REAL NOT NULL DEFAULT 0.5,
        auto_activate INTEGER NOT NULL DEFAULT 0,
        gating_always INTEGER NOT NULL DEFAULT 0,
        slowmode_seconds INTEGER NOT NULL DEFAULT 10,
        slowmode_channels TEXT,
        verify_channel_id TEXT,
        talk_role_id TEXT,
        quarantine_role_id TEXT,
        duration_minutes INTEGER NOT NULL DEFAULT 60,
        watch_off_until_ms INTEGER NOT NULL DEFAULT 0,
        raid_until_ms INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS raid_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        peak_stage TEXT NOT NULL,
        activated_by TEXT,
        joins INTEGER NOT NULL DEFAULT 0,
        leaves INTEGER NOT NULL DEFAULT 0,
        auto_timeouts INTEGER NOT NULL DEFAULT 0,
        deleted INTEGER NOT NULL DEFAULT 0,
        quarantined INTEGER NOT NULL DEFAULT 0,
        verified INTEGER NOT NULL DEFAULT 0,
        false_positive INTEGER NOT NULL DEFAULT 0,
        prev_state TEXT
      );
      CREATE TABLE IF NOT EXISTS raid_quarantine (
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        joined_at TEXT NOT NULL,
        account_created_at TEXT NOT NULL,
        verified_at TEXT,
        PRIMARY KEY (guild_id, user_id)
      );
