import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLesson } from "@/content/registry";
import { requireLearner } from "@/server/current-user";
import { getDb } from "@/db";
import { getEnrollment } from "@/server/services/learning";
import { buildLessonExercises } from "@/lib/learning/exercises";
import { levelAllowed } from "@/lib/billing/plans";
import { grammarCards, langInfo, newSeed } from "@/server/lang-info";
import { LessonPlayer } from "@/components/lesson/player";

export const metadata: Metadata = { title: "Ders · Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireLearner();
  const { id } = await params;
  const lesson = getLesson(decodeURIComponent(id));
  if (!lesson) notFound();
  const enr = await getEnrollment(await getDb(), user.id, lesson.lang);
  if (!enr) redirect("/onboarding?add=1");
  if (!levelAllowed(user.plan, lesson.level)) redirect(`/learn?locked=${lesson.level}`);
  const seed = newSeed();
  const exercises = buildLessonExercises(lesson.id, seed);
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  return (
    <LessonPlayer
      key={seed}
      title={lesson.title[locale]}
      exercises={exercises}
      meta={{ kind: "lesson", lessonId: lesson.id, seed }}
      lang={langInfo(lesson.lang, enr.variant, locale)}
      grammar={grammarCards(exercises)}
      voiceConsent={user.settings.voiceConsent}
      soundEffects={user.settings.soundEffects}
      speechRate={user.settings.speechRate}
      exitHref="/learn"
    />
  );
}
