export const LOCALES = ["tr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "tr";
export const LOCALE_COOKIE = "parla_locale";

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function pickLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const langs = acceptLanguage.split(",").map((p) => p.split(";")[0].trim().toLowerCase());
  for (const l of langs) {
    if (l.startsWith("tr")) return "tr";
    if (l.startsWith("en")) return "en";
  }
  return "en";
}
