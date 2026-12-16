import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { getDb } from "@/db";
import { LANGUAGES } from "@/content/languages";
import { isLang } from "@/content/types";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { requireLearner } from "@/server/current-user";
import { academiesFor } from "@/server/services/academies";
import { show } from "@/lib/env";
import { PageHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { toneClasses } from "@/components/ui/tone";

export const metadata: Metadata = { title: "Akademiler · Academies" };

export default async function AcademiesPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const A = getDict(locale).academies;
  const lang = isLang(user.language) ? user.language : "en";
  const views = await academiesFor(await getDb(), user.id, lang, user.plan, show.ai());
  const langName = LANGUAGES[lang].name[locale];

  return (
    <div>
      <PageHeader title={A.title} subtitle={A.subtitle} icon={<GraduationCap className="mt-1.5 text-brand" aria-hidden />} />
      <ul className="grid gap-4 md:grid-cols-2" data-testid="academies">
        {views.map((v) => {
          const tone = toneClasses[v.academy.tone];
          const { done, total } = v.progress;
          return (
            <li key={v.academy.id}>
              <Link href={`/academies/${v.academy.id}`} className="surface-card flex h-full flex-col p-5 transition hover:shadow-lift" data-testid={`academy-${v.academy.id}`}>
                <span className="flex items-start gap-3">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl ${tone.soft}`} aria-hidden>
                    {v.academy.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold">{v.academy.title[locale]}</span>
                    <span className="mt-0.5 block text-sm text-ink-soft">{v.academy.summary[locale]}</span>
                  </span>
                </span>
                <span className="mt-auto block pt-4">
                  {total === 0 ? (
                    <span className="text-sm text-ink-faint">{fmt(A.empty, { lang: langName })}</span>
                  ) : (
                    <>
                      <span className="mb-1.5 flex justify-between text-xs font-semibold text-ink-soft">
                        <span>{fmt(A.activities, { n: total })}</span>
                        <span>{fmt(A.progress, { done, total })}</span>
                      </span>
                      <ProgressBar value={done / total} size="sm" tone={v.academy.tone} label={fmt(A.progress, { done, total })} />
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
