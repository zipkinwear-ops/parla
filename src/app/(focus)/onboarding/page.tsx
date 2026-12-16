import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/current-user";
import { getDb } from "@/db";
import { listEnrollments } from "@/server/services/learning";
import { allCoverage } from "@/content/coverage";
import { LANGUAGES } from "@/content/languages";
import { Onboarding } from "@/components/onboarding/onboarding";
import { features, show } from "@/lib/env";

export const metadata: Metadata = { title: "Başlangıç · Get started" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const user = await requireUser();
  const { add } = await searchParams;
  const mode = user.settings.onboardedAt ? "add" : "full";
  if (mode === "add" && add !== "1") redirect("/home");
  const enrolled = (await listEnrollments(await getDb(), user.id)).map((e) => e.language);
  const languages = allCoverage().map((c) => ({
    code: c.lang,
    flag: LANGUAGES[c.lang].flag,
    name: LANGUAGES[c.lang].name,
    native: LANGUAGES[c.lang].native,
    dir: LANGUAGES[c.lang].dir,
    status: LANGUAGES[c.lang].status,
    coverage: c.label,
    lessons: c.lessons,
    variants: LANGUAGES[c.lang].variants.map((v) => ({ id: v.id, name: v.name })),
    defaultVariant: LANGUAGES[c.lang].defaultVariant,
    enrolled: enrolled.includes(c.lang),
  }));
  return <Onboarding mode={mode} languages={languages} displayName={user.displayName} aiConfigured={features.ai()} aiVisible={show.ai()} />;
}
