/**
 * Language-aware answer checking.
 *
 * Levels of match:
 *  - exact:   equal after normalization (case, punctuation, whitespace,
 *             apostrophes, English contractions, US/UK spelling)
 *  - typo:    accepted but flagged — missing diacritics (sí→si, café→cafe,
 *             Straße→Strasse), or a single small edit in a long word
 *  - wrong
 *
 * Short words must match exactly: "is"/"it" or "he"/"she" differ in meaning.
 */
import type { LangCode } from "@/content/types";

export type CheckResult = { correct: boolean; typo: boolean; matched?: string };

const PUNCT = /[.,!?¿¡;:"“”„«»‹›()[\]{}…—–\-/\\*_~`|·،؟؛。，！？、；：‘’「」『』（）《》〈〉]/g;

const EN_CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/\bshan't\b/g, "shall not"],
  [/\blet's\b/g, "let us"],
  [/\bi'm\b/g, "i am"],
  [/\b(he|she|it|that|there|what|who|where|here)'s\b/g, "$1 is"],
  [/n't\b/g, " not"],
  [/'re\b/g, " are"],
  [/'ll\b/g, " will"],
  [/'ve\b/g, " have"],
];

// US ↔ UK spelling pairs, normalized to the US form for comparison.
const UK_US: Record<string, string> = {
  colour: "color", colours: "colors", favourite: "favorite", favourites: "favorites", centre: "center", theatre: "theater",
  metre: "meter", litre: "liter", travelling: "traveling", travelled: "traveled", traveller: "traveler", cancelled: "canceled",
  organise: "organize", organised: "organized", realise: "realize", realised: "realized", apologise: "apologize",
  recognise: "recognize", neighbour: "neighbor", neighbours: "neighbors", behaviour: "behavior", honour: "honor",
  flavour: "flavor", humour: "humor", labour: "labor", grey: "gray", mum: "mom", programme: "program", defence: "defense",
  licence: "license", practise: "practice", jewellery: "jewelry", analyse: "analyze", catalogue: "catalog", dialogue: "dialog",
  cheque: "check", tyre: "tire", aeroplane: "airplane", enrol: "enroll", fulfil: "fulfill", favour: "favor", harbour: "harbor",
};

function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
}

const ARABIC_HARAKAT = /[ً-ْٰـ]/g;

export function normalize(input: string, lang: LangCode): string {
  let s = input.normalize("NFC").trim();
  s = s.replace(/[’‘`´ʼ]/g, "'");
  s = lang === "en" || lang === "es" || lang === "fr" || lang === "de" ? s.toLowerCase() : s.toLocaleLowerCase(lang);
  if (lang === "ru") s = s.replace(/ё/g, "е").replace(/́/g, "");
  if (lang === "ar") {
    s = s.replace(ARABIC_HARAKAT, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة(?=\s|$)/g, "ه");
  }
  s = s.replace(PUNCT, " ");
  if (lang === "en") {
    for (const [re, rep] of EN_CONTRACTIONS) s = s.replace(re, rep);
    s = s
      .split(/\s+/)
      .map((w) => UK_US[w] ?? w)
      .join(" ");
  }
  if (lang === "zh") return s.replace(/\s+/g, "");
  // Remaining apostrophes only matter inside words (French l'eau, English possessives).
  s = s.replace(/(^|\s)'+|'+(\s|$)/g, "$1$2");
  return s.replace(/\s+/g, " ").trim();
}

/** Lenient form: diacritics removed, German ß → ss. Used only to detect "accent typos". */
function lenient(s: string, lang: LangCode): string {
  if (lang === "ar") return s;
  // Chinese: Han characters are compared as-is; pinyin typed without tone marks
  // is accepted as "missing tones" (a typo-level slip, flagged to the learner).
  if (lang === "zh") return /[a-zü]/i.test(s) ? stripDiacritics(s).replace(/ü/g, "v") : s;
  let out = stripDiacritics(s);
  if (lang === "de") out = out.replace(/ß/g, "ss");
  return out;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function smallTypo(given: string, expected: string): boolean {
  const gw = given.split(" ");
  const ew = expected.split(" ");
  if (gw.length !== ew.length) return false;
  let edits = 0;
  for (let i = 0; i < ew.length; i++) {
    if (gw[i] === ew[i]) continue;
    // Only words of 5+ letters may contain a typo; short words carry too much meaning.
    if (ew[i].length < 5) return false;
    // A difference confined to the ending is inflection (works/work, habla/hablo,
    // lerne/lernen), i.e. a grammar error — never forgive it as a typo.
    let p = 0;
    while (p < gw[i].length && p < ew[i].length && gw[i][p] === ew[i][p]) p++;
    if (p >= ew[i].length - 2) return false;
    const d = levenshtein(gw[i], ew[i]);
    if (d > 1) return false;
    edits += d;
  }
  return edits > 0 && edits <= Math.max(1, Math.floor(ew.length / 4));
}

export function checkAnswer(given: string, accepted: string[], lang: LangCode): CheckResult {
  const g = normalize(given, lang);
  if (!g) return { correct: false, typo: false };
  const norm = accepted.map((a) => normalize(a, lang));
  const exact = norm.findIndex((a) => a === g);
  if (exact >= 0) return { correct: true, typo: false, matched: accepted[exact] };
  const gl = lenient(g, lang);
  const accent = norm.findIndex((a) => lenient(a, lang) === gl);
  if (accent >= 0) return { correct: true, typo: true, matched: accepted[accent] };
  if (lang !== "zh") {
    const typo = norm.findIndex((a) => smallTypo(gl, lenient(a, lang)));
    if (typo >= 0) return { correct: true, typo: true, matched: accepted[typo] };
  }
  return { correct: false, typo: false, matched: accepted[0] };
}

export type WordMatch = { word: string; ok: boolean };

/**
 * Compare a speech-recognition transcript with the target sentence using an
 * LCS alignment over words (characters for Chinese). This measures whether the
 * recognizer understood each word — an intelligibility signal, NOT a phoneme-
 * level pronunciation score; the UI states this explicitly.
 */
export function speechMatch(target: string, transcript: string, lang: LangCode): { score: number; words: WordMatch[] } {
  const display = lang === "zh" ? [...target.replace(/\s+/g, "")] : target.trim().split(/\s+/);
  const t = display.map((w) => lenient(normalize(w, lang), lang));
  const normT = lenient(normalize(transcript, lang), lang);
  const h = lang === "zh" ? [...normT] : normT.split(" ").filter(Boolean);
  const dp: number[][] = Array.from({ length: t.length + 1 }, () => new Array(h.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--)
    for (let j = h.length - 1; j >= 0; j--)
      dp[i][j] = t[i] && t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array(t.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < t.length && j < h.length) {
    if (t[i] && t[i] === h[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const scorable = t.filter(Boolean).length || 1;
  const words = display.map((w, k) => ({ word: w, ok: !t[k] || ok[k] }));
  return { score: ok.filter(Boolean).length / scorable, words };
}

export function tokenize(text: string, lang: LangCode, tokens?: string[]): string[] {
  if (tokens?.length) return tokens;
  const cleaned = text
    .replace(/[¿¡]/gu, "")
    .replace(/[.!?。！？…؟]+$/u, "")
    .trim();
  if (lang === "zh") return [...cleaned.replace(/[，,、\s]/g, "")];
  return cleaned.split(/\s+/);
}

export function joinTokens(tokens: string[], lang: LangCode): string {
  return lang === "zh" ? tokens.join("") : tokens.join(" ");
}
