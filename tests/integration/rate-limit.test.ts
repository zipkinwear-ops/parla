/**
 * The shared (database) rate-limit store against a real embedded PostgreSQL.
 */
import { afterEach, describe, expect, it } from "vitest";
import { getDb, schema as s } from "@/db";
import { dbRateLimit, rateLimit, rateLimitStore } from "@/lib/rate-limit";

const saved = { store: process.env.RATE_LIMIT_STORE, url: process.env.DATABASE_URL };
afterEach(() => {
  if (saved.store === undefined) delete process.env.RATE_LIMIT_STORE;
  else process.env.RATE_LIMIT_STORE = saved.store;
});

describe("database rate limiter", () => {
  it("counts in a fixed window, blocks over the limit and starts a new window", async () => {
    const t = Date.parse("2026-12-16T10:00:00Z");
    for (let i = 0; i < 3; i++) expect((await dbRateLimit("login:ip:203.0.113.9", 3, 60_000, t + i)).ok).toBe(true);
    const blocked = await dbRateLimit("login:ip:203.0.113.9", 3, 60_000, t + 10_000);
    expect(blocked).toEqual({ ok: false, remaining: 0, retryAfterSec: 50 });
    expect((await dbRateLimit("login:ip:198.51.100.7", 3, 60_000, t + 10_000)).ok).toBe(true); // other key unaffected
    expect((await dbRateLimit("login:ip:203.0.113.9", 3, 60_000, t + 60_001)).ok).toBe(true);
  });

  it("never stores the raw key", async () => {
    await dbRateLimit("forgot:acct:someone@example.com", 3, 60_000);
    const rows = await (await getDb()).select().from(s.rateLimits);
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toContain("someone@example.com");
    expect(rows.every((r) => /^[0-9a-f]{64}$/.test(r.key))).toBe(true);
  });

  it("picks the shared store when a PostgreSQL URL is configured, or when asked", async () => {
    delete process.env.RATE_LIMIT_STORE;
    expect(rateLimitStore()).toBe(saved.url ? "db" : "memory");
    process.env.RATE_LIMIT_STORE = "db";
    expect(rateLimitStore()).toBe("db");
    const t = Date.parse("2026-12-16T11:00:00Z");
    expect((await rateLimit("x", 1, 1000, t)).ok).toBe(true);
    expect((await rateLimit("x", 1, 1000, t + 1)).ok).toBe(false);
  });
});
