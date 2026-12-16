import type { Metadata } from "next";
import { Bell, CheckCheck } from "lucide-react";
import { getDb } from "@/db";
import { getDict } from "@/i18n";
import { fmt, cn } from "@/lib/utils";
import { requireLearner } from "@/server/current-user";
import { listNotifications } from "@/server/services/notifications";
import { markAllReadAction, openNotificationAction } from "@/server/actions/notifications";
import { PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Bildirimler · Notifications" };

export default async function NotificationsPage() {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const N = getDict(locale).notifications;
  const items = await listNotifications(await getDb(), user.id, locale);
  const unread = items.filter((n) => !n.read).length;
  const when = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: user.settings.timezone });

  return (
    <div>
      <PageHeader
        title={N.title}
        subtitle={N.subtitle}
        icon={<Bell className="mt-1.5 text-brand" aria-hidden />}
        action={
          unread > 0 && (
            <form action={markAllReadAction}>
              <Button type="submit" variant="secondary" size="sm">
                <CheckCheck size={16} aria-hidden /> {N.markAllRead}
              </Button>
            </form>
          )
        }
      />
      {items.length === 0 ? (
        <EmptyState title={N.empty} body={N.emptyHint} />
      ) : (
        <>
          {unread > 0 && (
            <p className="mb-3 text-sm font-semibold text-ink-soft" data-testid="unread-count">
              {fmt(N.unreadCount, { n: unread })}
            </p>
          )}
          <ul className="space-y-2" data-testid="notifications">
            {items.map((n) => (
              <li key={n.id}>
                <form action={openNotificationAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <button
                    type="submit"
                    className={cn(
                      "surface-card flex w-full items-start gap-3 p-4 text-left transition hover:shadow-lift",
                      !n.read && "border-brand/40 bg-brand-soft/40",
                    )}
                    data-kind={n.kind}
                    data-read={n.read ? "1" : "0"}
                  >
                    <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-coral-500")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{n.title}</span>
                      <span className="mt-0.5 block text-ink-soft">{n.body}</span>
                      <span className="mt-1 block text-xs text-ink-faint">
                        <time dateTime={n.createdAt.toISOString()}>{when.format(n.createdAt)}</time>
                        {!n.read && <span className="sr-only"> · {N.unread}</span>}
                      </span>
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-xs text-ink-faint">{N.retention}</p>
        </>
      )}
    </div>
  );
}
