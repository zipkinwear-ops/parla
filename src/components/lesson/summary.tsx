"use client";

import Link from "next/link";
import { Clock, Flame, Target as TargetIcon, Zap } from "lucide-react";
import type { SessionSummary } from "@/server/services/learning";
import { useI18n } from "@/i18n/client";
import { ERROR_TAGS } from "@/content/error-tags";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { ProgressRing } from "@/components/ui/progress";
import { fmt } from "@/lib/utils";
import { Target, type LangInfo } from "./views";

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function SessionSummaryView({ summary: s, lang, exitHref, onAgain }: { summary: SessionSummary; lang: LangInfo; exitHref: string; onAgain: () => void }) {
  const { t, locale } = useI18n();
  const pct = Math.round(s.accuracy * 100);
  const perfect = s.total > 0 && s.correct === s.total;
  const title = s.kind === "review" ? t.review.doneTitle : t.lesson.resultsTitle;
  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-10" data-testid="session-summary">
      <div className="flex flex-col items-center text-center animate-pop-in">
        <Mascot mood="celebrate" size={120} />
        <h1 className="mt-3 text-3xl font-extrabold">{perfect ? t.lesson.resultsPerfect : title}</h1>
        {s.streakExtended && (
          <Badge tone="coral" className="mt-2 px-3 py-1 text-sm">
            <Flame size={14} aria-hidden /> {fmt(t.lesson.streakExtended, { n: s.streak })}
          </Badge>
        )}
      </div>

      <div className="mt-8 grid grid-cols-3 gap-3">
        <div className="surface-card flex flex-col items-center p-4">
          <ProgressRing value={s.accuracy} size={64} tone={pct >= 80 ? "leaf" : pct >= 50 ? "sun" : "coral"} label={`${t.lesson.accuracy} ${pct}%`}>
            <span className="text-sm font-extrabold">{pct}%</span>
          </ProgressRing>
          <span className="mt-2 text-xs font-semibold text-ink-soft">{t.lesson.accuracy}</span>
        </div>
        <div className="surface-card flex flex-col items-center justify-center p-4">
          <Zap className="text-sun-500" aria-hidden />
          <span className="mt-1 text-2xl font-extrabold">+{s.xp}</span>
          <span className="text-xs font-semibold text-ink-soft">{t.lesson.xpEarned}</span>
        </div>
        <div className="surface-card flex flex-col items-center justify-center p-4">
          <Clock className="text-sky-500" aria-hidden />
          <span className="mt-1 text-2xl font-extrabold">{mmss(s.durationSec)}</span>
          <span className="text-xs font-semibold text-ink-soft">{t.lesson.time}</span>
        </div>
      </div>

      <div className="surface-card mt-3 flex items-center gap-3 p-4">
        <TargetIcon className="shrink-0 text-brand" aria-hidden />
        <div className="flex-1">
          <p className="text-sm font-semibold">
            {t.home.dailyGoal}: {Math.min(s.dailyXp, s.dailyGoal)}/{s.dailyGoal} XP
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (s.dailyXp / Math.max(1, s.dailyGoal)) * 100)}%` }} />
          </div>
        </div>
      </div>

      {s.newWords > 0 && (
        <p className="mt-3 text-center text-sm text-ink-soft">
          {t.lesson.newWords}: <strong className="text-ink">{s.newWords}</strong>
        </p>
      )}

      {s.achievements.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-bold">{t.lesson.achievementUnlocked}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {s.achievements.map((a) => (
              <li key={a.id} className="surface-card flex items-center gap-3 p-3 animate-pop-in">
                <span className="text-2xl" aria-hidden>
                  {a.emoji}
                </span>
                <span className="font-semibold">{a.title[locale]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.missions.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-bold">{t.home.missionsTitle}</h2>
          <ul className="space-y-2">
            {s.missions.map((m) => (
              <li key={m.kind} className="surface-card flex items-center justify-between p-3 text-sm">
                <span>✓ {m.title[locale]}</span>
                <Badge tone="sun">+{m.reward} ✦</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.resolvedTags.length > 0 && (
        <section className="mt-6 rounded-2xl bg-leaf-50 p-4 text-sm text-leaf-700 dark:bg-leaf-400/10 dark:text-leaf-300">
          🛠️ {s.resolvedTags.map((tag) => ERROR_TAGS[tag]?.label[locale] ?? tag).join(", ")} ✓
        </section>
      )}

      {s.toReview.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-bold">{t.lesson.toReview}</h2>
          <ul className="space-y-2">
            {s.toReview.map((r, i) => (
              <li key={i} className="surface-card p-3 text-sm">
                {r.prompt && <p className="text-ink-soft">{r.prompt}</p>}
                <p>
                  <Target text={r.expected} lang={lang} className="font-semibold text-leaf-700 dark:text-leaf-300" />
                </p>
                {r.given && (
                  <p className="text-coral-700 line-through dark:text-coral-300" lang={lang.code} dir={lang.dir}>
                    {r.given}
                  </p>
                )}
                {r.why && <p className="mt-1 text-ink-soft">{r.why}</p>}
                {r.tag && ERROR_TAGS[r.tag] && (
                  <Badge tone="lavender" className="mt-1">
                    {ERROR_TAGS[r.tag].label[locale]}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        {s.nextLessonId && (
          <ButtonLink href={`/lesson/${s.nextLessonId}`} size="lg" className="flex-1">
            {t.lesson.nextLesson}
          </ButtonLink>
        )}
        {s.kind !== "review" && (
          <Button variant="secondary" size="lg" onClick={onAgain} className="flex-1">
            {t.lesson.again}
          </Button>
        )}
        <Link href={exitHref} className="inline-flex h-14 flex-1 items-center justify-center rounded-xl font-semibold text-ink-soft hover:bg-surface-2">
          {t.lesson.backHome}
        </Link>
      </div>
    </div>
  );
}
