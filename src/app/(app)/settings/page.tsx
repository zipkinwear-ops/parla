import type { Metadata } from "next";
import { requireUser } from "@/server/current-user";
import { getDict } from "@/i18n";
import { features, show } from "@/lib/env";
import { emailConfigured } from "@/lib/email";
import { logoutAction, resendVerificationAction } from "@/server/actions/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { DataControls, DeleteAccount, SettingsForm } from "@/components/settings/settings-form";
import { Flash } from "@/components/ui/flash";

export const metadata: Metadata = { title: "Ayarlar · Settings" };

// Common zones first; the full IANA list follows for everyone else.
const COMMON_ZONES = ["Europe/Istanbul", "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Madrid", "Europe/Moscow", "Asia/Dubai", "Asia/Riyadh", "Asia/Shanghai", "America/New_York", "America/Los_Angeles", "America/Mexico_City", "UTC"];

function zoneList(): string[] {
  let all: string[] = [];
  try {
    all = Intl.supportedValuesOf("timeZone");
  } catch {}
  return [...COMMON_ZONES, ...all.filter((z) => !COMMON_ZONES.includes(z))];
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ signedOut?: string; verify?: string; verified?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const st = user.settings;
  return (
    <div className="mx-auto max-w-3xl pb-10">
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />
      {sp.signedOut === "1" && (
        <p role="status" className="mb-4 rounded-xl bg-leaf-100 px-4 py-3 font-semibold text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200">
          {t.settings.signedOutAll}
        </p>
      )}
      {sp.verified === "1" && <Flash tone="ok">{t.auth.verifiedOk}</Flash>}
      {sp.verified === "0" && <Flash tone="warn">{t.auth.verifiedFail}</Flash>}
      {sp.verify === "sent" && <Flash tone="ok">{t.settings.verificationSent}</Flash>}
      {(sp.verify === "failed" || sp.verify === "rate") && <Flash tone="warn">{sp.verify === "rate" ? t.auth.errors.rateLimited : t.settings.verificationFailed}</Flash>}
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4" data-testid="email-status">
        <div>
          <p className="text-sm text-ink-soft">{t.auth.email}</p>
          <p className="font-semibold">
            {user.email}{" "}
            <Badge tone={user.emailVerified ? "leaf" : "sun"}>{user.emailVerified ? t.settings.emailVerified : t.settings.emailUnverified}</Badge>
          </p>
          {!user.emailVerified && !emailConfigured() && <p className="mt-1 text-sm text-ink-soft">{t.settings.emailOff}</p>}
        </div>
        {!user.emailVerified && emailConfigured() && (
          <form action={resendVerificationAction}>
            <Button type="submit" variant="secondary" size="sm">
              {t.settings.resendVerification}
            </Button>
          </form>
        )}
      </Card>
      <SettingsForm
        aiConfigured={features.ai()}
        aiVisible={show.ai()}
        assessConfigured={features.pronunciationAssessment()}
        timezones={zoneList()}
        values={{
          displayName: user.displayName,
          email: user.email,
          uiLocale: locale,
          dailyGoalXp: st.dailyGoalXp,
          timezone: st.timezone,
          tutorPersona: st.tutorPersona,
          correctionIntensity: st.correctionIntensity,
          twinName: st.twinName,
          explanationMode: st.explanationMode,
          speechRate: st.speechRate,
          soundEffects: st.soundEffects,
          showTranscripts: st.showTranscripts,
          aiConsent: st.aiConsent,
          voiceConsent: st.voiceConsent,
          voiceCloudConsent: st.voiceCloudConsent,
          analyticsConsent: st.analyticsConsent,
          marketingConsent: st.marketingConsent,
        }}
      />
      <div className="mt-5 space-y-5">
        <DataControls />
        <DeleteAccount />
      </div>
      {/* Phones have no sidebar and no room in the header for this. */}
      <form action={logoutAction} className="mt-5 sm:hidden">
        <Button type="submit" variant="secondary" className="w-full" data-testid="settings-sign-out">
          {t.common.signOut}
        </Button>
      </form>
    </div>
  );
}
