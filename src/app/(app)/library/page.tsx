import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Headphones, Lock } from "lucide-react";
import { getDb } from "@/db";
import { isLang, LEVEL_LABEL, type Level } from "@/content/types";
import { levelAllowed } from "@/lib/billing/plans";
import { requireLearner } from "@/server/current-user";
import { libraryFor, libraryProgress } from "@/server/services/library";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { PageHeader, SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Kütüphane · Library" };

type Entry = { id: string; level: Level; title: string; titleTr: string; genre: string; questions: unknown[] };

export default async function LibraryPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const L = getDict(locale).library;
  const lang = isLang(user.language) ? user.language : "en";
  const { readings, listening } = libraryFor(lang);
  const progress = await libraryProgress(await getDb(), user.id, lang);
  const anyLocked = [...readings, ...listening].some((x) => !levelAllowed(user.plan, x.level));

  const section = (title: string, Icon: typeof BookOpen, items: Entry[], testid: string) =>
    items.length > 0 && (
      <section className="mb-8">
        <SectionTitle title={title} />
        <ul className="grid gap-3 sm:grid-cols-2" data-testid={testid}>
          {items.map((it) => {
            const locked = !levelAllowed(user.plan, it.level);
            const done = progress[it.id];
            const body = (
              <>
                <span className="flex items-start justify-between gap-2">
                  <span className="flex items-start gap-2">
                    <Icon size={18} className="mt-0.5 shrink-0 text-ink-faint" aria-hidden />
                    <span>
                      <span className="block font-bold" lang={lang}>
                        {it.title}
                      </span>
                      <span className="block text-sm text-ink-soft">{it.titleTr}</span>
                    </span>
                  </span>
                  <Badge tone="lavender">{LEVEL_LABEL[it.level]}</Badge>
                </span>
                <span className="mt-3 flex flex-wrap gap-2">
                  <Badge tone="navy">{L.genres[it.genre as keyof typeof L.genres] ?? it.genre}</Badge>
                  <Badge tone="sky">{fmt(L.questionsN, { n: it.questions.length })}</Badge>
                  {done && <Badge tone="leaf">{fmt(L.done, { c: done.correct, t: done.total })}</Badge>}
                  {locked && (
                    <Badge tone="sun">
                      <Lock size={12} className="mr-1 inline" aria-hidden />
                      {L.locked}
                    </Badge>
                  )}
                </span>
              </>
            );
            return (
              <li key={it.id}>
                {locked ? (
                  <div className="surface-card flex h-full flex-col p-4 opacity-70">{body}</div>
                ) : (
                  <Link href={`/library/${encodeURIComponent(it.id)}`} className="surface-card flex h-full flex-col p-4 transition hover:shadow-lift" data-testid="library-item">
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <div>
      <PageHeader title={L.title} subtitle={L.subtitle} />
      {readings.length + listening.length === 0 ? (
        <EmptyState title={L.empty} />
      ) : (
        <>
          {anyLocked && (
            <p className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink-soft">
              {L.lockedNote}
              <ButtonLink href="/plans" variant="soft" size="sm">
                {L.seePlans}
              </ButtonLink>
            </p>
          )}
          {section(L.readings, BookOpen, readings, "library-readings")}
          {section(L.listening, Headphones, listening.map((l) => ({ ...l, genre: l.kind })), "library-listening")}
        </>
      )}
    </div>
  );
}
