// Structured logger. LOG_LEVEL is parsed in src/config/env.ts; this module
// has no Discord or config imports so every layer may use it.
export type LogLevel = "debug" | "info" | "warn" | "error";
const ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface Logger {
  debug(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  error(message: string, ...args: unknown[]): void;
}

export function createLogger(
  level: LogLevel = "info",
  scope = "mabubot-guard",
): Logger {
  const emit = (lvl: LogLevel, message: string, args: unknown[]): void => {
    if (ORDER[lvl] < ORDER[level]) return;
    const line = `${new Date().toISOString()} [${lvl.toUpperCase()}] [${scope}] ${message}`;
    if (lvl === "error") console.error(line, ...args);
    else if (lvl === "warn") console.warn(line, ...args);
    else console.log(line, ...args);
  };
  return {
    debug: (m, ...a) => emit("debug", m, a),
    info: (m, ...a) => emit("info", m, a),
    warn: (m, ...a) => emit("warn", m, a),
    error: (m, ...a) => emit("error", m, a),
  };
}
export const logger: Logger = createLogger();
