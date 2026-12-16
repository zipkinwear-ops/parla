import "server-only";
import { and, count, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { schema as s, type DB } from "@/db";
import { isLang, type LangCode } from "@/content/types";
import { notify } from "@/server/services/notifications";

/**
 * Community: per-language posts and replies between learners, with
 * person-level reports, auto-hide after independent reports, blocking and a
 * moderator queue. Every rule is enforced here, not in the UI.
 */
export const POST_MAX = 1000;
export const COMMENT_MAX = 500;
/** Distinct reporters needed to hide an item until a moderator decides. */
export const AUTO_HIDE_REPORTS = 3;
export const POST_KINDS = ["post", "question", "correction"] as const;
export type PostKind = (typeof POST_KINDS)[number];
export const REPORT_REASONS = ["spam", "harassment", "inappropriate", "personal_info", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type TargetType = "post" | "comment";

export type CommunityErrorCode =
  | "not_opted_in"
  | "unverified"
  | "empty"
  | "too_long"
  | "links"
  | "contact"
  | "not_found"
  | "forbidden"
  | "self"
  | "blocked"
  | "invalid";

export class CommunityError extends Error {
  constructor(public code: CommunityErrorCode) {
    super(code);
  }
}

/** Who is acting. `mustVerifyEmail` is true when the deployment can send email and the address is not verified yet. */
export type Actor = { userId: string; role: string; optedIn: boolean; mustVerifyEmail: boolean };

export const isModerator = (role: string) => role === "moderator" || role === "admin";

const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|me|ly|gg|app|xyz|info|co|tr|ru|de|fr|es|cn|link|site|online)(?:\/\S*)?\b/i;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
const PHONE_RE = /(?:\+?\d[\s().-]?){9,}/;

/**
 * Content rules shown to learners up front: no links (spam), no email
 * addresses or phone numbers (learners must not be pushed into private
 * contact with strangers).
 */
export function contentProblem(text: string, max: number): Extract<CommunityErrorCode, "empty" | "too_long" | "links" | "contact"> | null {
  const t = text.trim();
  if (!t) return "empty";
  if (t.length > max) return "too_long";
  // Contact details first: an email address also looks like a domain.
  if (EMAIL_RE.test(t) || PHONE_RE.test(t)) return "contact";
  if (URL_RE.test(t)) return "links";
  return null;
}

function assertCanWrite(actor: Actor) {
  if (!actor.optedIn) throw new CommunityError("not_opted_in");
  if (actor.mustVerifyEmail) throw new CommunityError("unverified");
}

function check(text: string, max: number) {
  const p = contentProblem(text, max);
  if (p) throw new CommunityError(p);
  return text.trim();
}

/** Users hidden from `viewerId`: those they blocked and those who blocked them. */
async function blockedIds(q: DB, viewerId: string): Promise<string[]> {
  const rows = await q
    .select({ a: s.blocks.blockerId, b: s.blocks.blockedId })
    .from(s.blocks)
    .where(or(eq(s.blocks.blockerId, viewerId), eq(s.blocks.blockedId, viewerId)));
  return [...new Set(rows.map((r) => (r.a === viewerId ? r.b : r.a)))];
}

async function isBlockedBetween(q: DB, a: string, b: string) {
  const [row] = await q
    .select({ n: count() })
    .from(s.blocks)
    .where(or(and(eq(s.blocks.blockerId, a), eq(s.blocks.blockedId, b)), and(eq(s.blocks.blockerId, b), eq(s.blocks.blockedId, a))));
  return Number(row?.n ?? 0) > 0;
}

/* ───────────────────────── membership ───────────────────────── */

export async function setCommunityOptIn(q: DB, userId: string, optIn: boolean) {
  await q.update(s.userSettings).set({ communityOptIn: optIn }).where(eq(s.userSettings.userId, userId));
  await q.insert(s.consentEvents).values({ userId, kind: "community", granted: optIn });
}

/* ───────────────────────── writing ───────────────────────── */

export async function createPost(q: DB, actor: Actor, input: { language: string; kind: string; body: string }, now = new Date()) {
  assertCanWrite(actor);
  if (!isLang(input.language) || !(POST_KINDS as readonly string[]).includes(input.kind)) throw new CommunityError("invalid");
  const body = check(input.body, POST_MAX);
  const [row] = await q
    .insert(s.communityPosts)
    .values({ userId: actor.userId, language: input.language, kind: input.kind, body, createdAt: now })
    .returning({ id: s.communityPosts.id });
  return row.id;
}

export async function createComment(q: DB, actor: Actor, input: { postId: number; body: string; correction?: string | null }, now = new Date()) {
  assertCanWrite(actor);
  const body = check(input.body, COMMENT_MAX);
  const correction = input.correction?.trim() ? check(input.correction, COMMENT_MAX) : null;
  const [post] = await q.select().from(s.communityPosts).where(eq(s.communityPosts.id, input.postId)).limit(1);
  if (!post || (post.hiddenAt && !isModerator(actor.role))) throw new CommunityError("not_found");
  if (await isBlockedBetween(q, actor.userId, post.userId)) throw new CommunityError("blocked");
  const [row] = await q
    .insert(s.communityComments)
    .values({ postId: post.id, userId: actor.userId, body, correction, createdAt: now })
    .returning({ id: s.communityComments.id });
  if (post.userId !== actor.userId) {
    const [me] = await q.select({ name: s.users.displayName }).from(s.users).where(eq(s.users.id, actor.userId)).limit(1);
    const excerpt = body.length > 80 ? `${body.slice(0, 79)}…` : body;
    await notify(q, post.userId, { kind: "community_reply", data: { name: me?.name ?? "", excerpt }, href: `/community/${post.id}` }, now);
  }
  return row.id;
}

/** Authors can delete their own items; moderators can delete any. */
export async function deleteItem(q: DB, actor: Actor, type: TargetType, id: number) {
  const table = type === "post" ? s.communityPosts : s.communityComments;
  const [row] = await q.select({ userId: table.userId }).from(table).where(eq(table.id, id)).limit(1);
  if (!row) throw new CommunityError("not_found");
  if (row.userId !== actor.userId && !isModerator(actor.role)) throw new CommunityError("forbidden");
  await q.delete(table).where(eq(table.id, id));
}

/* ───────────────────────── safety ───────────────────────── */

/**
 * Files a report. Each person counts once per item; at AUTO_HIDE_REPORTS
 * distinct reporters the item is hidden pending moderator review and the
 * author is told. Returns whether the item is now hidden.
 */
export async function reportItem(q: DB, actor: Actor, input: { type: TargetType; id: number; reason: string }, now = new Date()): Promise<{ hidden: boolean }> {
  if (!(REPORT_REASONS as readonly string[]).includes(input.reason)) throw new CommunityError("invalid");
  const table = input.type === "post" ? s.communityPosts : s.communityComments;
  const [item] = await q.select({ userId: table.userId, hiddenAt: table.hiddenAt }).from(table).where(eq(table.id, input.id)).limit(1);
  if (!item) throw new CommunityError("not_found");
  if (item.userId === actor.userId) throw new CommunityError("self");
  const inserted = await q
    .insert(s.reports)
    .values({ reporterId: actor.userId, targetType: input.type, targetId: String(input.id), reason: input.reason, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: s.reports.id });
  if (!inserted.length) return { hidden: !!item.hiddenAt };
  const [updated] = await q
    .update(table)
    .set({ reportCount: sql`${table.reportCount} + 1` })
    .where(eq(table.id, input.id))
    .returning({ reportCount: table.reportCount, hiddenAt: table.hiddenAt });
  if (!updated.hiddenAt && updated.reportCount >= AUTO_HIDE_REPORTS) {
    await q.update(table).set({ hiddenAt: now }).where(eq(table.id, input.id));
    const postId = input.type === "post" ? input.id : await postIdOfComment(q, input.id);
    await notify(q, item.userId, { kind: "community_hidden", href: postId ? `/community/${postId}` : "/community" }, now);
    return { hidden: true };
  }
  return { hidden: !!updated.hiddenAt };
}

async function postIdOfComment(q: DB, commentId: number) {
  const [c] = await q.select({ postId: s.communityComments.postId }).from(s.communityComments).where(eq(s.communityComments.id, commentId)).limit(1);
  return c?.postId ?? null;
}

export async function blockUser(q: DB, actor: Actor, targetUserId: string, now = new Date()) {
  if (targetUserId === actor.userId) throw new CommunityError("self");
  const [u] = await q.select({ id: s.users.id }).from(s.users).where(eq(s.users.id, targetUserId)).limit(1);
  if (!u) throw new CommunityError("not_found");
  await q.insert(s.blocks).values({ blockerId: actor.userId, blockedId: targetUserId, createdAt: now }).onConflictDoNothing();
}

export async function unblockUser(q: DB, actor: Actor, targetUserId: string) {
  await q.delete(s.blocks).where(and(eq(s.blocks.blockerId, actor.userId), eq(s.blocks.blockedId, targetUserId)));
}

export async function blockedUsers(q: DB, userId: string) {
  return q
    .select({ id: s.users.id, name: s.users.displayName, at: s.blocks.createdAt })
    .from(s.blocks)
    .innerJoin(s.users, eq(s.users.id, s.blocks.blockedId))
    .where(eq(s.blocks.blockerId, userId))
    .orderBy(desc(s.blocks.createdAt));
}

/* ───────────────────────── reading ───────────────────────── */

export type Author = { id: string; name: string; emoji: string; color: string };
export type PostView = {
  id: number;
  kind: string;
  body: string;
  createdAt: Date;
  hidden: boolean;
  mine: boolean;
  author: Author;
  comments: number;
};
export type CommentView = { id: number; body: string; correction: string | null; createdAt: Date; hidden: boolean; mine: boolean; author: Author };

const authorCols = { id: s.users.id, name: s.users.displayName, avatar: s.userSettings.avatar };
const toAuthor = (r: { id: string; name: string; avatar: { emoji: string; color: string } | null }): Author => ({
  id: r.id,
  name: r.name,
  emoji: r.avatar?.emoji ?? "🙂",
  color: r.avatar?.color ?? "turquoise",
});

/**
 * Newest posts in one language. Hidden posts are shown only to their author
 * (marked as hidden) and to moderators; blocked users are left out both ways.
 */
export async function feed(q: DB, viewer: Actor, language: LangCode, opts: { limit?: number; before?: number } = {}): Promise<PostView[]> {
  const hiddenUsers = await blockedIds(q, viewer.userId);
  const mod = isModerator(viewer.role);
  const rows = await q
    .select({ post: s.communityPosts, author: authorCols })
    .from(s.communityPosts)
    .innerJoin(s.users, eq(s.users.id, s.communityPosts.userId))
    .leftJoin(s.userSettings, eq(s.userSettings.userId, s.users.id))
    .where(
      and(
        eq(s.communityPosts.language, language),
        opts.before ? lt(s.communityPosts.id, opts.before) : undefined,
        mod ? undefined : or(isNull(s.communityPosts.hiddenAt), eq(s.communityPosts.userId, viewer.userId)),
        hiddenUsers.length ? sql`${s.communityPosts.userId} not in (${sql.join(hiddenUsers.map((id) => sql`${id}`), sql`, `)})` : undefined,
      ),
    )
    .orderBy(desc(s.communityPosts.id))
    .limit(Math.min(opts.limit ?? 30, 100));
  const counts = await commentCounts(q, rows.map((r) => r.post.id), hiddenUsers);
  return rows.map(({ post, author }) => ({
    id: post.id,
    kind: post.kind,
    body: post.body,
    createdAt: post.createdAt,
    hidden: !!post.hiddenAt,
    mine: post.userId === viewer.userId,
    author: toAuthor(author),
    comments: counts.get(post.id) ?? 0,
  }));
}

async function commentCounts(q: DB, postIds: number[], hiddenUsers: string[]) {
  if (!postIds.length) return new Map<number, number>();
  const rows = await q
    .select({ postId: s.communityComments.postId, n: count() })
    .from(s.communityComments)
    .where(
      and(
        inArray(s.communityComments.postId, postIds),
        isNull(s.communityComments.hiddenAt),
        hiddenUsers.length ? sql`${s.communityComments.userId} not in (${sql.join(hiddenUsers.map((id) => sql`${id}`), sql`, `)})` : undefined,
      ),
    )
    .groupBy(s.communityComments.postId);
  return new Map(rows.map((r) => [r.postId, Number(r.n)]));
}

export async function postThread(q: DB, viewer: Actor, postId: number): Promise<{ post: PostView & { language: string }; comments: CommentView[] } | null> {
  const hiddenUsers = await blockedIds(q, viewer.userId);
  const mod = isModerator(viewer.role);
  const [row] = await q
    .select({ post: s.communityPosts, author: authorCols })
    .from(s.communityPosts)
    .innerJoin(s.users, eq(s.users.id, s.communityPosts.userId))
    .leftJoin(s.userSettings, eq(s.userSettings.userId, s.users.id))
    .where(eq(s.communityPosts.id, postId))
    .limit(1);
  if (!row) return null;
  const { post } = row;
  const mine = post.userId === viewer.userId;
  if ((post.hiddenAt && !mine && !mod) || (hiddenUsers.includes(post.userId) && !mod)) return null;
  const crow = await q
    .select({ c: s.communityComments, author: authorCols })
    .from(s.communityComments)
    .innerJoin(s.users, eq(s.users.id, s.communityComments.userId))
    .leftJoin(s.userSettings, eq(s.userSettings.userId, s.users.id))
    .where(eq(s.communityComments.postId, postId))
    .orderBy(s.communityComments.id);
  const comments = crow
    .filter(({ c }) => mod || ((!c.hiddenAt || c.userId === viewer.userId) && !hiddenUsers.includes(c.userId)))
    .map(({ c, author }) => ({ id: c.id, body: c.body, correction: c.correction, createdAt: c.createdAt, hidden: !!c.hiddenAt, mine: c.userId === viewer.userId, author: toAuthor(author) }));
  return {
    post: { id: post.id, kind: post.kind, body: post.body, language: post.language, createdAt: post.createdAt, hidden: !!post.hiddenAt, mine, author: toAuthor(row.author), comments: comments.filter((c) => !c.hidden).length },
    comments,
  };
}

/* ───────────────────────── moderation ───────────────────────── */

export type QueueItem = {
  type: TargetType;
  id: number;
  postId: number;
  body: string;
  authorName: string;
  hidden: boolean;
  reports: number;
  reasons: Record<string, number>;
  firstReportedAt: Date;
};

/** Items with unresolved reports, most-reported first. */
export async function moderationQueue(q: DB, actor: Actor): Promise<QueueItem[]> {
  if (!isModerator(actor.role)) throw new CommunityError("forbidden");
  const open = await q.select().from(s.reports).where(isNull(s.reports.resolvedAt)).orderBy(s.reports.createdAt);
  const groups = new Map<string, typeof open>();
  for (const r of open) {
    const k = `${r.targetType}:${r.targetId}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: QueueItem[] = [];
  for (const [k, rs] of groups) {
    const [type, idStr] = k.split(":") as [TargetType, string];
    const id = Number(idStr);
    const table = type === "post" ? s.communityPosts : s.communityComments;
    const [item] = await q
      .select({ body: table.body, hiddenAt: table.hiddenAt, name: s.users.displayName, ...(type === "comment" ? { postId: s.communityComments.postId } : {}) })
      .from(table)
      .innerJoin(s.users, eq(s.users.id, table.userId))
      .where(eq(table.id, id))
      .limit(1);
    if (!item) continue; // deleted by its author; resolved below when a moderator next acts
    const reasons: Record<string, number> = {};
    for (const r of rs) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
    out.push({
      type,
      id,
      postId: type === "post" ? id : Number((item as { postId?: number }).postId),
      body: item.body,
      authorName: item.name,
      hidden: !!item.hiddenAt,
      reports: rs.length,
      reasons,
      firstReportedAt: rs[0].createdAt,
    });
  }
  return out.sort((a, b) => b.reports - a.reports || a.firstReportedAt.getTime() - b.firstReportedAt.getTime());
}

/** A moderator's decision: restore (visible again, reports cleared) or remove (deleted). */
export async function moderate(q: DB, actor: Actor, input: { type: TargetType; id: number; decision: "restore" | "remove" }, now = new Date()) {
  if (!isModerator(actor.role)) throw new CommunityError("forbidden");
  const table = input.type === "post" ? s.communityPosts : s.communityComments;
  if (input.decision === "restore") {
    await q.update(table).set({ hiddenAt: null, reportCount: 0 }).where(eq(table.id, input.id));
  } else {
    await q.delete(table).where(eq(table.id, input.id));
  }
  await q
    .update(s.reports)
    .set({ resolvedAt: now, resolution: input.decision === "restore" ? "restored" : "removed" })
    .where(and(eq(s.reports.targetType, input.type), eq(s.reports.targetId, String(input.id)), isNull(s.reports.resolvedAt)));
}
