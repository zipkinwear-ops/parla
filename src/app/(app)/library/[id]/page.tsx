import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getDb } from "@/db";
import { LEVEL_LABEL } from "@/content/types";
import { levelAllowed } from "@/lib/billing/plans";
import { requireLearner } from "@/server/current-user";
import { getEnrollment } from "@/server/services/learning";
import { listeningById, publicQuestions, readingById } from "@/server/services/library";
import { langInfo } from "@/server/lang-info";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ComprehensionQuiz, ListeningPlayer, ReadingText } from "@/components/library/library-item";

export const metadata: Metadata = { title: "Kütüphane · Library" };

export default async function LibraryItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const user = await requireLearner();
  const reading = readingById(id);
  const listening = reading ? undefined : listeningById(id);
  const item = reading ?? listening;
  if (!item) notFound();
  if (!levelAllowed(user.plan, item.level)) redirect("/library");
  const enr = await getEnrollment(await getDb(), user.id, item.lang);
  if (!enr) redirect("/onboarding?add=1");
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const L = getDict(locale).library;
  const info = langInfo(item.lang, enr.variant, locale);
  const lang = { code: info.code, tts: info.tts, dir: info.dir };
  const genre = reading ? reading.genre : listening!.kind;
  const rate = user.settings.speechRate;

  return (
    <div className="mx-auto max-w-4xl pb-10">
      <Link href="/library" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ChevronLeft size={16} aria-hidden /> {L.back}
      </Link>
      <PageHeader title={item.title} subtitle={item.titleTr} />
      <div className="-mt-3 mb-5 flex flex-wrap gap-2">
        <Badge tone="lavender">{LEVEL_LABEL[item.level]}</Badge>
        <Badge tone="navy">{L.genres[genre as keyof typeof L.genres] ?? genre}</Badge>
        {listening && <Badge tone="sky">{fmt(L.accent, { a: listening.accent })}</Badge>}
      </div>
      <div className="space-y-5">
        {reading && <ReadingText paragraphs={reading.paragraphs} glossary={reading.glossary} lang={lang} rate={rate} />}
        {listening && <ListeningPlayer lines={listening.lines} lang={lang} accent={listening.accent} rate={rate} />}
        <ComprehensionQuiz kind={reading ? "reading" : "listening"} id={item.id} questions={publicQuestions(item)} lang={lang} />
      </div>
    </div>
  );
}
