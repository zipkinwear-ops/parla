import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLang } from "@/content/types";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { getDb } from "@/db";
import { getEnrollment, startReview } from "@/server/services/learning";
import { langInfo, newSeed } from "@/server/lang-info";
import { LessonPlayer } from "@/components/lesson/player";

export const metadata: Metadata = { title: "Tekrar · Review" };

export default async function ReviewSessionPage() {
  const user = await requireLearner();
  const lang = isLang(user.language) ? user.language : "en";
  const enr = await getEnrollment(await getDb(), user.id, lang);
  if (!enr) redirect("/onboarding?add=1");
  const seed = newSeed();
  const { plan, exercises } = await startReview(learnerCtx(user), lang, seed);
  if (!exercises.length) redirect("/review");
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  return (
    <LessonPlayer
      key={seed}
      title="Review"
      exercises={exercises}
      meta={{ kind: "review", seed, plan }}
      lang={langInfo(lang, enr.variant, locale)}
      grammar={{}}
      voiceConsent={user.settings.voiceConsent}
      soundEffects={user.settings.soundEffects}
      speechRate={user.settings.speechRate}
      exitHref="/review"
    />
  );
}
