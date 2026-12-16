/** Compact authoring helpers. Output is validated by the zod schemas in types.ts. */
import type { LangCode } from "./types";

type VocabExtra = {
  rom?: string;
  gender?: "m" | "f" | "n";
  coll?: string[];
  rel?: string[];
  alt?: string[];
  tags?: string[];
};

/** v(slug, term, ipa, pos, tr, def, example, exampleTr, extra?) */
export function vocabMaker(lang: LangCode) {
  return (
    slug: string,
    term: string,
    ipa: string,
    pos: "noun" | "verb" | "adj" | "adv" | "phrase" | "pron" | "prep" | "conj" | "num" | "det" | "interj" | "letter",
    tr: string,
    def: string,
    example: string,
    exampleTr: string,
    extra: VocabExtra = {},
  ) => ({
    id: `${lang}.v.${slug}`,
    term,
    ...(ipa ? { ipa } : {}),
    pos,
    tr,
    ...(def ? { def } : {}),
    example,
    exampleTr,
    ...(extra.rom ? { romanization: extra.rom } : {}),
    ...(extra.gender ? { gender: extra.gender } : {}),
    ...(extra.coll ? { collocations: extra.coll } : {}),
    ...(extra.rel ? { related: extra.rel } : {}),
    ...(extra.alt ? { alt: extra.alt } : {}),
    ...(extra.tags ? { tags: extra.tags } : {}),
  });
}

/** s(id, text, tr, tag?, alt?, tokens?) */
export function sentenceMaker(lang: LangCode, unit: string) {
  return (n: number, text: string, tr: string, tag?: string, alt?: string[], extra: { tokens?: string[]; rom?: string } = {}) => ({
    id: `${lang}.s.${unit}.${n}`,
    text,
    tr,
    ...(tag ? { tag } : {}),
    ...(alt ? { alt } : {}),
    ...(extra.tokens ? { tokens: extra.tokens } : {}),
    ...(extra.rom ? { romanization: extra.rom } : {}),
  });
}

/** drills(prefix, tag, rows) — row: [prompt, options, answer, whyTr, translationTr?] */
export function drills(prefix: string, tag: string, rows: [string, string[], string, string, string?][]) {
  return rows.map(([prompt, options, answer, why, tr], i) => ({
    id: `${prefix}-${i + 1}`,
    prompt,
    options,
    answer,
    why,
    tag,
    ...(tr ? { tr } : {}),
  }));
}
