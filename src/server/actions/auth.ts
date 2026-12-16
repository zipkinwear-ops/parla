"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { clientKey, createSession, destroySession } from "@/lib/auth/session";
import { passwordProblems } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isOwner, signupMode } from "@/lib/env";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { authenticate, createAccount, EMAIL_RE, hasAnyAccount, normalizeEmail } from "@/server/services/accounts";
import { getCurrentUser, getLocale } from "@/server/current-user";
import { requestPasswordReset, resetPassword, sendVerificationEmail } from "@/server/services/email-auth";

export type AuthState = { error?: string; field?: string; values?: { email?: string; displayName?: string } };

const PW_KEYS: Record<string, string> = { too_short: "password_problems.tooShort", too_long: "password_problems.tooLong", too_weak: "password_problems.tooCommon" };

function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  // Only same-origin relative paths; blocks //evil.com and /\\evil.com.
  return /^\/(?![/\\])[\w\-/?=&.%]*$/.test(s) ? s : "/home";
}

export async function registerAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const displayName = String(form.get("displayName") ?? "").trim();
  const timezone = String(form.get("timezone") ?? "");
  const values = { email, displayName };

  const ip = await clientKey();
  if (!(await rateLimit(`register:${ip}`, 10, 60 * 60_000)).ok) return { error: "errors.rateLimited", values };
  if (displayName.length < 2 || displayName.length > 40) return { error: "errors.nameRequired", field: "displayName", values };
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: "errors.invalidEmail", field: "email", values };
  const mode = signupMode();
  if (mode === "owners" && !isOwner(email)) return { error: "errors.signupClosed", field: "email", values };
  if (mode === "single" && (await hasAnyAccount())) return { error: "errors.ownerExists", values };
  const pw = passwordProblems(password);
  if (pw) return { error: PW_KEYS[pw] ?? "password_problems.tooShort", field: "password", values };
  if (form.get("terms") !== "on") return { error: "errors.termsRequired", field: "terms", values };
  if (form.get("age") !== "on") return { error: "errors.ageRequired", field: "age", values };

  const locale = await getLocale();
  const r = await createAccount({ email, password, displayName, locale, timezone });
  if (!r.ok) return { error: "errors.emailTaken", field: "email", values };
  await createSession(r.userId);
  logger.info("auth.register", { userId: r.userId });
  // Best effort: a failed or unconfigured email never blocks sign-up.
  await sendVerificationEmail(r.userId, locale);
  redirect("/onboarding");
}

export async function loginAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const values = { email };
  const ip = await clientKey();
  if (!(await rateLimit(`login:ip:${ip}`, 30, 15 * 60_000)).ok || !(await rateLimit(`login:acct:${normalizeEmail(email)}`, 8, 15 * 60_000)).ok) {
    return { error: "errors.rateLimited", values };
  }
  const userId = await authenticate(email, password);
  if (!userId) return { error: "errors.invalidCredentials", values };
  await createSession(userId);
  logger.info("auth.login", { userId });
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function setLocaleAction(form: FormData) {
  const locale = form.get("locale");
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 24 * 3600, sameSite: "lax" });
  const user = await getCurrentUser();
  if (user) {
    const db = await getDb();
    await db.update(schema.userSettings).set({ uiLocale: locale }).where(eq(schema.userSettings.userId, user.id));
  }
}

// ── Password reset & email verification ──

export type ForgotState = { sent?: boolean; error?: string; email?: string };

export async function forgotPasswordAction(_prev: ForgotState, form: FormData): Promise<ForgotState> {
  const email = String(form.get("email") ?? "").trim();
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: "errors.invalidEmail", email };
  const ip = await clientKey();
  if (!(await rateLimit(`forgot:ip:${ip}`, 10, 15 * 60_000)).ok || !(await rateLimit(`forgot:acct:${normalizeEmail(email)}`, 3, 60 * 60_000)).ok) {
    return { error: "errors.rateLimited", email };
  }
  const r = await requestPasswordReset(email, await getLocale());
  if (r === "not_configured") return { error: "emailNotConfigured", email };
  logger.info("auth.reset_requested");
  return { sent: true };
}

export type ResetState = { error?: string };

export async function resetPasswordAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  if (password !== String(form.get("confirm") ?? "")) return { error: "errors.passwordMismatch" };
  const ip = await clientKey();
  if (!(await rateLimit(`reset:${ip}`, 10, 15 * 60_000)).ok) return { error: "errors.rateLimited" };
  const r = await resetPassword(token, password);
  if (!r.ok) return { error: r.error === "invalid_token" ? "errors.invalidToken" : (PW_KEYS[r.error] ?? "password_problems.tooShort") };
  logger.info("auth.password_reset", { userId: r.userId });
  redirect("/login?reset=1");
}

export async function resendVerificationAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await rateLimit(`verify-mail:${user.id}`, 3, 60 * 60_000)).ok) redirect("/settings?verify=rate");
  const r = await sendVerificationEmail(user.id, await getLocale());
  redirect(`/settings?verify=${r}`);
}
