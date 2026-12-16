import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { isLang, LEVEL_LABEL } from "@/content/types";
import { requireLearner } from "@/server/current-user";
import { bestScores, writingPrompts } from "@/server/services/writing";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { show } from "@/lib/env";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Yazma · Writing" };

export default async function WritePage() {
  const user = await requireLearner();
  // A personal installation hides paid services that are not configured.
  if (!show.ai()) redirect("/home");
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const W = getDict(locale).write;
  const lang = isLang(user.language) ? user.language : "en";
  const prompts = writingPrompts(lang);
  const best = await bestScores(await getDb(), user.id, lang);
  return (
    <div>
      <PageHeader title={W.title} subtitle={W.subtitle} />
      {prompts.length === 0 ? (
        <EmptyState title={W.empty} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {prompts.map((p) => (
            <li key={p.id}>
              <Link href={`/write/${encodeURIComponent(p.id)}`} className="surface-card flex h-full flex-col p-4 transition hover:shadow-lift" data-testid="writing-prompt">
                <span className="flex items-start justify-between gap-2">
                  <span className="font-bold">{p.title[locale]}</span>
                  <Badge tone="lavender">{LEVEL_LABEL[p.level]}</Badge>
                </span>
                <span className="mt-1 line-clamp-2 text-sm text-ink-soft">{p.prompt[locale]}</span>
                <span className="mt-3 flex gap-2">
                  <Badge tone="navy">{fmt(W.range, { min: p.minWords, max: p.maxWords })}</Badge>
                  {best[p.id] !== undefined && <Badge tone="leaf">{fmt(W.best, { n: best[p.id] })}</Badge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
