import { getCourse } from "./registry";
import { LANGS, LEVEL_LABEL, levelIndex, type LangCode, type Level } from "./types";

export type Coverage = { lang: LangCode; from: Level; to: Level; label: string; units: number; lessons: number; words: number };

/** What each course actually contains today — shown to learners instead of marketing claims. */
export function courseCoverage(lang: LangCode): Coverage {
  const units = getCourse(lang).units;
  const levels = units.map((u) => u.level);
  const from = levels.reduce((a, b) => (levelIndex(b) < levelIndex(a) ? b : a));
  const to = levels.reduce((a, b) => (levelIndex(b) > levelIndex(a) ? b : a));
  return {
    lang,
    from,
    to,
    label: `${LEVEL_LABEL[from]} → ${LEVEL_LABEL[to]}`,
    units: units.length,
    lessons: units.reduce((n, u) => n + u.lessons.length, 0),
    words: units.reduce((n, u) => n + u.vocab.length, 0),
  };
}

export const allCoverage = () => LANGS.map(courseCoverage);
