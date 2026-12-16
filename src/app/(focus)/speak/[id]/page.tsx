import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { langOf } from "@/content/registry";
import type { LangCode } from "@/content/types";
import { requireLearner } from "@/server/current-user";
import { getEnrollment } from "@/server/services/learning";
import { pronunciationSet } from "@/server/services/speaking";
import { langInfo } from "@/server/lang-info";
import { features } from "@/lib/env";
import { PLANS } from "@/lib/billing/plans";
import { PronunciationLab, type AssessmentMode } from "@/components/speak/lab";

export const metadata: Metadata = { title: "Telaffuz · Pronunciation" };

export default async function PronunciationSetPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireLearner();
  const { id: raw } = await params;
  const set = pronunciationSet(decodeURIComponent(raw));
  if (!set) notFound();
  const lang = langOf(set.id) as LangCode;
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const enr = await getEnrollment(await getDb(), user.id, lang);
  const assessment: AssessmentMode = !features.pronunciationAssessment()
    ? "off"
    : !PLANS[user.plan].limits.advancedPronunciation
      ? "plan"
      : user.settings.voiceConsent && user.settings.voiceCloudConsent
        ? "on"
        : "consent";
  return (
    <PronunciationLab
      set={{ id: set.id, title: set.title[locale], focus: set.focus, tip: set.tipTr, pairs: set.pairs, sentences: set.sentences }}
      lang={langInfo(lang, enr?.variant, locale)}
      voiceConsent={user.settings.voiceConsent}
      speechRate={user.settings.speechRate}
      assessment={assessment}
    />
  );
}
