"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Ban, Flag, MessageSquare, MoreHorizontal, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { lookup } from "@/i18n";
import { cn, fmt } from "@/lib/utils";
import { blockAction, createCommentAction, createPostAction, deleteItemAction, reportAction, type ComposeState } from "@/server/actions/community";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldError, Label, Textarea } from "@/components/ui/form";
import type { Tone } from "@/components/ui/tone";
import { toneClasses } from "@/components/ui/tone";

export type AuthorView = { id: string; name: string; emoji: string; color: string };
export type ItemView = { id: number; body: string; when: string; iso: string; hidden: boolean; mine: boolean; author: AuthorView };

const POST_MAX = 1000;
const COMMENT_MAX = 500;
const KIND_TONE: Record<string, Tone> = { post: "turquoise", question: "sky", correction: "lavender" };

function Avatar({ a }: { a: AuthorView }) {
  const tone = toneClasses[(a.color in toneClasses ? a.color : "turquoise") as Tone];
  return (
    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg", tone.soft)} aria-hidden>
      {a.emoji}
    </span>
  );
}

export function Byline({ item, extra }: { item: ItemView; extra?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2.5">
      <Avatar a={item.author} />
      <div className="min-w-0 flex-1 leading-tight">
        <span className="block truncate font-bold">
          {item.author.name}
          {item.mine && <span className="font-normal text-ink-faint"> · {t.community.you}</span>}
        </span>
        <time dateTime={item.iso} className="text-xs text-ink-faint">
          {item.when}
        </time>
      </div>
      {extra}
    </div>
  );
}

export function KindBadge({ kind }: { kind: string }) {
  const { t } = useI18n();
  return <Badge tone={KIND_TONE[kind] ?? "navy"}>{(t.community.kinds as Record<string, string>)[kind] ?? kind}</Badge>;
}

export function HiddenNotice({ mine }: { mine: boolean }) {
  const { t } = useI18n();
  return (
    <p className="mt-2 rounded-lg bg-sun-100 px-3 py-2 text-sm font-semibold text-sun-700 dark:bg-sun-400/15 dark:text-sun-200" data-testid="hidden-notice">
      {t.community.hiddenBadge}
      {mine && <span className="block font-normal">{t.community.hiddenMine}</span>}
    </p>
  );
}

/** Report / block / delete for one post or reply. Every option is a real server action. */
export function ItemActions({ type, item, back }: { type: "post" | "comment"; item: ItemView; back: string }) {
  const { t } = useI18n();
  const C = t.community;
  return (
    <details className="group relative">
      <summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg text-ink-faint hover:bg-surface-2 hover:text-ink [&::-webkit-details-marker]:hidden" aria-label={C.more}>
        <MoreHorizontal size={18} aria-hidden />
      </summary>
      <div className="surface-card absolute right-0 z-30 mt-1 w-72 space-y-2 p-3 shadow-lift">
        {item.mine ? (
          <form action={deleteItemAction}>
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="back" value={back} />
            <Button type="submit" variant="danger" size="sm" className="w-full">
              <Trash2 size={15} aria-hidden /> {C.delete}
            </Button>
          </form>
        ) : (
          <>
            <form action={reportAction} className="space-y-2">
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="back" value={back} />
              <fieldset>
                <legend className="mb-1 text-sm font-bold">{C.reportTitle}</legend>
                {Object.entries(C.reasons).map(([k, label], i) => (
                  <label key={k} className="flex items-center gap-2 py-0.5 text-sm">
                    <input type="radio" name="reason" value={k} defaultChecked={i === 0} className="accent-brand" />
                    {label}
                  </label>
                ))}
              </fieldset>
              <Button type="submit" variant="secondary" size="sm" className="w-full">
                <Flag size={15} aria-hidden /> {C.sendReport}
              </Button>
            </form>
            <form action={blockAction} className="border-t border-line pt-2">
              <input type="hidden" name="userId" value={item.author.id} />
              <Button type="submit" variant="ghost" size="sm" className="w-full">
                <Ban size={15} aria-hidden /> {fmt(C.block, { name: item.author.name })}
              </Button>
            </form>
          </>
        )}
      </div>
    </details>
  );
}

