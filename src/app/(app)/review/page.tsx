import type { Metadata } from "next";
import { and, asc, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isLang } from "@/content/types";
import { requireLearner } from "@/server/current-user";
import { cardsMastery, dueCount } from "@/server/services/learning";
import { getDict } from "@/i18n";
import { PageHeader, Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fmt } from "@/lib/utils";

export const metadata: Metadata = { title: "Tekrar · Review" };

export default async function ReviewPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const lang = isLang(user.language) ? user.language : "en";
  const db = await getDb();
  const now = new Date();
  const [due, mastery, upcoming] = await Promise.all([
    dueCount(db, user.id, lang, now),
    cardsMastery(db, user.id, lang),
    db
      .select({ due: schema.srsCards.due })
      .from(schema.srsCards)
      .where(and(eq(schema.srsCards.userId, user.id), eq(schema.srsCards.language, lang), eq(schema.srsCards.suspended, false), gt(schema.srsCards.due, now)))
      .orderBy(asc(schema.srsCards.due))
      .limit(1),
  ]);
  const nextDue = upcoming[0]?.due;
  const when = nextDue
    ? new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: user.settings.timezone }).format(nextDue)
    : null;

  return (
    <div>
      <PageHeader title={t.review.title} subtitle={t.review.subtitle} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <Card className="p-4 text-center">
          <p className="text-3xl font-extrabold text-sky-600 dark:text-sky-300">{due}</p>
          <p className="text-xs font-semibold text-ink-soft">{fmt(t.review.due, { n: "" }).trim()}</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-3xl font-extrabold">{mastery.words}</p>
          <p className="text-xs font-semibold text-ink-soft">{t.skills.vocabulary}</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-3xl font-extrabold text-leaf-600 dark:text-leaf-300">{mastery.mastered}</p>
          <p className="text-xs font-semibold text-ink-soft">{t.review.mastered}</p>
        </Card>
      </div>
      {due > 0 ? (
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <p className="text-lg font-semibold">{fmt(t.home.reviewDue, { n: due })}</p>
          <ButtonLink href="/review/session" size="lg">
            {t.review.start}
          </ButtonLink>
        </Card>
      ) : (
        <EmptyState
          title={t.review.nothing}
          body={`${t.review.nothingBody}${when ? ` ${fmt(t.review.nextDue, { when })}` : ""}`}
          mood="happy"
          action={
            <ButtonLink href="/learn" variant="soft">
              {t.review.learnNew}
            </ButtonLink>
          }
        />
      )}
    </div>
  );
}
