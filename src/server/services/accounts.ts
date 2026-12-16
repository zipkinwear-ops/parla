import { eq } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { Locale } from "@/i18n/config";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// A real scrypt hash of a random string, so failed lookups cost the same time as real checks.
let dummyHash: Promise<string> | null = null;
const getDummy = () => (dummyHash ??= hashPassword(`dummy-${Math.random()}`));

export async function createAccount(input: { email: string; password: string; displayName: string; locale: Locale; timezone?: string }) {
  const db = await getDb();
  const email = normalizeEmail(input.email);
  const existing = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
  if (existing.length) return { ok: false as const, error: "email_taken" as const };
  const passwordHash = await hashPassword(input.password);
  try {
    const userId = await db.transaction(async (tx) => {
      const q = tx as unknown as DB;
      const [u] = await q.insert(s.users).values({ email, passwordHash, displayName: input.displayName.trim() }).returning({ id: s.users.id });
      await q.insert(s.userSettings).values({ userId: u.id, uiLocale: input.locale, timezone: validTimezone(input.timezone) ?? "Europe/Istanbul" });
      await q.insert(s.userStats).values({ userId: u.id });
      await q.insert(s.consentEvents).values([
        { userId: u.id, kind: "terms_privacy", granted: true },
        { userId: u.id, kind: "age_confirmed", granted: true },
      ]);
      return u.id;
    });
    return { ok: true as const, userId };
  } catch (err) {
    // Unique violation from a concurrent registration with the same email.
    if (String((err as { code?: string })?.code ?? (err as Error)?.message).includes("23505")) return { ok: false as const, error: "email_taken" as const };
    throw err;
  }
}

/** Whether any account exists (a single-owner installation closes sign-up after the first). */
export async function hasAnyAccount(): Promise<boolean> {
  const db = await getDb();
  return (await db.select({ id: s.users.id }).from(s.users).limit(1)).length > 0;
}

export async function authenticate(emailRaw: string, password: string): Promise<string | null> {
  const db = await getDb();
  const email = normalizeEmail(emailRaw);
  const [u] = await db.select({ id: s.users.id, hash: s.users.passwordHash }).from(s.users).where(eq(s.users.email, email)).limit(1);
  if (!u) {
    await verifyPassword(password, await getDummy());
    return null;
  }
  const ok = await verifyPassword(password, u.hash);
  if (!ok) return null;
  await db.update(s.users).set({ lastSeenAt: new Date() }).where(eq(s.users.id, u.id));
  return u.id;
}

