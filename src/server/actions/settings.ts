"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, type DB } from "@/db";
import { destroyAllSessions, destroySession, createSession } from "@/lib/auth/session";
import { accountLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { LOCALES, LOCALE_COOKIE } from "@/i18n/config";
import { INTENSITIES, PERSONAS } from "@/lib/ai/personas";
import { requireUser } from "@/server/current-user";
import { cancelSubscriptionNow, getStripe } from "@/lib/billing/stripe";
import { DAILY_GOALS, deleteAccount, EXPLANATION_MODES, setConsents, updateProfile, validTimezone } from "@/server/services/accounts";

export type SettingsState = { ok?: boolean; error?: string; at?: number };

const bool = z.preprocess((v) => v === "on" || v === "true", z.boolean());

const SettingsForm = z.object({
  displayName: z.string().trim().min(2).max(40),
  uiLocale: z.enum(LOCALES),
  dailyGoalXp: z.coerce.number().refine((n) => (DAILY_GOALS as readonly number[]).includes(n)),
  timezone: z.string().max(64),
  tutorPersona: z.string().refine((id) => PERSONAS.some((p) => p.id === id)),
  correctionIntensity: z.enum(INTENSITIES),
  twinName: z.string().trim().min(1).max(24),
  explanationMode: z.enum(EXPLANATION_MODES),
  speechRate: z.coerce.number().min(0.6).max(1.2),
  soundEffects: bool,
  showTranscripts: bool,
  consentAi: bool,
  consentVoice: bool,
  consentVoiceCloud: bool,
  consentAnalytics: bool,
  consentMarketing: bool,
});

export async function updateSettingsAction(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  if (!(await accountLimit(user, `settings:${user.id}`, 30, 60_000)).ok) return { error: "auth.errors.rateLimited" };
  const raw = Object.fromEntries(form.entries());
  const parsed = SettingsForm.safeParse(raw);
  if (!parsed.success) return { error: "settings.invalid" };
  const v = parsed.data;
  const timezone = validTimezone(v.timezone);
  if (!timezone) return { error: "settings.invalid" };

  const db = await getDb();
  await db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    await updateProfile(q, user.id, {
      displayName: v.displayName,
      settings: {
        uiLocale: v.uiLocale,
        dailyGoalXp: v.dailyGoalXp,
        timezone,
        tutorPersona: v.tutorPersona,
        correctionIntensity: v.correctionIntensity,
        twinName: v.twinName,
        explanationMode: v.explanationMode,
        speechRate: v.speechRate,
        soundEffects: v.soundEffects,
        showTranscripts: v.showTranscripts,
      },
    });
    await setConsents(q, user.id, {
      ai: v.consentAi,
      voice: v.consentVoice,
      // Only touched when the toggle was on the form (it is shown only when assessment is configured).
      voice_cloud: form.has("consentVoiceCloudShown") ? v.consentVoiceCloud && v.consentVoice : undefined,
      analytics: v.consentAnalytics,
      marketing: v.consentMarketing,
    });
  });
  (await cookies()).set(LOCALE_COOKIE, v.uiLocale, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  logger.info("settings.updated", { userId: user.id });
  revalidatePath("/", "layout");
  return { ok: true, at: Date.now() };
}

/** Revoke every session (e.g. after a lost device), then start a fresh one here. */
export async function signOutEverywhereAction() {
  const user = await requireUser();
  await destroyAllSessions(user.id);
  await createSession(user.id);
  logger.info("auth.sign_out_everywhere", { userId: user.id });
  redirect("/settings?signedOut=1");
}

export type DeleteState = { error?: string };

export async function deleteAccountAction(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const user = await requireUser();
  if (!(await accountLimit(user, `delete:${user.id}`, 5, 15 * 60_000)).ok) return { error: "auth.errors.rateLimited" };
  const confirm = String(form.get("confirm") ?? "").trim().toLocaleUpperCase("tr");
  // The confirmation word is shown in the UI language; accept either locale's word.
  if (confirm !== "DELETE" && confirm !== "SİL") return { error: "settings.deleteErrors.confirm" };
  const r = await deleteAccount(user.id, String(form.get("password") ?? ""), {
    cancelSubscription: getStripe() ? cancelSubscriptionNow : undefined,
  });
  if (!r.ok) return { error: `settings.deleteErrors.${r.error}` };
  logger.info("account.deleted", { userId: user.id });
  await destroySession();
  redirect("/?deleted=1");
}
