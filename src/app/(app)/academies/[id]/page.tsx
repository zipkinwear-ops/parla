import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { getDb } from "@/db";
import { academyById } from "@/content/academies";
import { LANGUAGES } from "@/content/languages";
import { isLang, LEVEL_LABEL, type Level } from "@/content/types";
import { getDict } from "@/i18n";
import { features, show } from "@/lib/env";
import { cn, fmt } from "@/lib/utils";
import { requireLearner } from "@/server/current-user";
import { buildAcademyView, doneSets } from "@/server/services/academies";
import { startTutorAction } from "@/server/actions/tutor";
import { SectionTitle } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { toneClasses } from "@/components/ui/tone";

export const metadata: Metadata = { title: "Akademi · Academy" };

type Row = { key: string; title: string; sub?: string; level: Level; done: boolean; href: string | null; locked?: boolean; action?: React.ReactNode };

export default async function AcademyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const academy = academyById(id);
  if (!academy) notFound();
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const A = getDict(locale).academies;
  const lang = isLang(user.language) ? user.language : "en";
  const langName = LANGUAGES[lang].name[locale];
  const v = buildAcademyView(academy, lang, user.plan, await doneSets(await getDb(), user.id, lang), show.ai());
  if (v.progress.total === 0) redirect("/academies");
  const aiReady = features.ai() && user.settings.aiConsent;
  const tone = toneClasses[academy.tone];
  const fixedContent = v.units.length + v.writing.length + v.readings.length + v.listening.length + v.grammar.length;

  const section = (title: string, rows: Row[], testid: string, hint?: React.ReactNode) =>
    rows.length > 0 && (
      <section className="mb-8" data-testid={testid}>
        <SectionTitle title={title} />
        {hint}
        <ul className="grid gap-2 sm:grid-cols-2">
          {rows.map((r) => {
            const body = (
              <>
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                    r.done ? "bg-leaf-50 text-leaf-600 dark:bg-leaf-400/12 dark:text-leaf-300" : "bg-surface-2 text-ink-soft",
                  )}
                >
                  {r.done ? (
                    <CheckCircle2 size={18} aria-label={A.done} />
                  ) : r.locked ? (
                    <Lock size={15} aria-label={A.lockedHint} />
                  ) : (
                    <span className="text-[10px] font-bold">{LEVEL_LABEL[r.level]}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.title}</span>
                  {r.sub && <span className="block truncate text-xs text-ink-soft">{r.sub}</span>}
                </span>
              </>
            );
            return (
              <li key={r.key} className="surface-card flex items-center gap-3 p-3" data-done={r.done ? "1" : "0"}>
                {r.href ? (
                  <Link href={r.href} className="flex min-w-0 flex-1 items-center gap-3 hover:text-brand">
                    {body}
                  </Link>
                ) : (
                  <span className={cn("flex min-w-0 flex-1 items-center gap-3", r.locked && "opacity-70")}>{body}</span>
                )}
                {r.action}
              </li>
            );
          })}
        </ul>
      </section>
    );

  const lockedSub = (allowed: boolean, sub?: string) => (allowed ? sub : A.lockedHint);

  return (
    <div>
      <Link href="/academies" className="mb-4 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden /> {A.back}
      </Link>
      <header className="surface-card mb-8 p-6" data-testid="academy-header">
        <div className="flex items-start gap-4">
          <span className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-4xl ${tone.soft}`} aria-hidden>
            {academy.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{academy.title[locale]}</h1>
            <p className="mt-1 text-ink-soft">{academy.summary[locale]}</p>
          </div>
        </div>
        {v.progress.total > 0 && (
          <div className="mt-5">
            <ProgressBar value={v.progress.done / v.progress.total} tone={academy.tone} label={fmt(A.progress, { done: v.progress.done, total: v.progress.total })} />
            <p className="mt-1.5 text-sm font-semibold text-ink-soft" data-testid="academy-progress">
              {fmt(A.progress, { done: v.progress.done, total: v.progress.total })}
            </p>
          </div>
        )}
        <h2 className="mt-5 text-sm font-bold uppercase tracking-wide text-ink-faint">{A.outcomes}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
          {academy.outcomes.map((o) => (
            <li key={o.en}>{o[locale]}</li>
          ))}
        </ul>
        {academy.note && <p className="mt-4 rounded-xl bg-sun-50 p-3 text-sm text-sun-700 dark:bg-sun-400/10 dark:text-sun-300">{academy.note[locale]}</p>}
      </header>

      {v.progress.total === 0 && <p className="text-ink-soft">{fmt(A.empty, { lang: langName })}</p>}
      {v.progress.total > 0 && fixedContent < 4 && <p className="mb-6 rounded-xl bg-surface-2 p-4 text-sm text-ink-soft">{fmt(A.thin, { lang: langName })}</p>}

      {section(
        A.units,
        v.units.map(({ unit, allowed, done, nextLessonId }) => ({
          key: unit.id,
          title: `${unit.icon} ${unit.title[locale]}`,
          sub: lockedSub(allowed, fmt(A.unitProgress, { done, total: unit.lessons.length })),
          level: unit.level,
          done: done === unit.lessons.length,
          href: allowed ? `/lesson/${nextLessonId}` : null,
          locked: !allowed,
        })),
        "academy-units",
      )}

      {section(
        A.scenarios,
        v.scenarios.map(({ scenario, done }) => ({
          key: scenario.id,
          title: `${scenario.icon} ${scenario.title[locale]}`,
          sub: scenario.brief[locale],
          level: scenario.minLevel,
          done,
          href: null,
          action: aiReady ? (
            <form action={startTutorAction}>
              <input type="hidden" name="scenario" value={scenario.id} />
              <Button type="submit" size="sm" variant="secondary" aria-label={`${A.start}: ${scenario.title[locale]}`}>
                {A.start}
              </Button>
            </form>
          ) : undefined,
        })),
        "academy-scenarios",
        <div className="-mt-2 mb-3 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
          <span>{A.scenariosHint}</span>
          {!aiReady && (
            <ButtonLink href="/tutor" size="sm" variant="soft">
              {A.goTutor}
            </ButtonLink>
          )}
        </div>,
      )}

      {section(
        A.writing,
        v.writing.map(({ prompt, done }) => ({
          key: prompt.id,
          title: prompt.title[locale],
          sub: fmt(A.words, { min: prompt.minWords, max: prompt.maxWords }),
          level: prompt.level,
          done,
          href: `/write/${prompt.id}`,
        })),
        "academy-writing",
      )}

      {section(
        A.reading,
        v.readings.map(({ item, allowed, done }) => ({
          key: item.id,
          title: item.title,
          sub: lockedSub(allowed, item.titleTr),
          level: item.level,
          done,
          href: allowed ? `/library/${item.id}` : null,
          locked: !allowed,
        })),
        "academy-reading",
      )}

      {section(
        A.listening,
        v.listening.map(({ item, allowed, done }) => ({
          key: item.id,
          title: item.title,
          sub: lockedSub(allowed, item.titleTr),
          level: item.level,
          done,
          href: allowed ? `/library/${item.id}` : null,
          locked: !allowed,
        })),
        "academy-listening",
      )}

      {section(
        A.grammar,
        v.grammar.map(({ topic, lessonId, allowed, done }) => ({
          key: topic.id,
          title: topic.title[locale],
          sub: !allowed ? A.lockedHint : lessonId ? topic.summary[locale] : A.notInLesson,
          level: topic.level,
          done,
          href: allowed && lessonId ? `/lesson/${lessonId}` : null,
          locked: !allowed,
        })),
        "academy-grammar",
      )}
    </div>
  );
}
