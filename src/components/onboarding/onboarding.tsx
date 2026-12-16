"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { completeOnboardingAction, type OnboardingInput } from "@/server/actions/onboarding";
import type { Bilingual, LangCode } from "@/content/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Mascot } from "@/components/ui/mascot";
import { ProgressBar } from "@/components/ui/progress";
import { cn, fmt } from "@/lib/utils";

export type OnboardingLanguage = {
  code: LangCode;
  flag: string;
  name: Bilingual;
  native: string;
  dir: "ltr" | "rtl";
  status: "flagship" | "growing" | "early";
  coverage: string;
  lessons: number;
  variants: { id: string; name: Bilingual }[];
  defaultVariant: string;
  enrolled: boolean;
};

type Step = "language" | "variant" | "reason" | "level" | "goal" | "privacy";
const GOALS = [
  { xp: 10, key: "casual", min: 5 },
  { xp: 20, key: "regular", min: 10 },
  { xp: 30, key: "serious", min: 15 },
  { xp: 50, key: "intense", min: 25 },
] as const;
const REASONS = ["travel", "work", "study", "culture", "family", "relocation", "brain", "other"] as const;

function Choice({ selected, onClick, children, className }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "surface-card flex w-full items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lift",
        selected && "border-brand ring-4 ring-turquoise-200/60 dark:ring-turquoise-400/20",
        className,
      )}
    >
      {children}
      {selected && <Check className="ml-auto shrink-0 text-brand" size={20} aria-hidden />}
    </button>
  );
}

