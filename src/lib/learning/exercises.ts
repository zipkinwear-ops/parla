/**
 * Deterministic exercise generation. Given (lessonId, seed) the same exercise
 * list is produced on client and server, so the server can re-grade every
 * submitted answer against authored content instead of trusting the client.
 */
import { allVocab, getGrammar, getLesson, getSentence, getUnit, getVocab, romanizationOf } from "@/content/registry";
import type { GrammarDrill, LangCode, Level, SentencePair, VocabItem } from "@/content/types";
import { checkAnswer, joinTokens, speechMatch, tokenize } from "./answer-check";
import type { Skill } from "./learner-model";
import { seededRandom, shuffle } from "@/lib/utils";

type Base = { id: string; ref: string; skill: Skill; level: Level; tag?: string };

export type Exercise =
  | (Base & { type: "intro"; vocab: VocabItem })
  | (Base & { type: "grammar_intro"; grammarId: string })
  | (Base & {
      type: "choice";
      mode: "meaning" | "reverse" | "listen" | "fill" | "letter";
      prompt: string;
      promptLang: LangCode | "tr";
      promptRom?: string;
      audio?: string;
      options: { text: string; lang: LangCode | "tr"; rom?: string }[];
      answer: number;
      why?: string;
      translation?: string;
    })
  | (Base & { type: "build"; promptTr: string; tiles: string[]; accepted: string[]; lang: LangCode; audio: string })
  | (Base & { type: "type"; mode: "translate" | "dictation" | "recall"; promptTr: string; hint?: string; accepted: string[]; lang: LangCode; audio?: string })
  | (Base & { type: "match"; pairs: { left: string; right: string }[]; lang: LangCode })
  | (Base & { type: "speak"; text: string; tr: string; lang: LangCode });

export const UNGRADED = new Set(["intro", "grammar_intro"]);

export type SubmittedAnswer = { id: string; value?: string | number | null; ms?: number; mistakes?: number; transcript?: string; skipped?: boolean };
export type GradedAnswer = { exercise: Exercise; correct: boolean; typo: boolean; given: string; ms: number; skipped: boolean };

const langOfId = (id: string) => id.slice(0, 2) as LangCode;

// ── Builders for single items ──

function distractorsFor(item: VocabItem, rand: () => number, n: number, field: "tr" | "term"): string[] {
  const pool = allVocab(item.lang).filter((v) => v.id !== item.id && v.pos === item.pos && v[field] !== item[field]);
  const near = pool.filter((v) => v.unitId === item.unitId);
  const picked = shuffle(near, rand).slice(0, n).map((v) => v[field]);
  if (picked.length < n) {
    const more = shuffle(pool.filter((v) => !picked.includes(v[field])), rand).map((v) => v[field]);
    for (const m of more) {
      if (picked.length >= n) break;
      if (!picked.includes(m)) picked.push(m);
    }
  }
  if (picked.length < n) {
    const any = shuffle(allVocab(item.lang).filter((v) => v.id !== item.id && v[field] !== item[field]), rand).map((v) => v[field]);
    for (const m of any) {
      if (picked.length >= n) break;
      if (!picked.includes(m)) picked.push(m);
    }
  }
  return picked;
}

/** Romanization (pinyin, transliteration) for target-language words in non-Latin scripts. */
function romOf(lang: LangCode | "tr", text: string): string | undefined {
  if (lang === "tr" || !NON_LATIN.has(lang)) return undefined;
  return romanizationOf(lang, text);
}
const NON_LATIN = new Set<string>(["zh", "ar", "ru"]);

function choiceFrom(correct: string, wrong: string[], rand: () => number, lang: LangCode | "tr") {
  const options = shuffle([correct, ...wrong], rand);
  return {
    options: options.map((text) => {
      const rom = romOf(lang, text);
      return rom ? { text, lang, rom } : { text, lang };
    }),
    answer: options.indexOf(correct),
  };
}

