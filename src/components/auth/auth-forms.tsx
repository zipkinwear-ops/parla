"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { lookup } from "@/i18n";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, type AuthState, type ForgotState, type ResetState } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/form";

function useTimezone() {
  const [tz, setTz] = useState("");
  useEffect(() => {
    // Browser-only value; set after hydration to avoid a server/client mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "");
  }, []);
  return tz;
}

export function RegisterForm({ personal = false }: { personal?: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, {});
  const tz = useTimezone();
  const err = lookup(t.auth, state.error);
  const f = state.field;
  return (
    <form action={action} className="surface-card space-y-4 p-6" noValidate>
      <div>
        <h1 className="text-2xl font-extrabold">{t.auth.registerTitle}</h1>
        <p className="mt-1 text-ink-soft" data-testid={personal ? "register-personal" : undefined}>
          {personal ? t.auth.registerPersonal : t.auth.registerSubtitle}
        </p>
      </div>
      <input type="hidden" name="timezone" value={tz} />
      <div>
        <Label htmlFor="displayName">{t.auth.displayName}</Label>
        <Input id="displayName" name="displayName" autoComplete="nickname" required maxLength={40} defaultValue={state.values?.displayName} aria-invalid={f === "displayName"} />
      </div>
      <div>
        <Label htmlFor="email">{t.auth.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={f === "email"} />
      </div>
      <div>
        <Label htmlFor="password">{t.auth.password}</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-describedby="pw-hint" aria-invalid={f === "password"} />
        <p id="pw-hint" className="mt-1.5 text-sm text-ink-soft">
          {t.auth.passwordHint}
        </p>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="terms" className="mt-0.5 h-5 w-5 accent-[var(--brand)]" aria-invalid={f === "terms"} />
        <span>
          {t.auth.terms}{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-brand underline-offset-2 hover:underline">
            KVKK/GDPR
          </Link>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="age" className="mt-0.5 h-5 w-5 accent-[var(--brand)]" aria-invalid={f === "age"} />
        <span>{t.auth.age}</span>
      </label>
      <FieldError>{err}</FieldError>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? t.common.loading : t.auth.registerCta}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          {t.auth.loginCta}
        </Link>
      </p>
    </form>
  );
}

function Notice({ tone, children }: { tone: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <p
      role="status"
      className={
        tone === "ok"
          ? "rounded-xl bg-leaf-100 px-4 py-3 text-sm font-semibold text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200"
          : "rounded-xl bg-sun-100 px-4 py-3 text-sm font-semibold text-sun-700 dark:bg-sun-400/15 dark:text-sun-200"
      }
    >
      {children}
    </p>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: "reset" | "verified" | "verifyFailed" }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<AuthState, FormData>(loginAction, {});
  const err = lookup(t.auth, state.error);
  return (
    <form action={action} className="surface-card space-y-4 p-6" noValidate>
      <div>
        <h1 className="text-2xl font-extrabold">{t.auth.loginTitle}</h1>
        <p className="mt-1 text-ink-soft">{t.auth.loginSubtitle}</p>
      </div>
      {notice === "reset" && <Notice tone="ok">{t.auth.resetDone}</Notice>}
      {notice === "verified" && <Notice tone="ok">{t.auth.verifiedOk}</Notice>}
      {notice === "verifyFailed" && <Notice tone="warn">{t.auth.verifiedFail}</Notice>}
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <Label htmlFor="email">{t.auth.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={!!err} />
      </div>
      <div>
        <Label htmlFor="password">{t.auth.password}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!err} />
        <p className="mt-1.5 text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
            {t.auth.forgotLink}
          </Link>
        </p>
      </div>
      <FieldError>{err}</FieldError>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? t.common.loading : t.auth.loginCta}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        {t.auth.noAccount}{" "}
        <Link href="/register" className="font-semibold text-brand hover:underline">
          {t.auth.registerCta}
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ emailConfigured }: { emailConfigured: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<ForgotState, FormData>(forgotPasswordAction, {});
  const err = lookup(t.auth, state.error);
  return (
    <div className="surface-card space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t.auth.forgotTitle}</h1>
        {emailConfigured && <p className="mt-1 text-ink-soft">{t.auth.forgotSubtitle}</p>}
      </div>
      {!emailConfigured ? (
        <Notice tone="warn">
          <span data-testid="email-not-configured">{t.auth.emailNotConfigured}</span>
        </Notice>
      ) : state.sent ? (
        <Notice tone="ok">
          <span data-testid="reset-sent">{t.auth.forgotSent}</span>
        </Notice>
      ) : (
        <form action={action} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">{t.auth.email}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} aria-invalid={!!err} />
          </div>
          <FieldError>{err}</FieldError>
          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? t.common.loading : t.auth.forgotCta}
          </Button>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-semibold text-brand hover:underline">
          {t.auth.backToLogin}
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm({ token, valid }: { token: string; valid: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, {});
  const err = lookup(t.auth, state.error);
  if (!valid) {
    return (
      <div className="surface-card space-y-4 p-6">
        <h1 className="text-2xl font-extrabold">{t.auth.resetTitle}</h1>
        <Notice tone="warn">{t.auth.resetInvalid}</Notice>
        <p className="text-center text-sm">
          <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
            {t.auth.requestNew}
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="surface-card space-y-4 p-6" noValidate>
      <div>
        <h1 className="text-2xl font-extrabold">{t.auth.resetTitle}</h1>
        <p className="mt-1 text-ink-soft">{t.auth.resetSubtitle}</p>
      </div>
      <input type="hidden" name="token" value={token} />
      <div>
        <Label htmlFor="password">{t.auth.newPassword}</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-describedby="pw-hint" aria-invalid={!!err} />
        <p id="pw-hint" className="mt-1.5 text-sm text-ink-soft">
          {t.auth.passwordHint}
        </p>
      </div>
      <div>
        <Label htmlFor="confirm">{t.auth.confirmPassword}</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} aria-invalid={!!err} />
      </div>
      <FieldError>{err}</FieldError>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? t.common.saving : t.auth.resetCta}
      </Button>
    </form>
  );
}