function useCompose(action: (s: ComposeState, f: FormData) => Promise<ComposeState>) {
  const [state, formAction, pending] = useActionState<ComposeState, FormData>(action, {});
  const { t } = useI18n();
  return { state, formAction, pending, error: state.error ? (lookup(t.community.errors, state.error) ?? t.community.errors.server) : undefined };
}

export function Composer({ langName }: { langName: string }) {
  const { t } = useI18n();
  const C = t.community;
  const { state, formAction, pending, error } = useCompose(createPostAction);
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("post");
  const [lastOk, setLastOk] = useState<number | undefined>(undefined);
  // Clear the draft once per successful publish (state.ok is the new post id).
  if (state.ok && state.ok !== lastOk) {
    setLastOk(state.ok);
    setBody("");
  }
  return (
    <form action={formAction} className="surface-card mb-6 space-y-3 p-4" data-testid="composer">
      <Label htmlFor="post-body">{fmt(C.composerLabel, { lang: langName })}</Label>
      <Textarea id="post-body" name="body" rows={3} maxLength={POST_MAX} value={body} onChange={(e) => setBody(e.target.value)} placeholder={C.composerPlaceholder} aria-invalid={!!error} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{C.kinds.post}</legend>
        {(["post", "question", "correction"] as const).map((k) => (
          <label key={k} className={cn("cursor-pointer rounded-xl border px-3 py-1.5 text-sm font-semibold", kind === k ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-soft")} title={C.kindHint[k]}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {C.kinds[k]}
          </label>
        ))}
      </fieldset>
      <FieldError>{error}</FieldError>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-ink-faint">{fmt(C.chars, { n: body.length, max: POST_MAX })}</span>
        {state.ok && !body && (
          <span role="status" className="text-sm font-semibold text-leaf-700 dark:text-leaf-300">
            {C.published}
          </span>
        )}
        <Button type="submit" disabled={pending || !body.trim()}>
          {pending ? C.publishing : C.publish}
        </Button>
      </div>
    </form>
  );
}

export function ReplyForm({ postId }: { postId: number }) {
  const { t } = useI18n();
  const C = t.community;
  const { state, formAction, pending, error } = useCompose(createCommentAction);
  const [body, setBody] = useState("");
  const [correction, setCorrection] = useState("");
  const [lastOk, setLastOk] = useState<number | undefined>(undefined);
  if (state.ok && state.ok !== lastOk) {
    setLastOk(state.ok);
    setBody("");
    setCorrection("");
  }
  return (
    <form action={formAction} className="surface-card space-y-3 p-4" data-testid="reply-form">
      <input type="hidden" name="postId" value={postId} />
      <Label htmlFor="reply-body">{C.reply}</Label>
      <Textarea id="reply-body" name="body" rows={2} maxLength={COMMENT_MAX} value={body} onChange={(e) => setBody(e.target.value)} placeholder={C.replyPlaceholder} aria-invalid={!!error} />
      <Label htmlFor="reply-correction">{C.correctionLabel}</Label>
      <Textarea id="reply-correction" name="correction" rows={2} maxLength={COMMENT_MAX} value={correction} onChange={(e) => setCorrection(e.target.value)} placeholder={C.correctionPlaceholder} />
      <FieldError>{error}</FieldError>
      <div className="flex items-center justify-end gap-3">
        {state.ok && !body && (
          <span role="status" className="text-sm font-semibold text-leaf-700 dark:text-leaf-300">
            {C.replySent}
          </span>
        )}
        <Button type="submit" disabled={pending || !body.trim()}>
          {C.sendReply}
        </Button>
      </div>
    </form>
  );
}

export function PostCard({ item, kind, replies, lang }: { item: ItemView; kind: string; replies: number; lang: string }) {
  const { t } = useI18n();
  return (
    <article className="surface-card p-4" data-testid="post" data-post-id={item.id}>
      <Byline item={item} extra={<ItemActions type="post" item={item} back="/community" />} />
      <div className="mt-3">
        <KindBadge kind={kind} />
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words" lang={lang}>
        {item.body}
      </p>
      {item.hidden && <HiddenNotice mine={item.mine} />}
      <Link href={`/community/${item.id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
        <MessageSquare size={15} aria-hidden /> {fmt(t.community.replies, { n: replies })}
      </Link>
    </article>
  );
}