export function vocabIntro(v: VocabItem): Exercise {
  return { id: `intro:${v.id}`, type: "intro", ref: `v:${v.id}`, skill: "vocabulary", level: v.level, vocab: v };
}

export function vocabMeaning(v: VocabItem, rand: () => number): Exercise {
  const letter = v.pos === "letter";
  return {
    id: `meaning:${v.id}`,
    type: "choice",
    mode: letter ? "letter" : "meaning",
    ref: `v:${v.id}`,
    skill: letter ? "reading" : "vocabulary",
    level: v.level,
    prompt: v.term,
    promptLang: v.lang,
    ...(v.romanization ? { promptRom: v.romanization } : {}),
    audio: v.term,
    ...choiceFrom(v.tr, distractorsFor(v, rand, 3, "tr"), rand, "tr"),
  };
}

export function vocabReverse(v: VocabItem, rand: () => number): Exercise {
  return {
    id: `reverse:${v.id}`,
    type: "choice",
    mode: "reverse",
    ref: `v:${v.id}`,
    skill: "vocabulary",
    level: v.level,
    prompt: v.tr,
    promptLang: "tr",
    ...choiceFrom(v.term, distractorsFor(v, rand, 3, "term"), rand, v.lang),
  };
}

export function vocabListen(v: VocabItem, rand: () => number): Exercise {
  return {
    id: `listen:${v.id}`,
    type: "choice",
    mode: "listen",
    ref: `v:${v.id}`,
    skill: "listening",
    level: v.level,
    prompt: "",
    promptLang: v.lang,
    audio: v.term,
    ...choiceFrom(v.term, distractorsFor(v, rand, 3, "term"), rand, v.lang),
  };
}

export function vocabRecall(v: VocabItem): Exercise {
  return {
    id: `recall:${v.id}`,
    type: "type",
    mode: "recall",
    ref: `v:${v.id}`,
    skill: "vocabulary",
    level: v.level,
    promptTr: v.tr,
    hint: v.romanization ?? (v.term.length > 3 ? `${[...v.term][0]}…` : undefined),
    accepted: [v.term, ...(v.alt ?? [])],
    lang: v.lang,
  };
}

function sentenceTiles(s: SentencePair, rand: () => number, others: SentencePair[]): string[] {
  const answer = tokenize(s.text, s.lang, s.tokens);
  const answerSet = new Set(answer.map((t) => t.toLowerCase()));
  const extra = shuffle(
    others.filter((o) => o.id !== s.id).flatMap((o) => tokenize(o.text, o.lang, o.tokens)),
    rand,
  ).filter((t) => !answerSet.has(t.toLowerCase()));
  const distractors = [...new Set(extra)].slice(0, Math.min(3, Math.max(2, Math.floor(answer.length / 2))));
  return shuffle([...answer, ...distractors], rand);
}

export function sentenceBuild(s: SentencePair, rand: () => number, others: SentencePair[]): Exercise {
  return {
    id: `build:${s.id}`,
    type: "build",
    ref: `s:${s.id}`,
    skill: "grammar",
    level: s.level,
    tag: s.tag,
    promptTr: s.tr,
    tiles: sentenceTiles(s, rand, others),
    accepted: [s.text, ...(s.alt ?? [])],
    lang: s.lang,
    audio: s.text,
  };
}

export function sentenceTranslate(s: SentencePair): Exercise {
  return {
    id: `translate:${s.id}`,
    type: "type",
    mode: "translate",
    ref: `s:${s.id}`,
    skill: "writing",
    level: s.level,
    tag: s.tag,
    promptTr: s.tr,
    accepted: [s.text, ...(s.alt ?? [])],
    lang: s.lang,
  };
}

export function sentenceDictation(s: SentencePair): Exercise {
  return {
    id: `dictation:${s.id}`,
    type: "type",
    mode: "dictation",
    ref: `s:${s.id}`,
    skill: "listening",
    level: s.level,
    tag: s.tag,
    promptTr: "",
    accepted: [s.text, ...(s.alt ?? [])],
    lang: s.lang,
    audio: s.text,
  };
}

