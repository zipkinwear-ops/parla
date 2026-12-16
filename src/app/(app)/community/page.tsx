import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Users } from "lucide-react";
import { getDb } from "@/db";
import { LANGUAGES } from "@/content/languages";
import { isLang } from "@/content/types";
import { getDict, lookup } from "@/i18n";
import { fmt } from "@/lib/utils";
import { communityActor, requireLearner } from "@/server/current-user";
import { blockedUsers, feed, isModerator } from "@/server/services/community";
import { joinCommunityAction, leaveCommunityAction, unblockAction } from "@/server/actions/community";
import { PageHeader, SectionTitle } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { Composer, PostCard } from "@/components/community/community";

export const metadata: Metadata = { title: "Topluluk · Community" };

type SP = { reported?: string; blocked?: string; deleted?: string; error?: string };

export default async function CommunityPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const C = getDict(locale).community;
  const lang = isLang(user.language) ? user.language : "en";
  const langName = LANGUAGES[lang].name[locale];
  const actor = communityActor(user);
  const header = <PageHeader title={C.title} subtitle={fmt(C.subtitle, { lang: langName })} icon={<Users className="mt-1.5 text-brand" aria-hidden />} />;

  const rules = (
    <ul className="list-disc space-y-1 pl-5 text-ink-soft">
      {C.rules.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );

  if (!actor.optedIn) {
    return (
      <div>
        {header}
        <section className="surface-card max-w-2xl space-y-4 p-6" data-testid="community-join">
          <h2 className="text-xl font-extrabold">{C.joinTitle}</h2>
          <p className="text-ink-soft">{C.joinBody}</p>
          <h3 className="font-bold">{C.rulesTitle}</h3>
          {rules}
          <form action={joinCommunityAction}>
            <Button type="submit">{C.joinCta}</Button>
          </form>
        </section>
      </div>
    );
  }

  const db = await getDb();
  const [posts, blocked] = await Promise.all([feed(db, actor, lang), blockedUsers(db, user.id)]);
  const when = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: user.settings.timezone });
  const error = lookup(C.errors, sp.error);

  return (
    <div>
      {header}
      {sp.reported && <Flash tone="ok">{C.reported}</Flash>}
      {sp.blocked && <Flash tone="ok">{C.blocked}</Flash>}
      {sp.deleted && <Flash tone="ok">{C.deleted}</Flash>}
      {error && <Flash tone="warn">{error}</Flash>}
      {isModerator(user.role) && (
        <ButtonLink href="/community/moderation" variant="soft" size="sm" className="mb-4">
          <ShieldCheck size={16} aria-hidden /> {C.moderation}
        </ButtonLink>
      )}

      {actor.mustVerifyEmail ? (
        <p className="mb-6 rounded-xl bg-sun-100 px-4 py-3 font-semibold text-sun-700 dark:bg-sun-400/15 dark:text-sun-200" data-testid="verify-first">
          {C.verifyFirst}{" "}
          <Link href="/settings" className="underline">
            {C.verifyLink}
          </Link>
        </p>
      ) : (
        <Composer langName={langName} />
      )}

      {posts.length === 0 ? (
        <EmptyState title={C.empty} body={C.emptyHint} />
      ) : (
        <div className="space-y-3" data-testid="feed">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              kind={p.kind}
              replies={p.comments}
              lang={lang}
              item={{ id: p.id, body: p.body, when: when.format(p.createdAt), iso: p.createdAt.toISOString(), hidden: p.hidden, mine: p.mine, author: p.author }}
            />
          ))}
        </div>
      )}

      <section className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="surface-card p-5">
          <SectionTitle title={C.rulesTitle} />
          {rules}
          <form action={leaveCommunityAction} className="mt-4">
            <Button type="submit" variant="ghost" size="sm">
              {C.leave}
            </Button>
            <p className="mt-1 text-xs text-ink-faint">{C.leaveHint}</p>
          </form>
        </div>
        <div className="surface-card p-5" id="blocked">
          <SectionTitle title={C.blockedTitle} />
          {blocked.length === 0 ? (
            <p className="text-ink-soft">{C.noneBlocked}</p>
          ) : (
            <ul className="space-y-2" data-testid="blocked-list">
              {blocked.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{b.name}</span>
                  <form action={unblockAction}>
                    <input type="hidden" name="userId" value={b.id} />
                    <Button type="submit" variant="secondary" size="sm">
                      {C.unblock}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
