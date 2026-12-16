import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getDb } from "@/db";
import { getDict, lookup } from "@/i18n";
import { communityActor, requireLearner } from "@/server/current-user";
import { postThread } from "@/server/services/community";
import { Flash } from "@/components/ui/flash";
import { Byline, HiddenNotice, ItemActions, KindBadge, ReplyForm } from "@/components/community/community";

export const metadata: Metadata = { title: "Topluluk · Community" };

type SP = { reported?: string; deleted?: string; error?: string };

export default async function ThreadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId <= 0) notFound();
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const C = getDict(locale).community;
  const actor = communityActor(user);
  if (!actor.optedIn) return <JoinFirst text={C.errors.not_opted_in} back={C.back} />;
  const thread = await postThread(await getDb(), actor, postId);
  if (!thread) notFound();
  const { post, comments } = thread;
  const when = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: user.settings.timezone });
  const view = (x: { id: number; body: string; createdAt: Date; hidden: boolean; mine: boolean; author: typeof post.author }) => ({
    id: x.id,
    body: x.body,
    when: when.format(x.createdAt),
    iso: x.createdAt.toISOString(),
    hidden: x.hidden,
    mine: x.mine,
    author: x.author,
  });
  const back = `/community/${post.id}`;
  const error = lookup(C.errors, sp.error);

  return (
    <div className="max-w-3xl">
      <Link href="/community" className="mb-4 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden /> {C.back}
      </Link>
      {sp.reported && <Flash tone="ok">{C.reported}</Flash>}
      {sp.deleted && <Flash tone="ok">{C.deleted}</Flash>}
      {error && <Flash tone="warn">{error}</Flash>}

      <article className="surface-card p-5" data-testid="thread-post">
        <Byline item={view(post)} extra={<ItemActions type="post" item={view(post)} back={back} />} />
        <div className="mt-3">
          <KindBadge kind={post.kind} />
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-lg" lang={post.language}>
          {post.body}
        </p>
        {post.hidden && <HiddenNotice mine={post.mine} />}
      </article>

      <ul className="my-5 space-y-3 border-l-2 border-line pl-4" data-testid="replies">
        {comments.length === 0 && <li className="text-ink-soft">{C.noReplies}</li>}
        {comments.map((c) => (
          <li key={c.id} className="surface-card p-4" data-testid="reply">
            <Byline item={view(c)} extra={<ItemActions type="comment" item={view(c)} back={back} />} />
            <p className="mt-2 whitespace-pre-wrap break-words" lang={post.language}>
              {c.body}
            </p>
            {c.correction && (
              <p className="mt-2 rounded-lg bg-leaf-100 px-3 py-2 dark:bg-leaf-500/15">
                <span className="block text-xs font-bold uppercase tracking-wide text-leaf-700 dark:text-leaf-300">{C.suggested}</span>
                <span className="whitespace-pre-wrap break-words" lang={post.language}>
                  {c.correction}
                </span>
              </p>
            )}
            {c.hidden && <HiddenNotice mine={c.mine} />}
          </li>
        ))}
      </ul>

      {actor.mustVerifyEmail ? (
        <p className="rounded-xl bg-sun-100 px-4 py-3 font-semibold text-sun-700 dark:bg-sun-400/15 dark:text-sun-200">
          {C.verifyFirst}{" "}
          <Link href="/settings" className="underline">
            {C.verifyLink}
          </Link>
        </p>
      ) : (
        !post.hidden && <ReplyForm postId={post.id} />
      )}
    </div>
  );
}

function JoinFirst({ text, back }: { text: string; back: string }) {
  return (
    <div className="surface-card max-w-xl space-y-3 p-6">
      <p className="font-semibold">{text}</p>
      <Link href="/community" className="font-semibold text-brand hover:underline">
        {back}
      </Link>
    </div>
  );
}
