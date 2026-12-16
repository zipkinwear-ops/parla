import type { Metadata } from "next";
import { and, eq, gte, sum } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getCourse } from "@/content/registry";
import { isLang, LEVELS, LEVEL_LABEL } from "@/content/types";
import { ERROR_TAGS } from "@/content/error-tags";
import { ACHIEVEMENTS, levelFromXp } from "@/lib/learning/gamification";
import { dayKey, lastNDays } from "@/lib/time";
import { requireLearner } from "@/server/current-user";
import { achievementSnapshot, completedLessonIds, weakSpots } from "@/server/services/learning";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { Card, PageHeader, SectionTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { XpChart } from "@/components/progress/xp-chart";

export const metadata: Metadata = { title: "İlerleme · Progress" };

export default async function ProgressPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const P = t.progress;
  const lang = isLang(user.language) ? user.language : "en";
  const tz = user.settings.timezone;
  const db = await getDb();
  const today = dayKey(new Date(), tz);
  const days = lastNDays(today, 14);
  const [snap, unlockedRows, xpRows, done, weak] = await Promise.all([
    achievementSnapshot(db, user.id),
    db.select().from(s.userAchievements).where(eq(s.userAchievements.userId, user.id)),
    db
      .select({ day: s.xpEvents.day, xp: sum(s.xpEvents.amount) })
      .from(s.xpEvents)
      .where(and(eq(s.xpEvents.userId, user.id), gte(s.xpEvents.day, days[0])))
      .groupBy(s.xpEvents.day),
    completedLessonIds(db, user.id, lang),
    weakSpots(db, user.id, lang, 30),
  ]);
  const xpByDay = new Map(xpRows.map((r) => [r.day, Number(r.xp ?? 0)]));
  const dateFmt = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const chartDays = days.map((d) => ({ day: d, label: dateFmt.format(new Date(`${d}T12:00:00Z`)), xp: xpByDay.get(d) ?? 0, today: d === today }));
  const lvl = levelFromXp(user.stats.totalXp);
  const unlocked = new Map(unlockedRows.map((r) => [r.achievementId, r.unlockedAt]));
  const course = getCourse(lang);
  const perLevel = LEVELS.map((l) => {
    const lessons = course.units.filter((u) => u.level === l).flatMap((u) => u.lessons);
    return { level: l, total: lessons.length, done: lessons.filter((x) => done.has(x.id)).length };
  }).filter((x) => x.total > 0);
  const statKeys = Object.keys(P.stats) as (keyof typeof P.stats)[];
  const longDate = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeZone: tz });

  return (
    <div>
      <PageHeader title={P.title} subtitle={P.subtitle} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-sm text-ink-soft">{fmt(P.level, { n: lvl.level })}</p>
          <p className="text-2xl font-extrabold">{user.stats.totalXp} XP</p>
          <ProgressBar value={lvl.progress} size="sm" className="mt-2" />
          <p className="mt-1 text-xs text-ink-soft">{fmt(P.toNext, { n: lvl.needed - lvl.current, l: lvl.level + 1 })}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-ink-soft">{P.streak}</p>
          <p className="text-2xl font-extrabold text-coral-600 dark:text-coral-300">{fmt(P.days, { n: user.stats.currentStreak })}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-ink-soft">{P.longest}</p>
          <p className="text-2xl font-extrabold">{fmt(P.days, { n: user.stats.longestStreak })}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-ink-soft">{P.freezes}</p>
          <p className="text-2xl font-extrabold text-sky-600 dark:text-sky-300">{user.stats.streakFreezes} 🧊</p>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <XpChart
            days={chartDays}
            goal={user.settings.dailyGoalXp}
            labels={{ title: P.xpChart, empty: P.xpChartEmpty, goalLine: P.goalLine, showTable: P.showTable, day: P.day, xp: "XP" }}
          />
        </Card>
        <Card className="p-5">
          <SectionTitle title={P.activity} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {statKeys.map((k) => (
              <div key={k} className="flex flex-col">
                <dt className="text-ink-soft">{P.stats[k]}</dt>
                <dd className="text-lg font-bold tabular-nums">{snap[k] as number}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <Card className="mb-6 p-5">
        <SectionTitle title={P.course} />
        <ul className="space-y-3">
          {perLevel.map((l) => (
            <li key={l.level} className="flex items-center gap-3">
              <span className="w-14 shrink-0 font-bold">{LEVEL_LABEL[l.level]}</span>
              <ProgressBar value={l.done / l.total} className="flex-1" label={fmt(P.lessonsOf, { a: l.done, b: l.total })} />
              <span className="w-20 shrink-0 text-right text-sm tabular-nums text-ink-soft">{fmt(P.lessonsOf, { a: l.done, b: l.total })}</span>
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle title={P.achievements} action={<span className="text-sm text-ink-soft">{fmt(P.unlocked, { a: unlocked.size, b: ACHIEVEMENTS.length })}</span>} />
      <ul id="achievements" className="mb-8 grid scroll-mt-24 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="achievements">
        {ACHIEVEMENTS.map((a) => {
          const at = unlocked.get(a.id);
          const value = Math.min(a.goal, a.value(snap));
          return (
            <li key={a.id}>
              <Card className={at ? "h-full p-4" : "h-full p-4 opacity-70"}>
                <p className={at ? "text-3xl" : "text-3xl grayscale"} aria-hidden>
                  {a.emoji}
                </p>
                <p className="mt-1 font-bold">{a.title[locale]}</p>
                <p className="text-xs text-ink-soft">{a.desc[locale]}</p>
                {at ? (
                  <p className="mt-2 text-xs font-semibold text-leaf-700 dark:text-leaf-300">{fmt(P.unlockedOn, { d: longDate.format(at) })}</p>
                ) : (
                  <ProgressBar value={value / a.goal} size="sm" className="mt-2" label={`${value}/${a.goal}`} />
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      {weak.length > 0 && (
        <Card className="p-5">
          <SectionTitle title={P.weak} />
          <ul className="divide-y divide-line">
            {weak.map((w) => (
              <li key={w.tag} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="font-semibold">{ERROR_TAGS[w.tag]?.label[locale] ?? w.tag}</span>
                <span className="tabular-nums text-ink-soft">{w.occurrences}×</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
