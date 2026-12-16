import type { Metadata } from "next";
import Link from "next/link";
import { Lock, MessageCircle, PlugZap, ShieldCheck, Sparkles } from "lucide-react";
import { getDb } from "@/db";
import { isLang, LEVEL_LABEL, isLevel } from "@/content/types";
import { LANGUAGES } from "@/content/languages";
import { SCENARIO_CATEGORIES, scenarioById, scenariosFor, type ScenarioCategory } from "@/content/scenarios";
import { features, show } from "@/lib/env";
import { personaById, INTENSITY_INFO, isIntensity } from "@/lib/ai/personas";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { listConversations, tutorQuota } from "@/server/services/tutor";
import { grantAiConsentAction, startTutorAction } from "@/server/actions/tutor";
import { bi, getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { Card, PageHeader, SectionTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mascot } from "@/components/ui/mascot";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Dil ikizi · AI tutor" };

const CATEGORY_ORDER: ScenarioCategory[] = ["daily", "travel", "social", "work", "academic", "exam"];

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireLearner();
  // A personal installation hides paid services that are not configured.
  if (!show.ai()) redirect("/home");
  const { error } = await searchParams;
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const T = t.tutor;
  const lang = isLang(user.language) ? user.language : "en";
  const ctx = learnerCtx(user);
  const db = await getDb();
  const configured = features.ai();
  const consent = user.settings.aiConsent;
  const [quota, recent] = await Promise.all([tutorQuota(db, ctx), listConversations(db, user.id, lang, 8)]);
  const twin = user.settings.twinName || "Pip";
  const persona = personaById(user.settings.tutorPersona);
  const intensity = isIntensity(user.settings.correctionIntensity) ? user.settings.correctionIntensity : "balanced";
  const ready = configured && consent;
  const errText = error && error in T.errors ? T.errors[error as keyof typeof T.errors] : null;
  const scenarios = scenariosFor(lang);

  return (
    <div>
      <PageHeader
        title={T.title}
        subtitle={fmt(T.subtitle, { name: twin, lang: LANGUAGES[lang].name[locale] })}
        icon={<Mascot mood="happy" size={56} className="hidden sm:block" />}
      />

      {errText && (
        <p role="alert" className="mb-5 rounded-xl bg-coral-100 px-4 py-3 font-semibold text-coral-700 dark:bg-coral-500/15 dark:text-coral-200">
          {errText}
        </p>
      )}

      {!configured && (
        <Card className="mb-6 flex gap-4 border-sun-300 p-5 dark:border-sun-500/40" data-testid="tutor-not-configured">
          <PlugZap className="mt-0.5 shrink-0 text-sun-600 dark:text-sun-300" aria-hidden />
          <div>
            <h2 className="font-bold">{T.notConfiguredTitle}</h2>
            <p className="mt-1 text-sm text-ink-soft">{T.notConfiguredBody}</p>
          </div>
        </Card>
      )}

      {configured && !consent && (
        <Card className="mb-6 p-5">
          <div className="flex gap-4">
            <ShieldCheck className="mt-0.5 shrink-0 text-brand" aria-hidden />
            <div>
              <h2 className="font-bold">{T.consentTitle}</h2>
              <p className="mt-1 text-sm text-ink-soft">{T.consentBody}</p>
              <form action={grantAiConsentAction} className="mt-3">
                <Button type="submit">{T.consentCta}</Button>
              </form>
            </div>
          </div>
        </Card>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
        <span>{fmt(T.quota, { m: quota.messagesLeft, mt: quota.messagesLimit, s: quota.simulationsLeft, st: quota.simulationsLimit })}</span>
        <span>
          {persona.emoji} {fmt(T.styleNow, { persona: bi(persona.name, locale), intensity: bi(INTENSITY_INFO[intensity].name, locale) })}{" "}
          <Link href="/settings" className="font-semibold text-brand hover:underline">
            {T.change}
          </Link>
        </span>
      </div>

      <Card className="brand-gradient mb-8 flex flex-wrap items-center justify-between gap-4 p-6 text-white">
        <div className="max-w-xl">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <MessageCircle aria-hidden /> {T.freeTitle}
          </h2>
          <p className="mt-1 text-white/90">{fmt(T.freeBody, { name: twin })}</p>
        </div>
        <form action={startTutorAction}>
          <Button type="submit" variant="dark" disabled={!ready || quota.messagesLeft <= 0} data-testid="start-free-chat">
            <Sparkles size={18} aria-hidden /> {T.freeCta}
          </Button>
        </form>
      </Card>

      <SectionTitle title={T.scenariosTitle} />
      <p className="-mt-2 mb-4 text-sm text-ink-soft">{T.scenariosBody}</p>
      {quota.simulationsLeft <= 0 && <p className="mb-4 text-sm font-semibold text-coral-600 dark:text-coral-300">{T.noSimulations}</p>}
      <div className="space-y-6">
        {CATEGORY_ORDER.map((cat) => {
          const list = scenarios.filter((s) => s.category === cat);
          if (!list.length) return null;
          return (
            <section key={cat}>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-faint">{SCENARIO_CATEGORIES[cat][locale]}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((s) => (
                  <li key={s.id}>
                    <Card className="flex h-full flex-col p-4">
                      <div className="flex items-start gap-3">
                        <span className="text-3xl" aria-hidden>
                          {s.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">{s.title[locale]}</p>
                          <p className="mt-0.5 text-sm text-ink-soft">{s.brief[locale]}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                        <Badge tone="lavender">{fmt(T.recommended, { level: LEVEL_LABEL[s.minLevel] })}</Badge>
                        <form action={startTutorAction}>
                          <input type="hidden" name="scenario" value={s.id} />
                          <Button type="submit" size="sm" variant="secondary" disabled={!ready || quota.simulationsLeft <= 0} aria-label={`${T.startScenario}: ${s.title[locale]}`}>
                            {!ready && <Lock size={14} aria-hidden />} {T.startScenario}
                          </Button>
                        </form>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <SectionTitle title={T.recent} className="mt-10" />
      {recent.length === 0 ? (
        <p className="text-sm text-ink-soft">{T.noRecent}</p>
      ) : (
        <ul className="space-y-2">
          {recent.map((c) => {
            const sc = c.scenarioId ? scenarioById(c.scenarioId) : undefined;
            const ev = c.evaluation as { overall?: number; cefr?: string } | null;
            return (
              <li key={c.id}>
                <Link href={`/tutor/${c.id}`} className="surface-card flex items-center gap-3 p-3 transition hover:shadow-lift">
                  <span className="text-2xl" aria-hidden>
                    {sc?.icon ?? persona.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{sc ? sc.title[locale] : T.freeTitle}</span>
                    <span className="block text-xs text-ink-soft">
                      {new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: user.settings.timezone }).format(c.updatedAt)}
                    </span>
                  </span>
                  {ev?.overall !== undefined && <Badge tone="turquoise">{fmt(T.score, { n: ev.overall })}</Badge>}
                  {ev?.cefr && isLevel(ev.cefr) && <Badge tone="sky">{LEVEL_LABEL[ev.cefr]}</Badge>}
                  <Badge tone={c.endedAt ? "navy" : "leaf"}>{c.endedAt ? T.ended : T.ongoing}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
