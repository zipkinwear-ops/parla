import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getDb } from "@/db";
import { getDict, lookup } from "@/i18n";
import { fmt } from "@/lib/utils";
import { communityActor, requireLearner } from "@/server/current-user";
import { isModerator, moderationQueue } from "@/server/services/community";
import { moderateAction } from "@/server/actions/community";
import { PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";

export const metadata: Metadata = { title: "Moderasyon · Moderation" };

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireLearner();
  // Not a hint that the page exists: non-moderators get the ordinary 404.
  if (!isModerator(user.role)) notFound();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const C = getDict(locale).community;
  const items = await moderationQueue(await getDb(), communityActor(user));
  const error = lookup(C.errors, sp.error);

  return (
    <div className="max-w-3xl">
      <PageHeader title={C.queueTitle} subtitle={C.queueSubtitle} icon={<ShieldCheck className="mt-1.5 text-brand" aria-hidden />} />
      {sp.done && <Flash tone="ok">{C.decided}</Flash>}
      {error && <Flash tone="warn">{error}</Flash>}
      {items.length === 0 ? (
        <EmptyState title={C.queueEmpty} />
      ) : (
        <ul className="space-y-3" data-testid="moderation-queue">
          {items.map((it) => (
            <li key={`${it.type}:${it.id}`} className="surface-card space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="navy">{it.type === "post" ? C.typePost : C.typeComment}</Badge>
                <Badge tone="coral">{fmt(C.reportsN, { n: it.reports })}</Badge>
                {it.hidden && <Badge tone="sun">{C.hiddenBadge}</Badge>}
                <span className="text-sm text-ink-soft">{it.authorName}</span>
              </div>
              <p className="whitespace-pre-wrap break-words">{it.body}</p>
              <p className="text-sm text-ink-soft">
                {Object.entries(it.reasons)
                  .map(([r, n]) => `${(C.reasons as Record<string, string>)[r] ?? r} × ${n}`)
                  .join(" · ")}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {(["restore", "remove"] as const).map((d) => (
                  <form key={d} action={moderateAction}>
                    <input type="hidden" name="type" value={it.type} />
                    <input type="hidden" name="id" value={it.id} />
                    <input type="hidden" name="decision" value={d} />
                    <Button type="submit" size="sm" variant={d === "remove" ? "danger" : "secondary"}>
                      {d === "remove" ? C.remove : C.restore}
                    </Button>
                  </form>
                ))}
                <Link href={`/community/${it.postId}`} className="text-sm font-semibold text-brand hover:underline">
                  {C.openThread}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
