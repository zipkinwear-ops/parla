import type { Metadata } from "next";
import Link from "next/link";
import { BookA, CheckCircle2, Flag, Headphones, Lock, MessageSquareText, Puzzle, Type, type LucideIcon } from "lucide-react";
import { getCourse } from "@/content/registry";
import { isLang, LEVEL_LABEL, LEVELS, type LessonKind, type Level } from "@/content/types";
import { LANGUAGES } from "@/content/languages";
import { frameworkFor } from "@/content/framework";
import { courseCoverage } from "@/content/coverage";
import { requireLearner } from "@/server/current-user";
import { getDb } from "@/db";
import { completedLessonIds, getEnrollment, pickNextLesson } from "@/server/services/learning";
import { levelAllowed } from "@/lib/billing/plans";
import { getDict } from "@/i18n";
import { PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { cn, fmt } from "@/lib/utils";

export const metadata: Metadata = { title: "Öğren · Learn" };

const KIND_ICON: Record<LessonKind, LucideIcon> = { words: BookA, script: Type, grammar: Puzzle, sentences: MessageSquareText, listening: Headphones, speaking: Headphones, checkpoint: Flag };

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ locked?: string }> }) {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const lang = isLang(user.language) ? user.language : "en";
  const db = await getDb();
  const [enr, done] = await Promise.all([getEnrollment(db, user.id, lang), completedLessonIds(db, user.id, lang)]);
  const { locked } = await searchParams;
  const course = getCourse(lang);
  const cov = courseCoverage(lang);
  const next = pickNextLesson(lang, (enr?.level ?? "prea1") as Level, new Set(done.keys()), user.plan);
  const levels = LEVELS.filter((l) => course.units.some((u) => u.level === l));

  return (
    <div>
      <PageHeader
        title={t.learn.title}
        subtitle={fmt(t.learn.subtitle, { lang: LANGUAGES[lang].name[locale], from: LEVEL_LABEL[cov.from], to: LEVEL_LABEL[cov.to] })}
      />
      {locked && (
        <p role="status" className="mb-6 rounded-2xl bg-lavender-50 p-4 text-sm text-lavender-700 dark:bg-lavender-400/10 dark:text-lavender-300">
          <Lock size={16} className="mr-1 inline" aria-hidden /> {t.learn.lockedHint}
        </p>
      )}
      {LANGUAGES[lang].status !== "flagship" && (
        <p className="mb-6 rounded-2xl bg-sun-50 p-4 text-sm text-sun-700 dark:bg-sun-400/10 dark:text-sun-300">
          {t.landing.statusEarly}: {cov.label} · {fmt(t.learn.lessons, { n: cov.lessons })}. {t.landing.languagesNote}
        </p>
      )}

      <div className="space-y-10">
        {levels.map((level) => {
          const units = course.units.filter((u) => u.level === level);
          const fw = frameworkFor(level);
          const allowed = levelAllowed(user.plan, level);
          const lessons = units.flatMap((u) => u.lessons);
          const doneCount = lessons.filter((l) => done.has(l.id)).length;
          return (
            <section key={level} id={`level-${level}`} aria-labelledby={`h-${level}`}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id={`h-${level}`} className="flex items-center gap-2 text-xl font-extrabold">
                    <Badge tone="turquoise" className="text-sm">
                      {LEVEL_LABEL[level]}
                    </Badge>
                    <span className="text-base font-semibold text-ink-soft">{fw.hours[0]}–{fw.hours[1]} h</span>
                    {!allowed && <Lock size={16} className="text-lavender-500" aria-label={t.learn.locked} />}
                  </h2>
                  <p className="mt-1 max-w-3xl text-sm text-ink-soft">{fw.descriptor[locale]}</p>
                </div>
                <span className="text-sm font-semibold text-ink-soft">
                  {doneCount}/{lessons.length}
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {units.map((u) => {
                  const uDone = u.lessons.filter((l) => done.has(l.id)).length;
                  return (
                    <article key={u.id} className="surface-card p-5">
                      <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">{fmt(t.learn.unit, { n: u.index + 1 })}</p>
                      <h3 className="mt-1 text-lg font-bold">
                        {u.icon} {u.title[locale]}
                      </h3>
                      <p className="mt-1 text-sm text-ink-soft">
                        <span className="font-semibold">{t.learn.canDo}:</span> {u.canDo.map((c) => c[locale]).join(" · ")}
                      </p>
                      <ProgressBar value={uDone / u.lessons.length} size="sm" className="mt-3" label={`${uDone}/${u.lessons.length}`} />
                      <ol className="mt-4 space-y-1.5">
                        {u.lessons.map((l) => {
                          const Icon = KIND_ICON[l.kind];
                          const isDone = done.has(l.id);
                          const isNext = next?.lesson.id === l.id;
                          const body = (
                            <>
                              <span
                                className={cn(
                                  "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                                  isDone ? "bg-leaf-50 text-leaf-600 dark:bg-leaf-400/12 dark:text-leaf-300" : isNext ? "bg-brand text-brand-ink" : "bg-surface-2 text-ink-soft",
                                )}
                              >
                                {isDone ? <CheckCircle2 size={18} aria-hidden /> : allowed ? <Icon size={18} aria-hidden /> : <Lock size={16} aria-hidden />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">{l.title[locale]}</span>
                                {isDone && <span className="text-xs text-ink-soft">{fmt(t.learn.best, { n: Math.round((done.get(l.id)?.bestAccuracy ?? 0) * 100) })}</span>}
                              </span>
                              {isNext && <Badge tone="turquoise">{t.learn.recommended}</Badge>}
                            </>
                          );
                          return (
                            <li key={l.id}>
                              {allowed ? (
                                <Link href={`/lesson/${l.id}`} className={cn("flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-surface-2", isNext && "bg-brand-soft")}>
                                  {body}
                                </Link>
                              ) : (
                                <div className="flex items-center gap-3 rounded-xl p-1.5 opacity-60" aria-disabled>
                                  {body}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
