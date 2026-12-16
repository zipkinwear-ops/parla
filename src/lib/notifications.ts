import { getDict } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { ACHIEVEMENTS } from "@/lib/learning/gamification";
import { fmt } from "@/lib/utils";

export const NOTIFICATION_KINDS = [
  "achievement",
  "billing_active",
  "billing_past_due",
  "billing_canceled",
  "billing_cancel_scheduled",
  "password_changed",
  "community_reply",
  "community_hidden",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
export type NotificationData = Record<string, string | number>;

export function isNotificationKind(k: string): k is NotificationKind {
  return (NOTIFICATION_KINDS as readonly string[]).includes(k);
}

/** Only same-origin relative paths may be stored as notification targets. */
export function safeHref(href: string | null | undefined): string | null {
  if (!href || !href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  return href;
}

function formatDate(locale: Locale, iso: string | number | undefined): string {
  if (iso === undefined) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "long" }).format(d);
}

/**
 * Renders a notification in the reader's current UI language from its kind
 * and parameters, so switching language re-renders old notifications too.
 * Returns null for an unknown kind; callers then fall back to the text
 * stored when the notification was created.
 */
export function renderNotification(locale: Locale, kind: string, data: NotificationData | null | undefined): { title: string; body: string } | null {
  if (!isNotificationKind(kind)) return null;
  const t = getDict(locale).notifications.kinds[kind];
  const d = data ?? {};
  const vars: NotificationData = { ...d };
  if (kind === "achievement") {
    const a = ACHIEVEMENTS.find((x) => x.id === d.id);
    if (!a) return null;
    vars.name = `${a.emoji} ${a.title[locale]}`;
    vars.desc = a.desc[locale];
  }
  if (kind === "billing_active") {
    const names = getDict(locale).plans.names as Record<string, string>;
    vars.plan = names[String(d.plan)] ?? String(d.plan ?? "");
  }
  if (kind === "billing_cancel_scheduled") vars.date = formatDate(locale, d.until);
  return { title: fmt(t.title, vars), body: fmt(t.body, vars) };
}
