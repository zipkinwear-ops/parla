"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Download, LogOut, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { bi, lookup } from "@/i18n";
import { deleteAccountAction, signOutEverywhereAction, updateSettingsAction, type DeleteState, type SettingsState } from "@/server/actions/settings";
import { INTENSITIES, INTENSITY_INFO, PERSONAS } from "@/lib/ai/personas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Toggle } from "@/components/ui/form";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { cn } from "@/lib/utils";

export type SettingsValues = {
  displayName: string;
  email: string;
  uiLocale: "tr" | "en";
  dailyGoalXp: number;
  timezone: string;
  tutorPersona: string;
  correctionIntensity: string;
  twinName: string;
  explanationMode: string;
  speechRate: number;
  soundEffects: boolean;
  showTranscripts: boolean;
  aiConsent: boolean;
  voiceConsent: boolean;
  voiceCloudConsent: boolean;
  analyticsConsent: boolean;
  marketingConsent: boolean;
};

const GOALS = [10, 20, 30, 50];
const RATES = [0.7, 0.85, 1, 1.15];

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <Card className="p-5 sm:p-6" id={id}>
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

export function SettingsForm({
  values,
  aiConfigured,
  aiVisible = true,
  assessConfigured = false,
  timezones,
}: {
  values: SettingsValues;
  aiConfigured: boolean;
  /** False on a free personal installation: AI settings stay in the form (their values are kept) but are not shown. */
  aiVisible?: boolean;
  /** Phoneme-level assessment (Azure AI Speech) is configured on this server. */
  assessConfigured?: boolean;
  timezones: string[];
}) {
  const { t, locale } = useI18n();
  const s = t.settings;
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateSettingsAction, {});
  // The "saved" note hides itself 3 s after each successful save.
  const [dismissedAt, setDismissedAt] = useState<number | undefined>(undefined);
  const showSaved = !!state.ok && state.at !== dismissedAt;
  const [persona, setPersona] = useState(values.tutorPersona);
  const [intensity, setIntensity] = useState(values.correctionIntensity);

  useEffect(() => {
    if (!state.ok) return;
    const id = setTimeout(() => setDismissedAt(state.at), 3000);
    return () => clearTimeout(id);
  }, [state.at, state.ok]);

  const err = lookup(t, state.error);
  const tzList = timezones.includes(values.timezone) ? timezones : [values.timezone, ...timezones];

  return (
    <form action={action} className="space-y-5" data-testid="settings-form">
      <Section title={s.account}>
        <div>
          <Label htmlFor="displayName">{s.displayName}</Label>
          <Input id="displayName" name="displayName" defaultValue={values.displayName} minLength={2} maxLength={40} required autoComplete="nickname" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="uiLocale">{s.uiLanguage}</Label>
            <Select id="uiLocale" name="uiLocale" defaultValue={values.uiLocale}>
              <option value="tr">Türkçe</option>
              <option value="en">English</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="timezone">{s.timezone}</Label>
            <Select id="timezone" name="timezone" defaultValue={values.timezone}>
              {tzList.map((z) => (
                <option key={z} value={z}>
                  {z.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
            <p className="mt-1 text-xs text-ink-soft">{s.timezoneHint}</p>
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">{s.theme}</span>
          <ThemeToggle />
        </div>
      </Section>

      <Section title={s.learning}>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{s.dailyGoal}</legend>
          <div className="grid grid-cols-4 gap-2">
            {GOALS.map((g) => (
              <label key={g} className="cursor-pointer">
                <input type="radio" name="dailyGoalXp" value={g} defaultChecked={values.dailyGoalXp === g} className="peer sr-only" />
                <span className="block rounded-xl border-2 border-line px-2 py-2.5 text-center font-bold transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:ring-4 peer-focus-visible:ring-sky-300">
                  {g} XP
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{s.speechRate}</legend>
          <div className="grid grid-cols-4 gap-2">
            {RATES.map((r) => (
              <label key={r} className="cursor-pointer">
                <input type="radio" name="speechRate" value={r} defaultChecked={Math.abs(values.speechRate - r) < 0.01} className="peer sr-only" />
                <span className="block rounded-xl border-2 border-line px-2 py-2.5 text-center font-bold transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:ring-4 peer-focus-visible:ring-sky-300">
                  {r}×
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="divide-y divide-line">
          <Toggle name="soundEffects" defaultChecked={values.soundEffects} label={s.soundEffects} />
          <Toggle name="showTranscripts" defaultChecked={values.showTranscripts} label={s.transcripts} />
        </div>
      </Section>

      <div hidden={!aiVisible}>
      <Section title={s.tutor}>
        {!aiConfigured && (
          <p className="rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink dark:bg-sun-500/15">{s.aiNotConfigured}</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="twinName">{s.twinName}</Label>
            <Input id="twinName" name="twinName" defaultValue={values.twinName} minLength={1} maxLength={24} required />
          </div>
          <div>
            <Label htmlFor="explanationMode">{s.explanationMode}</Label>
            <Select id="explanationMode" name="explanationMode" defaultValue={values.explanationMode}>
              <option value="native">{s.explanation.native}</option>
              <option value="mixed">{s.explanation.mixed}</option>
              <option value="target">{s.explanation.target}</option>
            </Select>
          </div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{s.persona}</legend>
          <input type="hidden" name="tutorPersona" value={persona} />
          <div className="grid gap-2 sm:grid-cols-2">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={persona === p.id}
                onClick={() => setPersona(p.id)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border-2 p-3 text-left transition",
                  persona === p.id ? "border-brand bg-brand-soft" : "border-line hover:border-line-strong",
                )}
              >
                <span className="text-2xl" aria-hidden>
                  {p.emoji}
                </span>
                <span>
                  <span className="block font-bold">{bi(p.name, locale)}</span>
                  <span className="block text-sm text-ink-soft">{bi(p.desc, locale)}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{s.intensity}</legend>
          <input type="hidden" name="correctionIntensity" value={intensity} />
          <div className="grid gap-2 sm:grid-cols-2">
            {INTENSITIES.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={intensity === k}
                onClick={() => setIntensity(k)}
                className={cn("rounded-xl border-2 p-3 text-left transition", intensity === k ? "border-brand bg-brand-soft" : "border-line hover:border-line-strong")}
              >
                <span className="block font-bold">{bi(INTENSITY_INFO[k].name, locale)}</span>
                <span className="block text-sm text-ink-soft">{bi(INTENSITY_INFO[k].desc, locale)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      </Section>
      </div>

      <Section title={s.privacy} id="privacy">
        <div className="divide-y divide-line">
          <div hidden={!aiVisible}>
            <Toggle name="consentAi" defaultChecked={values.aiConsent} label={s.consentAi} />
          </div>
          <Toggle name="consentVoice" defaultChecked={values.voiceConsent} label={s.consentVoice} />
          {assessConfigured && (
            <>
              <input type="hidden" name="consentVoiceCloudShown" value="1" />
              <Toggle name="consentVoiceCloud" defaultChecked={values.voiceCloudConsent} label={s.consentVoiceCloud} description={s.consentVoiceCloudHint} />
            </>
          )}
          <Toggle name="consentAnalytics" defaultChecked={values.analyticsConsent} label={s.consentAnalytics} />
          <Toggle name="consentMarketing" defaultChecked={values.marketingConsent} label={s.consentMarketing} />
        </div>
        <p className="text-xs text-ink-soft">{s.consentNote}</p>
      </Section>

      <div className="sticky bottom-20 z-10 flex items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        <Button type="submit" disabled={pending} data-testid="settings-save">
          {pending ? t.common.saving : t.common.save}
        </Button>
        <p aria-live="polite" className="text-sm font-semibold">
          {showSaved && (
            <span className="inline-flex items-center gap-1 text-leaf-600 dark:text-leaf-300">
              <Check size={16} aria-hidden /> {s.saved}
            </span>
          )}
          {err && <span className="text-coral-600 dark:text-coral-300">{err}</span>}
        </p>
      </div>
    </form>
  );
}

export function DataControls() {
  const { t } = useI18n();
  const s = t.settings;
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{s.export}</p>
          <p className="text-sm text-ink-soft">{s.exportHint}</p>
        </div>
        {/* A plain link: the route streams a JSON attachment. */}
        <a href="/api/account/export" download className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong px-4 font-semibold hover:bg-surface-2" data-testid="export-data">
          <Download size={18} aria-hidden /> JSON
        </a>
      </div>
      <form action={signOutEverywhereAction} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="font-semibold">{s.signOutAll}</p>
        <Button type="submit" variant="secondary">
          <LogOut size={18} aria-hidden /> {s.signOutAll}
        </Button>
      </form>
    </Card>
  );
}

export function DeleteAccount() {
  const { t } = useI18n();
  const s = t.settings;
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, {});
  const err = lookup(t, state.error);
  const [first, rest] = s.confirmLabel.split("{word}");
  // Controlled, so React's post-action form reset doesn't wipe it after a wrong password.
  const [confirm, setConfirm] = useState("");
  return (
    <Card className="border-coral-300 p-5 sm:p-6 dark:border-coral-500/40">
      <h2 className="text-lg font-bold text-coral-600 dark:text-coral-300">{s.danger}</h2>
      <p className="mt-1 text-sm text-ink-soft">{s.dangerBody}</p>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-coral-600 dark:text-coral-300">{s.deleteCta}</summary>
        <form action={action} className="mt-4 space-y-3" data-testid="delete-form">
          <p className="text-sm">
            {first}
            <strong className="font-mono">{s.confirmWord}</strong>
            {rest}
          </p>
          <Input name="confirm" aria-label={s.confirmWord} autoComplete="off" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Input name="password" type="password" aria-label={t.auth.password} placeholder={t.auth.password} autoComplete="current-password" required />
          <FieldError>{err}</FieldError>
          <Button type="submit" variant="danger" disabled={pending}>
            <Trash2 size={18} aria-hidden /> {s.deleteCta}
          </Button>
        </form>
      </details>
    </Card>
  );
}
