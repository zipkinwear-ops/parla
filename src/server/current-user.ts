import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { readSessionUserId } from "@/lib/auth/session";
import { effectivePlan, type PlanId } from "@/lib/billing/plans";
import { isLocale, LOCALE_COOKIE, pickLocale, type Locale } from "@/i18n/config";
import { features, isOwner } from "@/lib/env";
import type { LearnerCtx } from "@/server/services/learning";
import type { Actor } from "@/server/services/community";
import { emailConfigured } from "@/lib/email";

export type Settings = typeof schema.userSettings.$inferSelect;
export type Stats = typeof schema.userStats.$inferSelect;

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  createdAt: Date;
  emailVerified: boolean;
  settings: Settings;
  stats: Stats;
  plan: PlanId;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Everything downstream is per-request (clock, seeds, user data): never part of a static shell.
  await io();
  const userId = await readSessionUserId();
  if (!userId) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: schema.users, settings: schema.userSettings, stats: schema.userStats, sub: schema.subscriptions })
    .from(schema.users)
    .innerJoin(schema.userSettings, eq(schema.userSettings.userId, schema.users.id))
    .innerJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
    .leftJoin(schema.subscriptions, eq(schema.subscriptions.userId, schema.users.id))
    .where(eq(schema.users.id, userId))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.user.id,
    email: r.user.email,
    displayName: r.user.displayName,
    role: r.user.role,
    createdAt: r.user.createdAt,
    emailVerified: !!r.user.emailVerifiedAt,
    settings: r.settings,
    stats: r.stats,
    // Owners of a personal-use deployment get every feature without a subscription.
    plan: isOwner(r.user.email) ? "ultimate" : effectivePlan(r.sub),
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** A signed-in learner who finished onboarding and has an active target language. */
export async function requireLearner(): Promise<CurrentUser & { language: string }> {
  const user = await requireUser();
  if (!user.settings.onboardedAt || !user.settings.activeLanguage) redirect("/onboarding");
  return { ...user, language: user.settings.activeLanguage };
}

/** UI locale: user setting → cookie → Accept-Language. */
export const getLocale = cache(async (): Promise<Locale> => {
  const user = await getCurrentUser();
  if (user && isLocale(user.settings.uiLocale)) return user.settings.uiLocale;
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  return pickLocale((await headers()).get("accept-language"));
});

/** Context passed to learning services. */
export function learnerCtx(user: CurrentUser): LearnerCtx {
  return {
    userId: user.id,
    timezone: user.settings.timezone,
    dailyGoalXp: user.settings.dailyGoalXp,
    plan: user.plan,
    aiAvailable: features.ai() && user.settings.aiConsent,
  };
}

/** Context passed to community services. Email verification is required only when the deployment can send email. */
export function communityActor(user: CurrentUser): Actor {
  return { userId: user.id, role: user.role, optedIn: user.settings.communityOptIn, mustVerifyEmail: emailConfigured() && !user.emailVerified };
}
