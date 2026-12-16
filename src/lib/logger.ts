/**
 * Minimal structured logger: one JSON line per event so logs can be shipped
 * to any aggregator (Datadog, Loki, CloudWatch) without a dependency.
 * Never log secrets, passwords, raw tokens, message content or audio.
 */
type Level = "debug" | "info" | "warn" | "error";
const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const min = (process.env.LOG_LEVEL as Level) ?? (process.env.NODE_ENV === "production" ? "info" : "debug");

function emit(level: Level, event: string, data?: Record<string, unknown>) {
  if (order[level] < order[min] || process.env.NODE_ENV === "test") return;
  const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...data });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (e: string, d?: Record<string, unknown>) => emit("debug", e, d),
  info: (e: string, d?: Record<string, unknown>) => emit("info", e, d),
  warn: (e: string, d?: Record<string, unknown>) => emit("warn", e, d),
  error: (e: string, d?: Record<string, unknown>) => emit("error", e, d),
};

export function errorInfo(err: unknown) {
  if (err instanceof Error) return { error: err.message, name: err.name };
  return { error: String(err) };
}