export function Onboarding({
  mode,
  languages,
  displayName,
  aiConfigured,
  aiVisible = true,
}: {
  mode: "full" | "add";
  languages: OnboardingLanguage[];
  displayName: string;
  aiConfigured: boolean;
  /** False on a free personal installation: no AI twin name, no AI consent. */
  aiVisible?: boolean;
}) {
  const { t, locale } = useI18n();
  const O = t.onboarding;
  const [lang, setLang] = useState<LangCode | null>(null);
  const [variant, setVariant] = useState<string | null>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [level, setLevel] = useState<"none" | "some" | null>(null);
  const [goal, setGoal] = useState<10 | 20 | 30 | 50>(20);
  const [twinName, setTwinName] = useState("Pip");
  const [consents, setConsents] = useState({ ai: false, voice: false, analytics: false });
  const [stepIndex, setStepIndex] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);

  const current = languages.find((l) => l.code === lang);
  const steps: Step[] = useMemo(() => {
    const s: Step[] = ["language"];
    if (current && current.variants.length > 1) s.push("variant");
    if (mode === "full") s.push("reason");
    s.push("level");
    if (mode === "full") s.push("goal", "privacy");
    return s;
  }, [current, mode]);
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const last = stepIndex >= steps.length - 1;

  const canNext =
    (step === "language" && !!lang) ||
    (step === "variant" && !!variant) ||
    (step === "reason" && !!reason) ||
    (step === "level" && !!level) ||
    step === "goal" ||
    (step === "privacy" && twinName.trim().length > 0);

  function submit() {
    if (!lang || !level) return;
    const payload: OnboardingInput = {
      mode,
      lang,
      variant: variant ?? current?.defaultVariant ?? null,
      level,
      reason,
      dailyGoalXp: goal,
      twinName: twinName.trim() || "Pip",
      consents,
    };
    setError(false);
    start(async () => {
      const r = await completeOnboardingAction(payload);
      if (r?.error) setError(true);
    });
  }

  function next() {
    if (!canNext) return;
    if (last) submit();
    else setStepIndex((i) => i + 1);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 pb-28 pt-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setStepIndex((i) => Math.max(0, i - 1))} disabled={stepIndex === 0} aria-label={t.common.back}>
          <ArrowLeft size={20} />
        </Button>
        <ProgressBar value={(stepIndex + 1) / steps.length} label={fmt(O.stepOf, { a: stepIndex + 1, b: steps.length })} />
        <span className="shrink-0 text-sm font-semibold text-ink-soft">{fmt(O.stepOf, { a: stepIndex + 1, b: steps.length })}</span>
      </div>

      <div className="mt-8 flex items-center gap-4">
        <Mascot mood={step === "privacy" ? "calm" : "cheer"} size={64} />
        <h1 className="text-2xl font-extrabold sm:text-3xl">
          {step === "language" && (mode === "full" ? `${displayName}, ${O.languageTitle.charAt(0).toLocaleLowerCase(locale)}${O.languageTitle.slice(1)}` : O.languageTitle)}
          {step === "variant" && O.variantTitle}
          {step === "reason" && O.reasonTitle}
          {step === "level" && O.levelTitle}
          {step === "goal" && O.goalTitle}
          {step === "privacy" && O.privacyTitle}
        </h1>
      </div>

      <div className="mt-6 flex-1 animate-fade-up" key={step}>
        {step === "language" && (
          <>
            <p className="mb-4 text-ink-soft">{O.languageHint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {languages.map((l) => (
                <Choice
                  key={l.code}
                  selected={lang === l.code}
                  onClick={() => {
                    setLang(l.code);
                    setVariant(l.variants.length > 1 ? null : l.defaultVariant);
                  }}
                >
                  <span className="text-3xl" aria-hidden>
                    {l.flag}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold">
                      {l.name[locale]}{" "}
                      <span className="font-normal text-ink-soft" lang={l.code} dir={l.dir}>
                        {l.native}
                      </span>
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {l.coverage} · {fmt(t.learn.lessons, { n: l.lessons })}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      <Badge tone={l.status === "flagship" ? "turquoise" : "sun"}>{l.status === "flagship" ? t.landing.statusFlagship : t.landing.statusEarly}</Badge>
                      {l.enrolled && <Badge tone="leaf">✓</Badge>}
                    </span>
                  </span>
                </Choice>
              ))}
            </div>
          </>
        )}

        {step === "variant" && current && (
          <div className="grid gap-3">
            {current.variants.map((v) => (
              <Choice key={v.id} selected={variant === v.id} onClick={() => setVariant(v.id)}>
                <span className="font-bold">{v.name[locale]}</span>
              </Choice>
            ))}
          </div>
        )}

        {step === "reason" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {REASONS.map((r) => (
              <Choice key={r} selected={reason === r} onClick={() => setReason(r)}>
                <span className="font-semibold">{O.reasons[r]}</span>
              </Choice>
            ))}
          </div>
        )}

        {step === "level" && (
          <div className="grid gap-3">
            {(["none", "some"] as const).map((k) => (
              <Choice key={k} selected={level === k} onClick={() => setLevel(k)}>
                <span>
                  <span className="block font-bold">{O.levels[k].title}</span>
                  <span className="block text-sm text-ink-soft">{O.levels[k].body}</span>
                </span>
              </Choice>
            ))}
          </div>
        )}

        {step === "goal" && (
          <>
            <p className="mb-4 text-ink-soft">{O.goalHint}</p>
            <div className="grid gap-3">
              {GOALS.map((g) => (
                <Choice key={g.xp} selected={goal === g.xp} onClick={() => setGoal(g.xp)}>
                  <span className="font-bold">{O.goals[g.key]}</span>
                  <span className="text-sm text-ink-soft">
                    {fmt(t.common.xp, { n: g.xp })} · {fmt(O.goalMinutes, { n: g.min })}
                  </span>
                </Choice>
              ))}
            </div>
          </>
        )}

        {step === "privacy" && (
          <div className="space-y-6">
            <div hidden={!aiVisible}>
              <label htmlFor="twin" className="font-bold">
                {O.twinTitle}
              </label>
              <p className="mb-2 text-sm text-ink-soft">{O.twinHint}</p>
              <Input id="twin" value={twinName} maxLength={24} onChange={(e) => setTwinName(e.target.value)} />
            </div>
            <div>
              <p className="mb-2 text-sm text-ink-soft">{O.privacyHint}</p>
              <div className="surface-card divide-y divide-line px-4">
                {(
                  [
                    ["ai", O.consentAi],
                    ["voice", O.consentVoice],
                    ["analytics", O.consentAnalytics],
                  ] as const
                )
                  .filter(([k]) => aiVisible || k !== "ai")
                  .map(([k, label]) => (
                  <label key={k} className="flex cursor-pointer items-start justify-between gap-4 py-3">
                    <span className="text-sm">
                      {label}
                      {k === "ai" && !aiConfigured && <span className="mt-1 block text-xs font-semibold text-sun-700 dark:text-sun-300">{t.common.notConfigured}</span>}
                    </span>
                    <input
                      type="checkbox"
                      checked={consents[k]}
                      onChange={(e) => setConsents((c) => ({ ...c, [k]: e.target.checked }))}
                      className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--brand)]"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-coral-600">
          {t.common.error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-2xl justify-end">
          <Button size="lg" onClick={next} disabled={!canNext || pending} className="w-full sm:w-auto">
            {pending ? t.common.loading : last ? O.finish : t.common.continue}
          </Button>
        </div>
      </div>
    </div>
  );
}
