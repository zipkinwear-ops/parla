/**
 * Adaptive learner model: an Elo-style ability estimate per skill on a 0–100
 * scale where CEFR bands sit at fixed difficulty points. Each graded attempt
 * against an item of known level nudges the estimate; K shrinks as evidence
 * accumulates (more attempts → more stable estimate). This is the same family
 * of models used in adaptive practice systems (e.g. Elo-based item response
 * in Math Garden / Duolingo research), simplified for transparency.
 */
import { LEVELS, type Level } from "@/content/types";

export const SKILLS = ["vocabulary", "grammar", "listening", "speaking", "reading", "writing", "pronunciation"] as const;
export type Skill = (typeof SKILLS)[number];

export const LEVEL_DIFFICULTY: Record<Level, number> = { prea1: 10, a1: 25, a2: 40, b1: 55, b2: 70, c1: 85, c2: 95 };
const SCALE = 20; // rating points per 10× change in odds

export function expectedCorrect(rating: number, difficulty: number): number {
  return 1 / (1 + Math.pow(10, (difficulty - rating) / SCALE));
}

export function kFactor(attempts: number): number {
  return Math.max(3, 16 / (1 + attempts / 25));
}

export function updateRating(rating: number, attempts: number, itemLevel: Level, correct: boolean): number {
  const d = LEVEL_DIFFICULTY[itemLevel];
  const e = expectedCorrect(rating, d);
  const next = rating + kFactor(attempts) * ((correct ? 1 : 0) - e);
  return Math.min(100, Math.max(0, next));
}

export function initialRating(level: Level): number {
  return LEVEL_DIFFICULTY[level] - 3;
}

/** Ability → CEFR band (the level whose difficulty the learner handles ~50%+). */
export function ratingToLevel(rating: number): Level {
  let best: Level = "prea1";
  for (const l of LEVELS) if (rating >= LEVEL_DIFFICULTY[l] - 4) best = l;
  return best;
}

/** Progress (0–1) through the current band toward the next. */
export function bandProgress(rating: number): number {
  const lvl = ratingToLevel(rating);
  const i = LEVELS.indexOf(lvl);
  if (i === LEVELS.length - 1) return 1;
  const lo = LEVEL_DIFFICULTY[lvl] - 4;
  const hi = LEVEL_DIFFICULTY[LEVELS[i + 1]] - 4;
  return Math.min(1, Math.max(0, (rating - lo) / (hi - lo)));
}

/** Confidence label based on evidence volume — shown so estimates aren't over-trusted. */
export function confidence(attempts: number): "low" | "medium" | "high" {
  if (attempts < 15) return "low";
  if (attempts < 60) return "medium";
  return "high";
}

export function exerciseSkill(type: string, base: Skill): Skill {
  if (type === "listen_choice" || type === "listen_type") return "listening";
  if (type === "speak") return "speaking";
  return base;
}
