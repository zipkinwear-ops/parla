import Link from "next/link";
import { Bell, ChevronDown, Flame, LogOut, Plus, Settings, Zap } from "lucide-react";
import { getDb } from "@/db";
import { LANGUAGES } from "@/content/languages";
import { isLang } from "@/content/types";
import { displayStreak } from "@/lib/learning/gamification";
import { dayKey } from "@/lib/time";
import { requireLearner } from "@/server/current-user";
import { show } from "@/lib/env";
import { dueCount, listEnrollments } from "@/server/services/learning";
import { unreadCount } from "@/server/services/notifications";
import { logoutAction } from "@/server/actions/auth";
import { switchLanguageAction } from "@/server/actions/prefs";
import { getDict } from "@/i18n";
import { fmt } from "@/lib/utils";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "./theme-toggle";
import { BottomNav, SideNav, type NavItem } from "./nav";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await requireLearner();
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const db = await getDb();
  const lang = isLang(user.language) ? user.language : "en";
  const [enrollments, due, unread] = await Promise.all([listEnrollments(db, user.id), dueCount(db, user.id, lang), unreadCount(db, user.id)]);
  const streak = displayStreak(user.stats, dayKey(new Date(), user.settings.timezone));
  const cfg = LANGUAGES[lang];

  const aiShown = show.ai();
  const primary: NavItem[] = [
    { key: "home", href: "/home" },
    { key: "learn", href: "/learn" },
    { key: "review", href: "/review", badge: due },
    aiShown ? { key: "tutor", href: "/tutor" } : { key: "library", href: "/library" },
    { key: "speak", href: "/speak" },
  ];
  // Mobile bottom bar keeps the five learning destinations; settings lives in the header there.
  const more: NavItem[] = [
    { key: "academies", href: "/academies" },
    ...(aiShown ? [{ key: "write", href: "/write" } as NavItem] : []),
    { key: "library", href: "/library" },
    { key: "community", href: "/community" },
    { key: "progress", href: "/progress" },
    ...(show.plans() ? [{ key: "plans", href: "/plans" } as NavItem] : []),
    { key: "settings", href: "/settings" },
  ];
  const sideItems: NavItem[] = [...primary, ...more.filter((m) => !primary.some((p) => p.key === m.key))];

  const langMenu = (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-xl px-2.5 py-2 font-semibold hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="text-xl" aria-hidden>
          {cfg.flag}
        </span>
        <span className="hidden sm:inline">{cfg.name[locale]}</span>
        <ChevronDown size={16} className="text-ink-faint transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="surface-card absolute left-0 z-40 mt-2 w-60 p-2 shadow-lift">
        {enrollments.map((e) =>
          isLang(e.language) ? (
            <form key={e.language} action={switchLanguageAction}>
              <input type="hidden" name="lang" value={e.language} />
              <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-surface-2" aria-current={e.language === lang}>
                <span aria-hidden>{LANGUAGES[e.language].flag}</span>
                <span className="flex-1">{LANGUAGES[e.language].name[locale]}</span>
                {e.language === lang && <span className="text-brand">✓</span>}
              </button>
            </form>
          ) : null,
        )}
        <Link href="/onboarding?add=1" className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand hover:bg-surface-2">
          <Plus size={16} aria-hidden /> {t.nav.addLanguage}
        </Link>
      </div>
    </details>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        {t.nav.skipToContent}
      </a>
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <Logo href="/home" className="mb-6 px-2" />
        <SideNav items={sideItems} />
        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-ink-soft hover:bg-surface-2 hover:text-ink">
              <LogOut size={20} aria-hidden /> {t.common.signOut}
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-bg/85 px-4 py-2.5 backdrop-blur sm:px-6">
          <Logo href="/home" compact className="lg:hidden" />
          {langMenu}
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <span
              className="flex items-center gap-1 rounded-xl px-2 py-1.5 font-bold text-coral-600 dark:text-coral-300"
              title={t.home.streak}
              aria-label={`${t.home.streak}: ${streak.streak}`}
            >
              <Flame size={20} className={streak.activeToday ? "fill-coral-400" : ""} aria-hidden /> {streak.streak}
            </span>
            <span className="flex items-center gap-1 rounded-xl px-2 py-1.5 font-bold text-sun-600 dark:text-sun-300" aria-label={`XP: ${user.stats.totalXp}`}>
              <Zap size={20} className="fill-sun-300" aria-hidden /> {user.stats.totalXp}
            </span>
            <Link
              href="/notifications"
              className="relative inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-surface-2"
              aria-label={unread ? fmt(t.notifications.bellUnread, { n: unread }) : t.notifications.bell}
              data-testid="notification-bell"
            >
              <Bell size={19} aria-hidden />
              {unread > 0 && (
                <span className="absolute right-1 top-1 min-w-4 rounded-full bg-coral-500 px-1 text-center text-[10px] font-bold leading-4 text-white" aria-hidden>
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            {/* On a phone the header keeps only what fits; theme and sign-out live in Settings there. */}
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <Link href="/settings" className="inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-surface-2 lg:hidden" aria-label={t.nav.settings}>
              <Settings size={19} aria-hidden />
            </Link>
            <form action={logoutAction} className="hidden sm:block lg:hidden">
              <button type="submit" className="inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-surface-2" aria-label={t.common.signOut}>
                <LogOut size={19} />
              </button>
            </form>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
          {children}
        </main>
      </div>
      <BottomNav items={primary} />
    </div>
  );
}
