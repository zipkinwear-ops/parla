import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { hashPassword, passwordProblems } from "@/lib/auth/password";
import { emailConfigured, sendEmail } from "@/lib/email";
import { publicOrigin } from "@/lib/env";
import { resetPasswordMessage, verifyEmailMessage } from "@/lib/email/templates";
import type { Locale } from "@/i18n/config";
import { normalizeEmail } from "@/server/services/accounts";
import { notify } from "@/server/services/notifications";

export type TokenPurpose = "verify_email" | "reset_password";
const TTL: Record<TokenPurpose, number> = { verify_email: 24 * 60 * 60_000, reset_password: 60 * 60_000 };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

function appUrl(pathAndQuery: string) {
  return `${publicOrigin()}${pathAndQuery}`;
}

/** Issues a fresh one-time token; earlier unused tokens for the same purpose stop working. */
export async function issueToken(q: DB, userId: string, purpose: TokenPurpose, now = new Date()): Promise<string> {
  await q.delete(s.authTokens).where(and(eq(s.authTokens.userId, userId), eq(s.authTokens.purpose, purpose)));
  const token = randomBytes(32).toString("base64url");
  await q.insert(s.authTokens).values({ id: hash(token), userId, purpose, expiresAt: new Date(now.getTime() + TTL[purpose]), createdAt: now });
  return token;
}

/** Atomically marks a valid token as used and returns its user, or null. */
export async function consumeToken(q: DB, token: string, purpose: TokenPurpose, now = new Date()): Promise<string | null> {
  if (!token || token.length > 100) return null;
  const rows = await q
    .update(s.authTokens)
    .set({ usedAt: now })
    .where(and(eq(s.authTokens.id, hash(token)), eq(s.authTokens.purpose, purpose), isNull(s.authTokens.usedAt), gt(s.authTokens.expiresAt, now)))
    .returning({ userId: s.authTokens.userId });
  return rows[0]?.userId ?? null;
}

/** Checks a token without using it (to decide whether to show the reset form). */
export async function tokenValid(q: DB, token: string, purpose: TokenPurpose, now = new Date()): Promise<boolean> {
  if (!token || token.length > 100) return false;
  const [row] = await q
    .select({ id: s.authTokens.id })
    .from(s.authTokens)
    .where(and(eq(s.authTokens.id, hash(token)), eq(s.authTokens.purpose, purpose), isNull(s.authTokens.usedAt), gt(s.authTokens.expiresAt, now)))
    .limit(1);
  return !!row;
}

export async function sendVerificationEmail(userId: string, locale: Locale): Promise<"sent" | "already" | "not_configured" | "failed"> {
  if (!emailConfigured()) return "not_configured";
  const db = await getDb();
  const [u] = await db.select({ email: s.users.email, verified: s.users.emailVerifiedAt }).from(s.users).where(eq(s.users.id, userId)).limit(1);
  if (!u) return "failed";
  if (u.verified) return "already";
  const token = await issueToken(db, userId, "verify_email");
  const ok = await sendEmail(verifyEmailMessage(locale, u.email, appUrl(`/api/auth/verify?token=${encodeURIComponent(token)}`)));
  return ok ? "sent" : "failed";
}

export async function verifyEmail(token: string, now = new Date()): Promise<boolean> {
  const db = await getDb();
  const userId = await consumeToken(db, token, "verify_email", now);
  if (!userId) return false;
  await db.update(s.users).set({ emailVerifiedAt: now }).where(eq(s.users.id, userId));
  return true;
}

/**
 * Starts a password reset. The answer never reveals whether the address has
 * an account; unknown addresses simply get no email.
 */
export async function requestPasswordReset(email: string, locale: Locale): Promise<"ok" | "not_configured"> {
  if (!emailConfigured()) return "not_configured";
  const db = await getDb();
  const [u] = await db.select({ id: s.users.id, email: s.users.email }).from(s.users).where(eq(s.users.email, normalizeEmail(email))).limit(1);
  if (u) {
    const token = await issueToken(db, u.id, "reset_password");
    await sendEmail(resetPasswordMessage(locale, u.email, appUrl(`/reset-password?token=${encodeURIComponent(token)}`)));
  }
  return "ok";
}

export type ResetResult = { ok: true; userId: string } | { ok: false; error: "invalid_token" | "too_short" | "too_long" | "too_weak" };

/** Sets a new password from a reset token and signs the user out everywhere. */
export async function resetPassword(token: string, password: string, now = new Date()): Promise<ResetResult> {
  const problem = passwordProblems(password);
  if (problem) return { ok: false, error: problem };
  const db = await getDb();
  const newHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const userId = await consumeToken(q, token, "reset_password", now);
    if (!userId) return { ok: false as const, error: "invalid_token" as const };
    // Possessing the emailed link proves control of the address.
    await q.update(s.users).set({ passwordHash: newHash }).where(eq(s.users.id, userId));
    await q.update(s.users).set({ emailVerifiedAt: now }).where(and(eq(s.users.id, userId), isNull(s.users.emailVerifiedAt)));
    await q.delete(s.sessions).where(eq(s.sessions.userId, userId));
    await notify(q, userId, { kind: "password_changed" }, now);
    return { ok: true as const, userId };
  });
}
