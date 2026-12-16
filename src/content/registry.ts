/**
 * Content registry: validates every course at load time (zod) and derives the
 * lesson plan for each unit. Invalid content fails loudly in tests/CI instead
 * of reaching learners.
 */
import {
  grammarSchema,
  levelIndex,
  listeningSchema,
  placementItemSchema,
  readingSchema,
  unitSchema,
  writingPromptSchema,
  type Bilingual,
  type GrammarTopic,
  type LangCode,
  type Lesson,
  type Level,
  type ListeningItem,
  type PlacementItem,
  type ReadingText,
  type SentencePair,
  type Unit,
  type UnitInput,
  type VocabItem,
  type WritingPrompt,
} from "./types";
import { z } from "zod";
import { enCourse } from "./en";
import { esCourse } from "./es";
import { deCourse } from "./de";
import { frCourse } from "./fr";
import { ruCourse } from "./ru";
import { arCourse } from "./ar";
import { zhCourse } from "./zh";

export type PronunciationSet = {
  id: string;
  title: Bilingual;
  focus: string;
  tag: string;
  tipTr: string;
  pairs: [string, string][];
  sentences: string[];
};

export type CourseInput = {
  lang: LangCode;
  units: UnitInput[];
  grammar: z.input<typeof grammarSchema>[];
  readings?: z.input<typeof readingSchema>[];
  listening?: z.input<typeof listeningSchema>[];
  placement?: z.input<typeof placementItemSchema>[];
  pronunciation?: PronunciationSet[];
  writing?: z.input<typeof writingPromptSchema>[];
};

export type Course = {
  lang: LangCode;
  units: Unit[];
  grammar: GrammarTopic[];
  readings: ReadingText[];
  listening: ListeningItem[];
  placement: PlacementItem[];
  pronunciation: PronunciationSet[];
  writing: WritingPrompt[];
};

const INPUTS: Record<LangCode, CourseInput> = {
  en: enCourse,
  es: esCourse,
  de: deCourse,
  fr: frCourse,
  ru: ruCourse,
  ar: arCourse,
  zh: zhCourse,
};

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

const T = {
  words: (n: number): Bilingual => ({ tr: `Kelimeler ${n}`, en: `Words ${n}` }),
  wordsObj: (goal: Bilingual): Bilingual => ({ tr: `Yeni kelimeleri tanı ve hatırla — ${goal.tr}`, en: `Recognise and recall new words — ${goal.en}` }),
  sentences: { tr: "Cümle kur", en: "Build sentences" },
  sentencesObj: { tr: "Kelimeleri anlamlı cümlelerde kullan", en: "Use the words in meaningful sentences" },
  listen: { tr: "Dinle ve konuş", en: "Listen & speak" },
  listenObj: { tr: "Duyduğunu anla, yazıya dök ve sesli tekrar et", en: "Understand, transcribe and say it out loud" },
  checkpoint: { tr: "Ünite değerlendirmesi", en: "Unit checkpoint" },
  checkpointObj: { tr: "Ünitenin tüm becerilerini karışık soru tipleriyle göster", en: "Show every skill from the unit in mixed tasks" },
  script: (n: number): Bilingual => ({ tr: `Harfler ve sesler ${n}`, en: `Letters & sounds ${n}` }),
  scriptObj: { tr: "Harfleri sesleriyle eşleştir", en: "Match letters to their sounds" },
};

function buildLessons(unit: Omit<Unit, "lessons">, grammarById: Map<string, GrammarTopic>): Lesson[] {
  const lessons: Lesson[] = [];
  const base = { unitId: unit.id, lang: unit.lang, level: unit.level };
  const push = (l: Omit<Lesson, "id" | "index" | "unitId" | "lang" | "level">) =>
    lessons.push({ ...base, ...l, index: lessons.length, id: `${unit.id}.l${lessons.length + 1}` });

  if (unit.script) {
    chunk(unit.vocab, 6).forEach((c, i) =>
      push({ kind: "script", title: T.script(i + 1), objective: T.scriptObj, vocabIds: c.map((v) => v.id), sentenceIds: [] }),
    );
  } else {
    const chunks = chunk(unit.vocab, unit.vocab.length > 8 ? Math.ceil(unit.vocab.length / 2) : unit.vocab.length);
    chunks.forEach((c, i) => push({ kind: "words", title: T.words(i + 1), objective: T.wordsObj(unit.goal), vocabIds: c.map((v) => v.id), sentenceIds: [] }));
    for (const gid of unit.grammar) {
      const g = grammarById.get(gid);
      if (!g) throw new Error(`Unit ${unit.id} references unknown grammar topic ${gid}`);
      push({
        kind: "grammar",
        title: g.title,
        objective: g.summary,
        vocabIds: [],
        sentenceIds: unit.sentences.filter((s) => s.tag === g.tag).map((s) => s.id),
        grammarId: g.id,
      });
    }
    if (unit.sentences.length >= 4) {
      push({ kind: "sentences", title: T.sentences, objective: T.sentencesObj, vocabIds: [], sentenceIds: unit.sentences.map((s) => s.id) });
      push({ kind: "listening", title: T.listen, objective: T.listenObj, vocabIds: [], sentenceIds: unit.sentences.map((s) => s.id) });
    }
  }
  push({
    kind: "checkpoint",
    title: T.checkpoint,
    objective: T.checkpointObj,
    vocabIds: unit.vocab.map((v) => v.id),
    sentenceIds: unit.sentences.map((s) => s.id),
    grammarId: unit.grammar[0],
  });
  return lessons;
}