export function sentenceListenMeaning(s: SentencePair, rand: () => number, others: SentencePair[]): Exercise {
  const wrong = shuffle(others.filter((o) => o.id !== s.id && o.tr !== s.tr), rand)
    .slice(0, 3)
    .map((o) => o.tr);
  return {
    id: `listenmeaning:${s.id}`,
    type: "choice",
    mode: "listen",
    ref: `s:${s.id}`,
    skill: "listening",
    level: s.level,
    tag: s.tag,
    prompt: "",
    promptLang: s.lang,
    audio: s.text,
    ...choiceFrom(s.tr, wrong, rand, "tr"),
  };
}

export function sentenceSpeak(s: SentencePair): Exercise {
  return { id: `speak:${s.id}`, type: "speak", ref: `s:${s.id}`, skill: "speaking", level: s.level, text: s.text, tr: s.tr, lang: s.lang };
}

export function drillChoice(d: GrammarDrill, grammarId: string, level: Level, lang: LangCode, rand: () => number): Exercise {
  const options = shuffle(d.options, rand);
  return {
    id: `drill:${d.id}`,
    type: "choice",
    mode: "fill",
    ref: `d:${grammarId}#${d.id}`,
    skill: "grammar",
    level,
    tag: d.tag,
    prompt: d.prompt,
    promptLang: lang,
    options: options.map((text) => ({ text, lang })),
    answer: options.indexOf(d.answer),
    why: d.why,
    translation: d.tr,
  };
}

export function matchPairs(items: VocabItem[], idSuffix: string): Exercise {
  return {
    id: `match:${idSuffix}`,
    type: "match",
    ref: `m:${idSuffix}`,
    skill: "vocabulary",
    level: items[0].level,
    pairs: items.map((v) => ({ left: v.term, right: v.tr })),
    lang: items[0].lang,
  };
}

// ── Lesson plans ──

export function buildLessonExercises(lessonId: string, seed: string): Exercise[] {
  const lesson = getLesson(lessonId);
  if (!lesson) throw new Error(`Unknown lesson ${lessonId}`);
  const unit = getUnit(lesson.unitId)!;
  const rand = seededRandom(`${lessonId}|${seed}`);
  const vocab = lesson.vocabIds.map((id) => getVocab(id)!).filter(Boolean);
  const sentences = lesson.sentenceIds.map((id) => getSentence(id)!).filter(Boolean);
  const allSentences = unit.sentences;
  const out: Exercise[] = [];

  switch (lesson.kind) {
    case "words":
    case "script": {
      vocab.forEach((v, i) => {
        out.push(vocabIntro(v));
        out.push(vocabMeaning(v, rand));
        if (i > 0) {
          const prev = vocab[i - 1];
          out.push(lesson.kind === "script" ? vocabReverse(prev, rand) : rand() < 0.5 ? vocabListen(prev, rand) : vocabReverse(prev, rand));
        }
      });
      if (vocab.length >= 4) out.push(matchPairs(shuffle(vocab, rand).slice(0, 5), lessonId));
      if (lesson.kind === "words") {
        for (const v of shuffle(vocab, rand).slice(0, 2)) out.push(vocabRecall(v));
      } else {
        for (const v of shuffle(vocab, rand).slice(0, 2)) out.push(vocabListen(v, rand));
      }
      break;
    }
    case "grammar": {
      const g = getGrammar(lesson.grammarId!)!;
      out.push({ id: `gintro:${g.id}`, type: "grammar_intro", ref: `g:${g.id}`, skill: "grammar", level: g.level, grammarId: g.id });
      for (const d of shuffle(g.drills, rand).slice(0, 8)) out.push(drillChoice(d, g.id, g.level, g.lang, rand));
      for (const s of shuffle(sentences, rand).slice(0, 2)) out.push(sentenceBuild(s, rand, allSentences));
      break;
    }
    case "sentences": {
      const ss = shuffle(sentences, rand).slice(0, 9);
      ss.forEach((s, i) => out.push(i % 3 === 2 ? sentenceTranslate(s) : sentenceBuild(s, rand, allSentences)));
      break;
    }
    case "listening": {
      const ss = shuffle(sentences, rand).slice(0, 9);
      ss.forEach((s, i) => out.push(i % 3 === 0 ? sentenceListenMeaning(s, rand, allSentences) : i % 3 === 1 ? sentenceDictation(s) : sentenceSpeak(s)));
      break;
    }
    case "checkpoint": {
      const vv = shuffle(vocab, rand);
      if (unit.script) {
        for (const v of vv.slice(0, 6)) out.push(vocabMeaning(v, rand));
        for (const v of vv.slice(6, 10)) out.push(vocabListen(v, rand));
        if (vv.length >= 4) out.push(matchPairs(vv.slice(0, 5), lessonId));
        break;
      }
      for (const v of vv.slice(0, 4)) out.push(vocabRecall(v));
      for (const v of vv.slice(4, 6)) out.push(vocabListen(v, rand));
      const ss = shuffle(sentences, rand);
      for (const s of ss.slice(0, 3)) out.push(sentenceBuild(s, rand, allSentences));
      if (ss[3]) out.push(sentenceTranslate(ss[3]));
      if (ss[4]) out.push(sentenceDictation(ss[4]));
      if (ss[5]) out.push(sentenceSpeak(ss[5]));
      for (const gid of unit.grammar) {
        const g = getGrammar(gid);
        if (g) for (const d of shuffle(g.drills, rand).slice(0, 2)) out.push(drillChoice(d, g.id, g.level, g.lang, rand));
      }
      if (vv.length >= 4) out.push(matchPairs(vv.slice(-4), lessonId));
      break;
    }
  }
  return out;
}

