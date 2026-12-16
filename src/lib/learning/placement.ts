/**
 * Adaptive placement. A short computerized-adaptive test: the learner's
 * ability estimate starts between A1 and A2, each answer moves it (with a
 * shrinking step), and the next item is the unused one whose difficulty is
 * closest to the current estimate. Pure and deterministic so the server can
 * replay a submitted answer history and recompute the result itself.
 */
import { LEVELS, levelIndex, type Level } from "@/content/types";
import { expectedCorrect, LEVEL_DIFFICULTY, ratingToLevel } from "./learner-model";

export type PlacementItemLite = { id: string; level: Level };
export type PlacementStep = { id: string; correct: boolean };

export const PLACEMENT_START = 32;
export const PLACEMENT_MAX_ITEMS = 14;

function stepK(i: number) {
  return Math.max(5, 16 - i * 1.2);
}

export function placementRating(items: PlacementItemLite[], history: PlacementStep[]): number {
  const byId = new Map(items.map((x) => [x.id, x]));
  let r = PLACEMENT_START;
  history.forEach((h, i) => {
    const item = byId.get(h.id);
    if (!item) return;
    const e = expectedCorrect(r, LEVEL_DIFFICULTY[item.level]);
    r = Math.min(100, Math.max(0, r + stepK(i) * 1.6 * ((h.correct ? 1 : 0) - e)));
  });
  return r;
}

export function placementLength(items: PlacementItemLite[]): number {
  return Math.min(PLACEMENT_MAX_ITEMS, items.length);
}

export function nextPlacementItem<T extends PlacementItemLite>(items: T[], history: PlacementStep[]): T | null {
  if (history.length >= placementLength(items)) return null;
  const used = new Set(history.map((h) => h.id));
  const r = placementRating(items, history);
  let best: T | null = null;
  let bestDist = Infinity;
  for (const item of items) {
    if (used.has(item.id)) continue;
    const d = Math.abs(LEVEL_DIFFICULTY[item.level] - r);
    if (d < bestDist) {
      best = item;
      bestDist = d;
    }
  }
  return best;
}

/** Final level, capped to what the course actually teaches today. */
export function placementLevel(rating: number, courseMax: Level): Level {
  const lvl = ratingToLevel(rating);
  return levelIndex(lvl) > levelIndex(courseMax) ? courseMax : lvl;
}

export function maxLevelOf(levels: Level[]): Level {
  let max: Level = "prea1";
  for (const l of levels) if (levelIndex(l) > levelIndex(max)) max = l;
  return max;
}

export { LEVELS };
