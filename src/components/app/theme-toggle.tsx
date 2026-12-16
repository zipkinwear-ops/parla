"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";
const KEY = "parla-theme";
const listeners = new Set<() => void>();

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {}
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "system");
}

const ORDER: Theme[] = ["light", "dark", "system"];

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useI18n();
  const theme = useTheme();
  const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      className={cn("inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition hover:bg-surface-2 hover:text-ink", className)}
      aria-label={`${t.theme.toggle}: ${t.theme[theme]}`}
      title={`${t.theme.toggle}: ${t.theme[theme]}`}
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}
