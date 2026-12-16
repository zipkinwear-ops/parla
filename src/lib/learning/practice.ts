/**
 * Targeted practice: turns a recurring mistake pattern (error tag) into a short
 * session built from every authored drill and sentence that trains that
 * pattern, up to the learner's current level. This is how mistakes feed
 * future lessons.
 */
import { getCourse } from "@/content/registry";
import { levelIndex, type LangCode, type Level } from "@/content/types";
import { seededRandom, shuffle } from "@/lib/utils";
import { drillChoice, sentenceBuild, sentenceTranslate, type Exercise } from "./exercises";

export const PRACTICE_MIN_ITEMS = 4;

export function practiceSources(lang: LangCode, tag: string, maxLevel: Level) {
  const course = getCourse(lang);
  const cap = levelIndex(maxLevel);
  const drills = course.grammar.flatMap((g) =>
    g.drills.filter((d) => d.tag === tag || g.tag === tag).map((d) => ({ g, d })),
  );
  const sentences = course.units.flatMap((u) => u.sentences).filter((s) => s.tag === tag);
  const within = <T extends { level: Level }>(x: T) => levelIndex(x.level) <= cap;
  const d1 = drills.filter((x) => within(x.g));
  const s1 = sentences.filter(within);
  return { drills: d1.length >= 3 ? d1 : drills, sentences: s1.length >= 2 ? s1 : sentences };
}

export function buildPracticeExercises(lang: LangCode, tag: string, maxLevel: Level, seed: string): Exercise[] {
  const rand = seededRandom(`practice|${lang}|${tag}|${seed}`);
  const { drills, sentences } = practiceSources(lang, tag, maxLevel);
  const out: Exercise[] = [];
  for (const { g, d } of shuffle(drills, rand).slice(0, 7)) out.push(drillChoice(d, g.id, g.level, g.lang, rand));
  const ss = shuffle(sentences, rand).slice(0, 4);
  ss.forEach((s, i) => {
    const unitSentences = getCourse(lang).units.find((u) => u.id === s.unitId)?.sentences ?? [s];
    out.push(i % 2 === 0 ? sentenceBuild(s, rand, unitSentences) : sentenceTranslate(s));
  });
  return shuffle(out, rand);
}

export function practiceAvailable(lang: LangCode, tag: string, maxLevel: Level): boolean {
  const { drills, sentences } = practiceSources(lang, tag, maxLevel);
  return drills.length + Math.min(4, sentences.length) >= PRACTICE_MIN_ITEMS;
}