export function validTimezone(tz: string | undefined | null): string | null {
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

export const CONSENT_KINDS = ["ai", "voice", "voice_cloud", "analytics", "marketing"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];
const consentColumn = { ai: "aiConsent", voice: "voiceConsent", voice_cloud: "voiceCloudConsent", analytics: "analyticsConsent", marketing: "marketingConsent" } as const;

/** Update consents and append an audit event for every change (GDPR Art. 7(1) / KVKK). */
export async function setConsents(q: DB, userId: string, next: Partial<Record<ConsentKind, boolean>>) {
  const [cur] = await q.select().from(s.userSettings).where(eq(s.userSettings.userId, userId)).limit(1);
  if (!cur) return;
  const patch: Partial<typeof s.userSettings.$inferInsert> = {};
  const events: { userId: string; kind: string; granted: boolean }[] = [];
  for (const k of CONSENT_KINDS) {
    const v = next[k];
    if (v === undefined) continue;
    const col = consentColumn[k];
    if (cur[col] !== v) {
      patch[col] = v;
      events.push({ userId, kind: k, granted: v });
    }
  }
  if (events.length) {
    await q.update(s.userSettings).set(patch).where(eq(s.userSettings.userId, userId));
    await q.insert(s.consentEvents).values(events);
  }
}

// ─── Settings, export, deletion ────────────────────────────────────────────

export const DAILY_GOALS = [10, 20, 30, 50] as const;
export const EXPLANATION_MODES = ["native", "mixed", "target"] as const;
export type SettingsPatch = Partial<
  Pick<
    typeof s.userSettings.$inferInsert,
    | "uiLocale"
    | "dailyGoalXp"
    | "timezone"
    | "correctionIntensity"
    | "tutorPersona"
    | "twinName"
    | "explanationMode"
    | "speechRate"
    | "soundEffects"
    | "showTranscripts"
    | "theme"
  >
>;

export async function updateProfile(q: DB, userId: string, input: { displayName?: string; settings?: SettingsPatch }) {
  if (input.displayName !== undefined) {
    await q.update(s.users).set({ displayName: input.displayName.trim() }).where(eq(s.users.id, userId));
  }
  if (input.settings && Object.keys(input.settings).length) {
    await q.update(s.userSettings).set(input.settings).where(eq(s.userSettings.userId, userId));
  }
}

/**
 * Everything stored about a user, as plain JSON (GDPR Art. 15/20, KVKK md. 11).
 * Secrets (password hash, session token hashes) are deliberately excluded.
 */
export async function exportUserData(userId: string) {
  const db = await getDb();
  const by = <T extends { userId: unknown }>(t: T) => eq(t.userId as never, userId);
  const [user] = await db
    .select({ id: s.users.id, email: s.users.email, displayName: s.users.displayName, role: s.users.role, birthYear: s.users.birthYear, emailVerifiedAt: s.users.emailVerifiedAt, createdAt: s.users.createdAt, lastSeenAt: s.users.lastSeenAt })
    .from(s.users)
    .where(eq(s.users.id, userId));
  if (!user) return null;
  const conversations = await db.select().from(s.conversations).where(by(s.conversations));
  const convIds = new Set(conversations.map((c) => c.id));
  const allMessages = convIds.size
    ? (await Promise.all([...convIds].map((id) => db.select().from(s.messages).where(eq(s.messages.conversationId, id))))).flat()
    : [];
  const sessions = await db.select({ createdAt: s.sessions.createdAt, expiresAt: s.sessions.expiresAt, userAgent: s.sessions.userAgent }).from(s.sessions).where(by(s.sessions));
  return {
    format: "parla-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    user,
    settings: (await db.select().from(s.userSettings).where(by(s.userSettings)))[0] ?? null,
    stats: (await db.select().from(s.userStats).where(by(s.userStats)))[0] ?? null,
    subscription: (await db.select().from(s.subscriptions).where(by(s.subscriptions)))[0] ?? null,
    activeSessions: sessions,
    consentEvents: await db.select().from(s.consentEvents).where(by(s.consentEvents)),
    enrollments: await db.select().from(s.enrollments).where(by(s.enrollments)),
    placementResults: await db.select().from(s.placementResults).where(by(s.placementResults)),
    lessonProgress: await db.select().from(s.lessonProgress).where(by(s.lessonProgress)),
    exerciseAttempts: await db.select().from(s.exerciseAttempts).where(by(s.exerciseAttempts)),
    srsCards: await db.select().from(s.srsCards).where(by(s.srsCards)),
    reviewLogs: await db.select().from(s.reviewLogs).where(by(s.reviewLogs)),
    skillEstimates: await db.select().from(s.skillEstimates).where(by(s.skillEstimates)),
    mistakes: await db.select().from(s.mistakes).where(by(s.mistakes)),
    xpEvents: await db.select().from(s.xpEvents).where(by(s.xpEvents)),
    dailyMissions: await db.select().from(s.dailyMissions).where(by(s.dailyMissions)),
    achievements: await db.select().from(s.userAchievements).where(by(s.userAchievements)),
    conversations: conversations.map((c) => ({ ...c, messages: allMessages.filter((m) => m.conversationId === c.id) })),
    pronunciationAttempts: await db.select().from(s.pronunciationAttempts).where(by(s.pronunciationAttempts)),
    writingSubmissions: await db.select().from(s.writingSubmissions).where(by(s.writingSubmissions)),
    generatedContent: await db.select().from(s.generatedContent).where(by(s.generatedContent)),
    notifications: await db.select().from(s.notifications).where(by(s.notifications)),
    usageCounters: await db.select().from(s.usageCounters).where(by(s.usageCounters)),
    communityPosts: await db.select().from(s.communityPosts).where(by(s.communityPosts)),
    communityComments: await db.select().from(s.communityComments).where(by(s.communityComments)),
    reportsFiled: await db.select().from(s.reports).where(eq(s.reports.reporterId, userId)),
    blockedUsers: await db.select({ blockedId: s.blocks.blockedId, createdAt: s.blocks.createdAt }).from(s.blocks).where(eq(s.blocks.blockerId, userId)),
    tutorWaitlist: (await db.select().from(s.tutorWaitlist).where(by(s.tutorWaitlist)))[0] ?? null,
  };
}

/**
 * Permanently delete an account after re-authentication. Every table references
 * users(id) ON DELETE CASCADE, so one delete removes all personal data.
 */
export async function deleteAccount(
  userId: string,
  password: string,
  opts: { cancelSubscription?: (providerSubscriptionId: string) => Promise<void> } = {},
): Promise<{ ok: true } | { ok: false; error: "password" | "billing" }> {
  const db = await getDb();
  const [u] = await db.select({ hash: s.users.passwordHash }).from(s.users).where(eq(s.users.id, userId)).limit(1);
  if (!u || !(await verifyPassword(password, u.hash))) return { ok: false, error: "password" };
  // A paid subscription must be cancelled at the payment provider before the
  // account disappears, otherwise the learner would keep being charged.
  const [sub] = await db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, userId)).limit(1);
  if (sub?.providerSubscriptionId && ["active", "trialing", "past_due", "incomplete", "paused"].includes(sub.status)) {
    if (!opts.cancelSubscription) return { ok: false, error: "billing" };
    try {
      await opts.cancelSubscription(sub.providerSubscriptionId);
    } catch {
      return { ok: false, error: "billing" };
    }
  }
  await db.delete(s.users).where(eq(s.users.id, userId));
  return { ok: true };
}
