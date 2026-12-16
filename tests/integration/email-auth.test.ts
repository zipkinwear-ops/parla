/**
 * Email verification and password reset against a real embedded PostgreSQL,
 * using the development outbox transport (files) instead of SMTP.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { emailConfigured } from "@/lib/email";
import { authenticate, createAccount } from "@/server/services/accounts";
import { consumeToken, issueToken, requestPasswordReset, resetPassword, sendVerificationEmail, tokenValid, verifyEmail } from "@/server/services/email-auth";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "parla-outbox-"));
const PW = "correct horse battery staple";

beforeAll(() => {
  process.env.EMAIL_TRANSPORT = "outbox";
  process.env.EMAIL_OUTBOX_DIR = dir;
  process.env.APP_URL = "http://app.test";
});
afterAll(() => {
  delete process.env.EMAIL_TRANSPORT;
  delete process.env.EMAIL_OUTBOX_DIR;
  delete process.env.APP_URL;
  fs.rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f));
});

function mails(): { to: string; subject: string; text: string; html: string }[] {
  return fs
    .readdirSync(dir)
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}
const linkToken = (text: string) => new URL(text.match(/http:\/\/app\.test\/\S+/)![0]).searchParams.get("token")!;

async function account(email: string) {
  const r = await createAccount({ email, password: PW, displayName: "Mail User", locale: "tr" });
  if (!r.ok) throw new Error(r.error);
  return r.userId;
}

describe("email transport", () => {
  it("is not configured without SMTP or the dev outbox, and the outbox is refused in production", () => {
    expect(emailConfigured()).toBe(true);
    const env = process.env as Record<string, string | undefined>;
    const prev = env.NODE_ENV;
    env.NODE_ENV = "production";
    expect(emailConfigured()).toBe(false);
    env.NODE_ENV = prev;
  });
});

describe("email verification", () => {
  it("sends a one-time link that confirms the address", async () => {
    const userId = await account("verify-me@example.com");
    expect(await sendVerificationEmail(userId, "tr")).toBe("sent");
    const [m] = mails();
    expect(m.to).toBe("verify-me@example.com");
    expect(m.subject).toMatch(/doğrula/i);
    expect(m.html).toContain("http://app.test/api/auth/verify?token=");
    const token = linkToken(m.text);

    expect(await verifyEmail("not-a-token")).toBe(false);
    expect(await verifyEmail(token)).toBe(true);
    expect(await verifyEmail(token)).toBe(false); // one-time
    const db = await getDb();
    const [u] = await db.select().from(s.users).where(eq(s.users.id, userId));
    expect(u.emailVerifiedAt).not.toBeNull();
    expect(await sendVerificationEmail(userId, "tr")).toBe("already");
  });

  it("stores only token hashes and invalidates older tokens", async () => {
    const userId = await account("tokens@example.com");
    const db = await getDb();
    const first = await issueToken(db, userId, "verify_email");
    const second = await issueToken(db, userId, "verify_email");
    const rows = await db.select().from(s.authTokens).where(eq(s.authTokens.userId, userId));
    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toBe(second);
    expect(await consumeToken(db, first, "verify_email")).toBeNull();
    expect(await consumeToken(db, second, "reset_password")).toBeNull(); // wrong purpose
    expect(await consumeToken(db, second, "verify_email", new Date(Date.now() + 25 * 3600_000))).toBeNull(); // expired
    expect(await consumeToken(db, second, "verify_email")).toBe(userId);
  });
});

describe("password reset", () => {
  it("does not reveal whether an address exists", async () => {
    expect(await requestPasswordReset("nobody@example.com", "en")).toBe("ok");
    expect(mails()).toHaveLength(0);
  });

  it("resets the password once, signs out everywhere and confirms the email", async () => {
    const userId = await account("forgetful@example.com");
    const db = await getDb();
    await db.insert(s.sessions).values({ id: "fake-session-hash", userId, expiresAt: new Date(Date.now() + 3600_000) });
    expect(await requestPasswordReset("  Forgetful@Example.com ", "en")).toBe("ok");
    const [m] = mails();
    expect(m.subject).toBe("Reset your password");
    const token = linkToken(m.text);
    expect(await tokenValid(db, token, "reset_password")).toBe(true);

    expect(await resetPassword(token, "short")).toEqual({ ok: false, error: "too_short" });
    expect(await resetPassword("wrong-token", "a brand new long passphrase")).toEqual({ ok: false, error: "invalid_token" });
    expect(await resetPassword(token, "a brand new long passphrase")).toEqual({ ok: true, userId });
    expect(await resetPassword(token, "another new long passphrase")).toEqual({ ok: false, error: "invalid_token" });

    expect(await authenticate("forgetful@example.com", PW)).toBeNull();
    expect(await authenticate("forgetful@example.com", "a brand new long passphrase")).toBe(userId);
    expect(await db.select().from(s.sessions).where(eq(s.sessions.userId, userId))).toHaveLength(0);
    const [u] = await db.select().from(s.users).where(eq(s.users.id, userId));
    expect(u.emailVerifiedAt).not.toBeNull();
  });

  it("reports when email is not configured", async () => {
    delete process.env.EMAIL_TRANSPORT;
    try {
      expect(await requestPasswordReset("forgetful@example.com", "en")).toBe("not_configured");
    } finally {
      process.env.EMAIL_TRANSPORT = "outbox";
    }
  });
});
