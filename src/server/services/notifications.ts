import "server-only";
import { and, count, desc, eq, isNull, lt, sql } from "drizzle-orm";
import { schema as s, type DB } from "@/db";
import type { Locale } from "@/i18n/config";
import { renderNotification, safeHref, type NotificationData, type NotificationKind } from "@/lib/notifications";

/** Notifications older than this are deleted; the list also keeps at most MAX_KEPT rows per user. */
export const RETENTION_DAYS = 180;
const MAX_KEPT = 200;
const DEFAULT_HREF: Record<NotificationKind, string> = {
  achievement: "/progress#achievements",
  billing_active: "/plans",
  billing_past_due: "/plans",
  billing_canceled: "/plans",
  billing_cancel_scheduled: "/plans",
  password_changed: "/settings",
  community_reply: "/community",
  community_hidden: "/community",
};

async function localeOf(q: DB, userId: string): Promise<Locale> {
  const [row] = await q.select({ l: s.userSettings.uiLocale }).from(s.userSettings).where(eq(s.userSettings.userId, userId)).limit(1);
  return row?.l === "en" ? "en" : "tr";
}

/**
 * Records an in-app notification for a real event. The text is rendered once
 * in the user's language for the data export; the list re-renders it from
 * kind + data in whatever language the reader uses at the time.
 */
export async function notify(q: DB, userId: string, n: { kind: NotificationKind; data?: NotificationData; href?: string }, now = new Date()) {
  const rendered = renderNotification(await localeOf(q, userId), n.kind, n.data);
  if (!rendered) return;
  await q.insert(s.notifications).values({
    userId,
    kind: n.kind,
    title: rendered.title,
    body: rendered.body,
    href: safeHref(n.href ?? DEFAULT_HREF[n.kind]),
    data: n.data ?? null,
    createdAt: now,
  });
  await prune(q, userId, now);
}

async function prune(q: DB, userId: string, now: Date) {
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000);
  await q.delete(s.notifications).where(and(eq(s.notifications.userId, userId), lt(s.notifications.createdAt, cutoff)));
  const keep = q.select({ id: s.notifications.id }).from(s.notifications).where(eq(s.notifications.userId, userId)).orderBy(desc(s.notifications.id)).limit(MAX_KEPT);
  await q.delete(s.notifications).where(and(eq(s.notifications.userId, userId), sql`${s.notifications.id} not in (${keep})`));
}

export async function unreadCount(q: DB, userId: string): Promise<number> {
  const [row] = await q
    .select({ n: count() })
    .from(s.notifications)
    .where(and(eq(s.notifications.userId, userId), isNull(s.notifications.readAt)));
  return Number(row?.n ?? 0);
}

export type NotificationView = { id: number; kind: string; title: string; body: string; href: string | null; read: boolean; createdAt: Date };

export async function listNotifications(q: DB, userId: string, locale: Locale, limit = 50): Promise<NotificationView[]> {
  const rows = await q.select().from(s.notifications).where(eq(s.notifications.userId, userId)).orderBy(desc(s.notifications.id)).limit(limit);
  return rows.map((r) => {
    const text = renderNotification(locale, r.kind, r.data) ?? { title: r.title, body: r.body };
    return { id: r.id, kind: r.kind, ...text, href: safeHref(r.href), read: !!r.readAt, createdAt: r.createdAt };
  });
}

/** Marks one of the user's notifications read and returns where it points. */
export async function markRead(q: DB, userId: string, id: number, now = new Date()): Promise<string | null> {
  const [row] = await q
    .update(s.notifications)
    .set({ readAt: sql`coalesce(${s.notifications.readAt}, ${now.toISOString()}::timestamptz)` })
    .where(and(eq(s.notifications.id, id), eq(s.notifications.userId, userId)))
    .returning({ href: s.notifications.href });
  return row ? safeHref(row.href) : null;
}

export async function markAllRead(q: DB, userId: string, now = new Date()) {
  await q
    .update(s.notifications)
    .set({ readAt: now })
    .where(and(eq(s.notifications.userId, userId), isNull(s.notifications.readAt)));
}
