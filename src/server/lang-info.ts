import "server-only";
import { LANGUAGES } from "@/content/languages";
import { getGrammar } from "@/content/registry";
import type { LangCode } from "@/content/types";
import type { Locale } from "@/i18n/config";
import type { Exercise } from "@/lib/learning/exercises";
import type { GrammarCard, LangInfo } from "@/components/lesson/views";

export function langInfo(lang: LangCode, variant: string | null | undefined, locale: Locale): LangInfo {
  const cfg = LANGUAGES[lang];
  const v = cfg.variants.find((x) => x.id === variant) ?? cfg.variants.find((x) => x.id === cfg.defaultVariant) ?? cfg.variants[0];
  return { code: lang, tts: v.tts, dir: cfg.dir, name: cfg.name[locale] };
}

/** Grammar explanations needed by the exercises (only those, to keep the payload small). */
export function grammarCards(exercises: Exercise[]): Record<string, GrammarCard> {
  const out: Record<string, GrammarCard> = {};
  for (const ex of exercises) {
    if (ex.type !== "grammar_intro") continue;
    const g = getGrammar(ex.grammarId);
    if (g) out[g.id] = { id: g.id, title: g.title, summary: g.summary, explanation: g.explanation, table: g.table, examples: g.examples, turkishMistakes: g.turkishMistakes };
  }
  return out;
}

export function newSeed() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}
