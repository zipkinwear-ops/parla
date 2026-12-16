import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";
import { getDb } from "@/db";
import { isLang } from "@/content/types";
import { tagLabel } from "@/content/error-tags";
import { features, show } from "@/lib/env";
import { PLANS } from "@/lib/billing/plans";
import { requireLearner } from "@/server/current-user";
import { pronunciationSets, speakingStats } from "@/server/services/speaking";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Konuşma · Speaking" };

export default async function SpeakPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const S = t.speak;
  const lang = isLang(user.language) ? user.language : "en";
  const sets = pronunciationSets(lang);
  const stats = await speakingStats(await getDb(), user.id, lang);
  return (
    <div>
      <PageHeader title={S.title} subtitle={S.subtitle} />
      <Card className="mb-6 flex gap-3 p-4 text-sm">
        <Info className="mt-0.5 shrink-0 text-sky-600 dark:text-sky-300" size={18} aria-hidden />
        <div>
          <p className="font-semibold">{S.howTitle}</p>
          <p className="mt-1 text-ink-soft">{S.how}</p>
          {show.pronunciationCloud() && (
            <p className="mt-1 text-ink-faint" data-testid="phoneme-status">
              {!features.pronunciationAssessment() ? S.phonemeNotConnected : PLANS[user.plan].limits.advancedPronunciation ? S.phonemeConnected : S.phonemePlan}
            </p>
          )}
        </div>
      </Card>
      {sets.length === 0 ? (
        <EmptyState title={S.empty} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sets.map((set) => {
            const st = stats[set.id];
            return (
              <li key={set.id}>
                <Link href={`/speak/${encodeURIComponent(set.id)}`} className="surface-card flex h-full flex-col p-4 transition hover:shadow-lift" data-testid="pron-set">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-bold">{set.title[locale]}</span>
                    <span className="shrink-0 font-mono text-sm text-ink-soft">{set.focus}</span>
                  </span>
                  <span className="mt-1 text-sm text-ink-soft">{tagLabel(set.tag, locale)}</span>
                  <span className="mt-3 flex flex-wrap gap-2">
                    {st?.attempts ? (
                      <>
                        <Badge tone="sky">{fmt(S.attempts, { n: st.attempts })}</Badge>
                        {st.avg !== null && <Badge tone={st.avg >= 80 ? "leaf" : st.avg >= 50 ? "sun" : "coral"}>{fmt(S.average, { n: st.avg })}</Badge>}
                      </>
                    ) : (
                      <Badge tone="navy">{S.notTried}</Badge>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
