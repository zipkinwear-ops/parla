import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLang, type Level } from "@/content/types";
import { ERROR_TAGS } from "@/content/error-tags";
import { requireLearner } from "@/server/current-user";
import { getDb } from "@/db";
import { getEnrollment, practiceExercises } from "@/server/services/learning";
import { langInfo, newSeed } from "@/server/lang-info";
import { LessonPlayer } from "@/components/lesson/player";

export const metadata: Metadata = { title: "Pratik · Practice" };

export default async function PracticePage({ params }: { params: Promise<{ tag: string }> }) {
  const user = await requireLearner();
  const { tag: raw } = await params;
  const tag = decodeURIComponent(raw);
  if (!ERROR_TAGS[tag]) notFound();
  const lang = isLang(user.language) ? user.language : "en";
  const enr = await getEnrollment(await getDb(), user.id, lang);
  if (!enr) redirect("/onboarding?add=1");
  const seed = newSeed();
  const exercises = practiceExercises(lang, tag, enr.level as Level, seed);
  if (!exercises) notFound();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  return (
    <LessonPlayer
      key={seed}
      title={ERROR_TAGS[tag].label[locale]}
      exercises={exercises}
      meta={{ kind: "practice", seed, tag }}
      lang={langInfo(lang, enr.variant, locale)}
      grammar={{}}
      voiceConsent={user.settings.voiceConsent}
      soundEffects={user.settings.soundEffects}
      speechRate={user.settings.speechRate}
      exitHref="/home"
    />
  );
}
