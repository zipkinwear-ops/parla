import { en, type Dict } from "./en";
import { tr } from "./tr";
import type { Locale } from "./config";

export type { Dict };
const DICTS: Record<Locale, Dict> = { tr, en };

export function getDict(locale: Locale): Dict {
  return DICTS[locale] ?? tr;
}

/** Pick the bilingual content field for the UI locale. */
export function bi<T extends { tr: string; en: string }>(value: T, locale: Locale): string {
  return value[locale] ?? value.tr;
}

/** Look up a dotted path ("errors.rateLimited") inside a dictionary section. */
export function lookup(section: object, path: string | undefined): string | undefined {
  if (!path) return undefined;
  let cur: unknown = section;
  for (const k of path.split(".")) {
    if (cur && typeof cur === "object" && k in cur) cur = (cur as Record<string, unknown>)[k];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}
