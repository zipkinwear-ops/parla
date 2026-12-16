import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLang } from "@/content/types";
import { getCourse } from "@/content/registry";
import { LEVEL_LABEL } from "@/content/types";
import { requireLearner } from "@/server/current-user";
import { getDb } from "@/db";
import { courseMaxLevel, getEnrollment } from "@/server/services/learning";
import { langInfo } from "@/server/lang-info";
import { Placement } from "@/components/placement/placement";

export const metadata: Metadata = { title: "Seviye tespiti · Placement" };

export default async function PlacementPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const user = await requireLearner();
  const { lang: q } = await searchParams;
  const lang = isLang(q) ? q : isLang(user.language) ? user.language : "en";
  const enr = await getEnrollment(await getDb(), user.id, lang);
  if (!enr) redirect("/onboarding?add=1");
  // Answers stay on the server; the client only learns right/wrong per item.
  const items = getCourse(lang).placement.map((item) => {
    const { answer, ...rest } = item;
    void answer;
    return rest;
  });
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  return <Placement items={items} lang={langInfo(lang, enr.variant, locale)} courseMax={LEVEL_LABEL[courseMaxLevel(lang)]} />;
}
