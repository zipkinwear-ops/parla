import { setLocaleAction } from "@/server/actions/auth";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Server-rendered TR/EN switch; works without JavaScript. */
export function LocaleSwitch({ locale, className }: { locale: Locale; className?: string }) {
  return (
    <form action={setLocaleAction} className={cn("inline-flex rounded-xl border border-line bg-surface p-0.5 text-xs font-bold", className)}>
      {(["tr", "en"] as const).map((l) => (
        <button
          key={l}
          type="submit"
          name="locale"
          value={l}
          aria-pressed={l === locale}
          className={cn("rounded-lg px-2.5 py-1.5 uppercase transition", l === locale ? "bg-brand text-brand-ink" : "text-ink-soft hover:text-ink")}
        >
          {l}
        </button>
      ))}
    </form>
  );
}