function buildCourse(input: CourseInput): Course {
  const lang = input.lang;
  const grammar: GrammarTopic[] = input.grammar.map((g) => ({ ...grammarSchema.parse(g), lang }));
  const grammarById = new Map(grammar.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const units: Unit[] = input.units.map((raw, index) => {
    const u = unitSchema.parse(raw);
    if (!u.id.startsWith(`${lang}.`)) throw new Error(`Unit ${u.id} is not in course ${lang}`);
    const vocab: VocabItem[] = u.vocab.map((v) => ({ ...v, level: u.level, unitId: u.id, lang }));
    const sentences: SentencePair[] = u.sentences.map((s) => ({ ...s, level: u.level, unitId: u.id, lang }));
    for (const id of [...vocab.map((v) => v.id), ...sentences.map((s) => s.id)]) {
      if (seen.has(id)) throw new Error(`Duplicate content id ${id}`);
      seen.add(id);
    }
    const partial = { ...u, lang, index, vocab, sentences };
    return { ...partial, lessons: buildLessons(partial, grammarById) };
  });
  for (let i = 1; i < units.length; i++) {
    if (levelIndex(units[i].level) < levelIndex(units[i - 1].level)) throw new Error(`Units out of CEFR order at ${units[i].id}`);
  }
  return {
    lang,
    units,
    grammar,
    readings: (input.readings ?? []).map((r) => ({ ...readingSchema.parse(r), lang })),
    listening: (input.listening ?? []).map((l) => ({ ...listeningSchema.parse(l), lang })),
    placement: (input.placement ?? []).map((p) => placementItemSchema.parse(p)),
    pronunciation: input.pronunciation ?? [],
    writing: (input.writing ?? []).map((w) => writingPromptSchema.parse(w)),
  };
}

const cache = new Map<LangCode, Course>();
type Index = {
  vocab: Map<string, VocabItem>;
  sentences: Map<string, SentencePair>;
  grammar: Map<string, GrammarTopic>;
  lessons: Map<string, Lesson>;
  units: Map<string, Unit>;
};
const indexes = new Map<LangCode, Index>();

export function getCourse(lang: LangCode): Course {
  let c = cache.get(lang);
  if (!c) {
    c = buildCourse(INPUTS[lang]);
    cache.set(lang, c);
  }
  return c;
}

function getIndex(lang: LangCode): Index {
  let idx = indexes.get(lang);
  if (!idx) {
    const c = getCourse(lang);
    idx = {
      vocab: new Map(c.units.flatMap((u) => u.vocab.map((v) => [v.id, v] as const))),
      sentences: new Map(c.units.flatMap((u) => u.sentences.map((s) => [s.id, s] as const))),
      grammar: new Map(c.grammar.map((g) => [g.id, g])),
      lessons: new Map(c.units.flatMap((u) => u.lessons.map((l) => [l.id, l] as const))),
      units: new Map(c.units.map((u) => [u.id, u])),
    };
    indexes.set(lang, idx);
  }
  return idx;
}

export function langOf(id: string): LangCode {
  return id.slice(0, 2) as LangCode;
}

export const getVocab = (id: string) => getIndex(langOf(id)).vocab.get(id);
export const getSentence = (id: string) => getIndex(langOf(id)).sentences.get(id);
export const getGrammar = (id: string) => getIndex(langOf(id)).grammar.get(id);
export const getLesson = (id: string) => getIndex(langOf(id)).lessons.get(id);
export const getUnit = (id: string) => getIndex(langOf(id)).units.get(id);

const romIndex = new Map<LangCode, Map<string, string>>();
export function romanizationOf(lang: LangCode, term: string): string | undefined {
  let m = romIndex.get(lang);
  if (!m) {
    m = new Map();
    for (const v of allVocab(lang)) if (v.romanization && !m.has(v.term)) m.set(v.term, v.romanization);
    romIndex.set(lang, m);
  }
  return m.get(term);
}

export function allVocab(lang: LangCode): VocabItem[] {
  return [...getIndex(lang).vocab.values()];
}

export function courseStats(lang: LangCode) {
  const c = getCourse(lang);
  const levels = new Map<Level, { units: number; lessons: number; words: number }>();
  for (const u of c.units) {
    const s = levels.get(u.level) ?? { units: 0, lessons: 0, words: 0 };
    s.units += 1;
    s.lessons += u.lessons.length;
    s.words += u.vocab.length;
    levels.set(u.level, s);
  }
  return {
    units: c.units.length,
    lessons: c.units.reduce((n, u) => n + u.lessons.length, 0),
    words: c.units.reduce((n, u) => n + u.vocab.length, 0),
    grammar: c.grammar.length,
    readings: c.readings.length,
    listening: c.listening.length,
    levels,
  };
}
