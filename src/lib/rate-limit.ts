import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { errorInfo, logger } from "@/lib/logger";
import { isOwner } from "@/lib/env";

/**
 * Fixed-window rate limiting.
 *
 * Store selection (RATE_LIMIT_STORE):
 *   "db"     — counters live in PostgreSQL, shared by every app instance.
 *              Default whenever DATABASE_URL is set.
 *   "memory" — per-process counters. Default for the embedded single-process
 *              database (PGlite), and used by unit tests.
 * If the database store fails, the call falls back to the in-memory store
 * (some protection rather than none) and logs the failure.
 */
export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSec: number };

type Bucket = { count: number; resetAt: number };
const g = globalThis as unknown as { __parlaRl?: Map<string, Bucket> };
const store: Map<string, Bucket> = (g.__parlaRl ??= new Map());

export function memoryRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  if (store.size > 50_000) {
    for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
  }
  const b = store.get(key);
  if (!b || b.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (b.count >= limit) return { ok: false, remaining: 0, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  b.count += 1;
  return { ok: true, remaining: limit - b.count, retryAfterSec: 0 };
}

export function resetRateLimits() {
  store.clear();
}

export function rateLimitStore(): "db" | "memory" {
  const v = process.env.RATE_LIMIT_STORE;
  if (v === "db" || v === "memory") return v;
  return process.env.DATABASE_URL ? "db" : "memory";
}

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** One atomic upsert per call: a new window starts at 1, an open window increments. */
export async function dbRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): Promise<RateLimitResult> {
  const db = await getDb();
  const t = new Date(now);
  const reset = new Date(now + windowMs);
  const k = hashKey(key);
  const [row] = await db
    .insert(s.rateLimits)
    .values({ key: k, count: 1, resetAt: reset })
    .onConflictDoUpdate({
      target: s.rateLimits.key,
      set: {
        count: sql`case when ${s.rateLimits.resetAt} <= ${t.toISOString()}::timestamptz then 1 else ${s.rateLimits.count} + 1 end`,
        resetAt: sql`case when ${s.rateLimits.resetAt} <= ${t.toISOString()}::timestamptz then ${reset.toISOString()}::timestamptz else ${s.rateLimits.resetAt} end`,
      },
    })
    .returning({ count: s.rateLimits.count, resetAt: s.rateLimits.resetAt });
  // Occasional housekeeping keeps the table small without a scheduler.
  if (Math.random() < 0.01) await db.delete(s.rateLimits).where(lt(s.rateLimits.resetAt, new Date(now - 60 * 60_000)));
  if (row.count > limit) return { ok: false, remaining: 0, retryAfterSec: Math.max(1, Math.ceil((row.resetAt.getTime() - now) / 1000)) };
  return { ok: true, remaining: limit - row.count, retryAfterSec: 0 };
}

export async function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): Promise<RateLimitResult> {
  if (rateLimitStore() === "memory") return memoryRateLimit(key, limit, windowMs, now);
  try {
    return await dbRateLimit(key, limit, windowMs, now);
  } catch (err) {
    logger.error("rate_limit.db_failed", errorInfo(err));
    return memoryRateLimit(key, limit, windowMs, now);
  }
}

/** A per-account limit. The owner of a personal installation is never limited. */
export async function accountLimit(user: { email: string }, key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  if (isOwner(user.email)) return { ok: true, remaining: limit, retryAfterSec: 0 };
  return rateLimit(key, limit, windowMs);
}
