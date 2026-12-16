import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Flame, Gem, GraduationCap, Library, Lock, MessageCircle, Mic, PenLine, Repeat, Snowflake, Trophy, Users } from "lucide-react";
import { isLang, LEVEL_LABEL, type Level } from "@/content/types";
import { ERROR_TAGS } from "@/content/error-tags";
import { getUnit } from "@/content/registry";
import { courseCoverage } from "@/content/coverage";
import { LANGUAGES } from "@/content/languages";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { homeData } from "@/server/services/learning";
import { practiceAvailable } from "@/lib/learning/practice";
import { displayStreak } from "@/lib/learning/gamification";
import { bandProgress, confidence, ratingToLevel, SKILLS } from "@/lib/learning/learner-model";
import { getDict } from "@/i18n";
import { Card, SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { SkillIcon } from "@/components/ui/skill";
import { fmt } from "@/lib/utils";
import { show } from "@/lib/env";

export const metadata: Metadata = { title: "Ana sayfa · Home" };

function greeting(tz: string): "morning" | "afternoon" | "evening" {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date()));
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

export default async function HomePage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const lang = isLang(user.language) ? user.language : "en";
  const ctx = learnerCtx(user);
  const data = await homeData(ctx, lang);
  const streak = displayStreak(user.stats, data.day);
  const goal = user.settings.dailyGoalXp;
  const goalPct = Math.min(1, data.dailyXp / goal);
  const next = data.next;
  const unit = next ? getUnit(next.lesson.unitId) : null;
  const cov = courseCoverage(lang);
  const enrLevel = (data.enrollment?.level ?? "prea1") as Level;
  const skills = new Map(data.skills.map((s) => [s.skill, s]));
  const tz = user.settings.timezone;

  return (
    <div className="space-y-6">
      <section className="flex items-center gap-4 animate-fade-up">
        <Mascot mood={streak.activeToday ? "happy" : "cheer"} size={72} />
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{fmt(t.home[greeting(tz)], { name: user.displayName })}</h1>
          <p className="text-ink-soft">
            {LANGUAGES[lang].flag} {LANGUAGES[lang].name[locale]} · {t.home.levelBadge}: <strong>{LEVEL_LABEL[enrLevel]}</strong>
          </p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Continue learning */}
        <Card className="relative overflow-hidden p-6">
          <div className="brand-gradient absolute inset-x-0 top-0 h-1.5" aria-hidden />
          <p className="text-sm font-bold uppercase tracking-wide text-ink-faint">{t.home.continueTitle}</p>
          {next ? (
            <>
              <h2 className="mt-2 text-2xl font-extrabold">{next.lesson.title[locale]}</h2>
              {unit && (
                <p className="mt-1 text-ink-soft">
                  {fmt(t.learn.unit, { n: unit.index + 1 })} · {unit.title[locale]} · {LEVEL_LABEL[next.lesson.level]}
                </p>
              )}
              <p className="mt-2 text-sm text-ink-soft">{next.lesson.objective[locale]}</p>
              {next.locked ? (
                <div className="mt-5 rounded-xl bg-lavender-50 p-4 text-sm text-lavender-700 dark:bg-lavender-400/10 dark:text-lavender-300">
                  <Lock size={16} className="mr-1 inline" aria-hidden /> {t.learn.lockedHint}
                </div>
              ) : (
                <ButtonLink href={`/lesson/${next.lesson.id}`} size="lg" className="mt-5">
                  {data.completedCount === 0 ? t.common.start : t.home.continueLesson} <ArrowRight size={18} aria-hidden />
                </ButtonLink>
              )}
              {data.completedCount === 0 && !data.enrollment?.placementTakenAt && (
                <p className="mt-3 text-sm text-ink-soft">
                  {t.home.newHere}{" "}
                  <Link href={`/placement?lang=${lang}`} className="font-semibold text-brand hover:underline">
                    {t.placement.title} →
                  </Link>
                </p>
              )}
            </>
          ) : (
            <div className="mt-3 flex items-center gap-3">
              <CheckCircle2 className="text-leaf-500" aria-hidden />
              <p>{t.home.allDone}</p>
            </div>
          )}
          <div className="mt-6">
            <div className="flex justify-between text-xs font-semibold text-ink-soft">
              <span>{t.learn.courseStatus}</span>
              <span>
                {data.completedCount}/{cov.lessons}
              </span>
            </div>
            <ProgressBar value={data.completedCount / cov.lessons} size="sm" className="mt-1" label={t.learn.courseStatus} />
          </div>
        </Card>

        {/* Daily goal + streak */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <Card className="flex items-center gap-4 p-5">
            <ProgressRing value={goalPct} size={72} tone={goalPct >= 1 ? "leaf" : "turquoise"} label={`${t.home.dailyGoal}: ${data.dailyXp}/${goal} XP`}>
              <span className="text-sm font-extrabold">{Math.round(goalPct * 100)}%</span>
            </ProgressRing>
            <div className="min-w-0">
              <p className="font-bold">{t.home.dailyGoal}</p>
              <p className="text-sm text-ink-soft">
                {data.dailyXp}/{goal} XP
              </p>
              {goalPct >= 1 && <p className="text-xs font-semibold text-leaf-600 dark:text-leaf-300">{t.home.goalDone}</p>}
            </div>
          </Card>
          <Card className="flex items-center gap-4 p-5">
            <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-coral-50 dark:bg-coral-400/12">
              <Flame size={34} className={streak.activeToday ? "fill-coral-400 text-coral-500" : "text-coral-400"} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-bold">{fmt(t.home.streakDays, { n: streak.streak })}</p>
              <p className="text-sm text-ink-soft">{streak.activeToday ? t.home.streakActive : streak.streak > 0 ? t.home.streakAtRisk : t.home.streak}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-sky-600 dark:text-sky-300">
                <Snowflake size={12} aria-hidden /> {fmt(t.home.streakFreeze, { n: user.stats.streakFreezes })}
              </p>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Reviews */}
        <Card className="p-5">
          <SectionTitle title={t.home.reviewTitle} />
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-400/12 dark:text-sky-300">
              <Repeat size={26} aria-hidden />
            </span>
            <p className="flex-1 text-ink-soft">{data.due > 0 ? fmt(t.home.reviewDue, { n: data.due }) : t.home.reviewNone}</p>
          </div>
          {data.due > 0 && (
            <ButtonLink href="/review/session" variant="soft" className="mt-4 w-full">
              {t.home.reviewCta}
            </ButtonLink>
          )}
        </Card>

        {/* Missions */}
        <Card className="p-5">
          <SectionTitle title={t.home.missionsTitle} />
          <ul className="space-y-3">
            {data.missions.map((m) => (
              <li key={m.kind}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className={m.done ? "text-ink-soft line-through" : "font-semibold"}>{m.title[locale]}</span>
                  <Badge tone={m.done ? "leaf" : "sun"}>{m.done ? "✓" : `+${m.reward} ✦`}</Badge>
                </div>
                <ProgressBar value={m.progress / m.target} size="sm" tone={m.done ? "leaf" : "sun"} className="mt-1.5" label={`${m.progress}/${m.target}`} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Weak spots */}
        <Card className="p-5">
          <SectionTitle title={t.home.weakTitle} />
          {data.weak.length === 0 ? (
            <p className="text-sm text-ink-soft">{t.home.weakEmpty}</p>
          ) : (
            <ul className="space-y-3">
              {data.weak.map((w) => {
                const info = ERROR_TAGS[w.tag];
                const can = practiceAvailable(lang, w.tag, enrLevel);
                return (
                  <li key={w.tag} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-8 min-w-8 place-items-center rounded-lg bg-coral-50 px-1.5 text-sm font-bold text-coral-600 dark:bg-coral-400/12 dark:text-coral-300">
                      {w.occurrences}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{info?.label[locale] ?? w.tag}</p>
                      {info && <p className="text-sm text-ink-soft">{info.hintTr}</p>}
                    </div>
                    {can && (
                      <ButtonLink href={`/practice/${encodeURIComponent(w.tag)}`} size="sm" variant="soft">
                        {t.nav.practice}
                      </ButtonLink>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Skills */}
        <Card className="p-5">
          <SectionTitle title={t.home.skillsTitle} />
          {data.skills.length === 0 ? (
            <p className="text-sm text-ink-soft">{t.home.skillsEmpty}</p>
          ) : (
            <ul className="space-y-3">
              {SKILLS.filter((s) => skills.has(s)).map((s) => {
                const e = skills.get(s)!;
                return (
                  <li key={s} className="flex items-center gap-3">
                    <SkillIcon skill={s} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">{t.skills[s]}</span>
                        <span className="text-ink-soft">
                          {LEVEL_LABEL[ratingToLevel(e.rating)]} · <span className="text-xs">{t.home.confidence[confidence(e.attempts)]}</span>
                        </span>
                      </div>
                      <ProgressBar value={bandProgress(e.rating)} size="sm" className="mt-1" label={t.skills[s]} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <nav aria-label={t.home.moreTitle} className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ...(show.ai() ? [{ href: "/tutor", icon: MessageCircle, label: t.nav.tutor }] : []),
          { href: "/speak", icon: Mic, label: t.nav.speak },
          ...(show.ai() ? [{ href: "/write", icon: PenLine, label: t.nav.write }] : []),
          { href: "/library", icon: Library, label: t.nav.library },
          { href: "/academies", icon: GraduationCap, label: t.nav.academies },
          { href: "/community", icon: Users, label: t.nav.community },
          { href: "/progress", icon: Trophy, label: t.nav.progress },
          ...(show.plans() ? [{ href: "/plans", icon: Gem, label: t.nav.plans }] : []),
        ].map((l) => (
          <Link key={l.href} href={l.href} className="surface-card flex items-center gap-2 p-3 font-semibold transition hover:shadow-lift">
            <l.icon size={18} className="text-brand" aria-hidden /> {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
