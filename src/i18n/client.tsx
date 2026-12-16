"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { Dict } from "./en";
import type { Locale } from "./config";

type I18n = { locale: Locale; t: Dict };
const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: ReactNode }) {
  useEffect(() => {
    // The root <html> is prerendered with the default locale; correct it for assistive tech.
    if (document.documentElement.lang !== locale) document.documentElement.lang = locale;
  }, [locale]);
  return <Ctx value={{ locale, t: dict }}>{children}</Ctx>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside I18nProvider");
  return v;
}
