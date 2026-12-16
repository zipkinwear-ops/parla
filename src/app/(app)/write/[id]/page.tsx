import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, PlugZap } from "lucide-react";
import { getDb } from "@/db";
import { langOf } from "@/content/registry";
import { LEVEL_LABEL, type LangCode } from "@/content/types";
import { tagsFor } from "@/lib/ai/prompts";
import { tagLabel } from "@/content/error-tags";
import { features, show } from "@/lib/env";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { getEnrollment } from "@/server/services/learning";
import { lengthWindow, listSubmissions, writingPrompt, writingQuota } from "@/server/services/writing";
import { langInfo } from "@/server/lang-info";
import { getDict } from "@/i18n";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WritingEditor } from "@/components/write/editor";

export const metadata: Metadata = { title: "Yazma · Writing" };

export default async function WritingTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireLearner();
  // A personal installation hides paid services that are not configured.
  if (!show.ai()) redirect("/home");
  const { id } = await params;
  const prompt = writingPrompt(decodeURIComponent(id));
  if (!prompt) notFound();
  const lang = langOf(prompt.id) as LangCode;
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const db = await getDb();
  const [enr, quota, history] = await Promise.all([getEnrollment(db, user.id, lang), writingQuota(db, learnerCtx(user)), listSubmissions(db, user.id, prompt.id, 5)]);
  const ready = features.ai() && user.settings.aiConsent;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/write" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> {t.write.back}
      </Link>
      <Card className="mb-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-extrabold">{prompt.title[locale]}</h1>
          <Badge tone="lavender">{LEVEL_LABEL[prompt.level]}</Badge>
        </div>
        <p className="mt-2">{prompt.prompt[locale]}</p>
        <p className="mt-3 text-sm font-semibold">{t.write.checklist}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink-soft">
          {prompt.checklist.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Card>
      {!features.ai() && (
        <Card className="mb-5 flex gap-3 border-sun-300 p-4 dark:border-sun-500/40">
          <PlugZap className="mt-0.5 shrink-0 text-sun-600 dark:text-sun-300" aria-hidden />
          <p className="text-sm">{t.tutor.notConfiguredBody}</p>
        </Card>
      )}
      {features.ai() && !user.settings.aiConsent && (
        <Card className="mb-5 p-4 text-sm">
          {t.tutor.consentBody}{" "}
          <Link href="/tutor" className="font-semibold text-brand hover:underline">
            {t.tutor.consentTitle}
          </Link>
        </Card>
      )}
      <WritingEditor
        promptId={prompt.id}
        lang={langInfo(lang, enr?.variant, locale)}
        window={lengthWindow(prompt)}
        checklist={prompt.checklist}
        canSubmit={ready}
        quota={quota}
        tagLabels={Object.fromEntries(tagsFor(lang).map((tag) => [tag, tagLabel(tag, locale)]))}
        history={history.map((h) => ({ id: h.id, text: h.text, score: h.score, feedback: h.feedback, createdAt: h.createdAt.toISOString() }))}
      />
    </div>
  );
}