// ── Grading ──

export function gradeOne(ex: Exercise, ans: SubmittedAnswer | undefined): GradedAnswer | null {
  if (UNGRADED.has(ex.type)) return null;
  const ms = Math.max(0, Math.min(600_000, Math.round(ans?.ms ?? 0)));
  if (!ans || ans.skipped) return { exercise: ex, correct: false, typo: false, given: "", ms, skipped: true };
  switch (ex.type) {
    case "choice": {
      const idx = typeof ans.value === "number" ? ans.value : Number(ans.value);
      return { exercise: ex, correct: idx === ex.answer, typo: false, given: ex.options[idx]?.text ?? "", ms, skipped: false };
    }
    case "build":
    case "type": {
      const given = String(ans.value ?? "").slice(0, 500);
      const r = checkAnswer(given, ex.accepted, ex.lang);
      return { exercise: ex, correct: r.correct, typo: r.typo, given, ms, skipped: false };
    }
    case "match": {
      const mistakes = Math.max(0, Math.round(Number(ans.mistakes ?? 0)));
      return { exercise: ex, correct: mistakes <= 1, typo: mistakes === 1, given: `${mistakes} mistakes`, ms, skipped: false };
    }
    case "speak": {
      const transcript = String(ans.transcript ?? "").slice(0, 500);
      const r = speechMatch(ex.text, transcript, ex.lang);
      return { exercise: ex, correct: r.score >= 0.7, typo: r.score < 1, given: transcript, ms, skipped: false };
    }
    default:
      return null;
  }
}

export function gradeAll(exercises: Exercise[], answers: SubmittedAnswer[]): GradedAnswer[] {
  const byId = new Map(answers.map((a) => [a.id, a]));
  return exercises.map((e) => gradeOne(e, byId.get(e.id))).filter((g): g is GradedAnswer => g !== null);
}

/** Productive exercises (recall/typing/building) count as stronger memory evidence. */
export function isProductive(ex: Exercise): boolean {
  return ex.type === "type" || ex.type === "build" || ex.type === "speak";
}

export { langOfId };
export { joinTokens };
