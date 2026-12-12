import type { Client } from "discord.js";
import {
  NOT_READY_LIMIT_MS,
  ReadyWatchdog,
  WATCHDOG_INTERVAL_MS,
} from "../platform/watchdog.js";

export function attachReadyWatchdog(
  client: Client,
  options: {
    limitMs?: number;
    intervalMs?: number;
    log?: (message: string) => void;
    exit?: (code: number) => void;
  } = {},
): () => void {
  const limitMs = options.limitMs ?? NOT_READY_LIMIT_MS;
  const intervalMs = options.intervalMs ?? WATCHDOG_INTERVAL_MS;
  const log = options.log ?? ((message: string) => console.error(message));
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const watchdog = new ReadyWatchdog(Date.now());
  const timer = setInterval(() => {
    const now = Date.now();
    watchdog.observe(client.isReady(), now);
    if (!watchdog.isExpired(now, limitMs)) return;
    log(
      `[watchdog] READY が ${Math.round(limitMs / 1000)} 秒以上来ないためプロセスを終了します (pm2 が再起動します)`,
    );
    watchdog.onFire(now);
    exit(1);
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
