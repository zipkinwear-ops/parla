"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, Gem, GraduationCap, Library, Home, Map, MessageCircle, Mic, PenLine, Repeat, Settings, Trophy, User, Users, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type NavKey = "home" | "learn" | "review" | "tutor" | "speak" | "write" | "practice" | "progress" | "achievements" | "profile" | "settings" | "plans" | "library" | "community" | "academies";
const ICONS: Record<NavKey, LucideIcon> = { home: Home, learn: Map, review: Repeat, tutor: MessageCircle, speak: Mic, write: PenLine, practice: BookOpenCheck, progress: Trophy, achievements: Trophy, profile: User, settings: Settings, plans: Gem, library: Library, community: Users, academies: GraduationCap };
export type NavItem = { key: NavKey; href: string; badge?: number };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SideNav({ items }: { items: NavItem[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t.nav.main} className="space-y-1">
      {items.map((it) => {
        const Icon = ICONS[it.key];
        const active = isActive(pathname, it.href);
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition",
              active ? "bg-brand-soft text-brand" : "text-ink-soft hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon size={21} aria-hidden />
            <span className="flex-1">{t.nav[it.key]}</span>
            {!!it.badge && <span className="rounded-full bg-coral-500 px-2 py-0.5 text-xs font-bold text-white">{it.badge > 99 ? "99+" : it.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t.nav.main} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto flex max-w-lg justify-around">
        {items.map((it) => {
          const Icon = ICONS[it.key];
          const active = isActive(pathname, it.href);
          return (
            <li key={it.key} className="flex-1">
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", active ? "text-brand" : "text-ink-soft")}
              >
                <Icon size={22} aria-hidden />
                {t.nav[it.key]}
                {!!it.badge && <span className="absolute right-[calc(50%-20px)] top-1 h-2.5 w-2.5 rounded-full bg-coral-500" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
