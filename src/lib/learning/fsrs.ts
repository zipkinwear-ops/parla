/**
 * FSRS-4.5 scheduler (Free Spaced Repetition Scheduler, open-spaced-repetition).
 * Memory model: Difficulty D ∈ [1,10], Stability S (days until retrievability
 * drops to 90%), Retrievability R(t,S) = (1 + F·t/S)^-0.5.
 *
 * Ratings: 1 Again · 2 Hard · 3 Good · 4 Easy. We derive ratings from actual
 * recall performance (correctness, typos, response time) rather than asking
 * learners to self-grade, which is noisy.
 */
export type Rating = 1 | 2 | 3 | 4;
export type CardState = "new" | "learning" | "review" | "relearning";

export type MemoryState = {
  state: CardState;
  stability: number;
  difficulty: number;
  due: Date;
  lastReview: Date | null;
  reps: number;
  lapses: number;
};

export const DEFAULT_WEIGHTS = [
  0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587,
  0.2272, 2.8755,
] as const;

const DECAY = -0.5;
const FACTOR = 19 / 81;
const DAY_MS = 86_400_000;
export const MASTERED_STABILITY_DAYS = 21;

export type FsrsParams = { w: readonly number[]; requestRetention: number; maximumInterval: number };
export const defaultParams: FsrsParams = { w: DEFAULT_WEIGHTS, requestRetention: 0.9, maximumInterval: 3650 };

const clampD = (d: number) => Math.min(10, Math.max(1, d));

export function retrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

export function nextIntervalDays(stability: number, p: FsrsParams = defaultParams): number {
  const raw = (stability / FACTOR) * (Math.pow(p.requestRetention, 1 / DECAY) - 1);
  return Math.min(p.maximumInterval, Math.max(1, Math.round(raw)));
}

function initStability(r: Rating, w: readonly number[]) {
  return Math.max(0.1, w[r - 1]);
}

function initDifficulty(r: Rating, w: readonly number[]) {
  return clampD(w[4] - (r - 3) * w[5]);
}

function nextDifficulty(d: number, r: Rating, w: readonly number[]) {
  const d1 = d - w[6] * (r - 3);
  return clampD(w[7] * initDifficulty(3, w) + (1 - w[7]) * d1);
}

function recallStability(d: number, s: number, R: number, r: Rating, w: readonly number[]) {
  const hard = r === 2 ? w[15] : 1;
  const easy = r === 4 ? w[16] : 1;
  return s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - R)) - 1) * hard * easy);
}

function forgetStability(d: number, s: number, R: number, w: readonly number[]) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - R));
  return Math.min(sf, s);
}

export function newCard(now: Date): MemoryState {
  return { state: "new", stability: 0, difficulty: 0, due: now, lastReview: null, reps: 0, lapses: 0 };
}

export type ReviewOutcome = MemoryState & { scheduledDays: number; elapsedDays: number; retrievability: number | null };

/** Apply one review. A failed recall is re-shown after a 10-minute learning step. */
export function review(card: MemoryState, rating: Rating, now: Date, p: FsrsParams = defaultParams): ReviewOutcome {
  const w = p.w;
  const elapsedDays = card.lastReview ? Math.max(0, (now.getTime() - card.lastReview.getTime()) / DAY_MS) : 0;
  let stability: number;
  let difficulty: number;
  let R: number | null = null;
  let lapses = card.lapses;
  let state: CardState;

  if (card.state === "new" || card.stability <= 0) {
    stability = initStability(rating, w);
    difficulty = initDifficulty(rating, w);
  } else {
    R = retrievability(elapsedDays, card.stability);
    difficulty = nextDifficulty(card.difficulty, rating, w);
    stability = rating === 1 ? forgetStability(card.difficulty, card.stability, R, w) : recallStability(card.difficulty, card.stability, R, rating, w);
  }

  let dueMs: number;
  let scheduledDays: number;
  if (rating === 1) {
    if (card.state === "review") lapses += 1;
    state = card.state === "new" || card.state === "learning" ? "learning" : "relearning";
    scheduledDays = 0;
    dueMs = now.getTime() + 10 * 60 * 1000;
  } else {
    state = "review";
    scheduledDays = nextIntervalDays(stability, p);
    dueMs = now.getTime() + scheduledDays * DAY_MS;
  }

  return {
    state,
    stability,
    difficulty,
    due: new Date(dueMs),
    lastReview: now,
    reps: card.reps + 1,
    lapses,
    scheduledDays,
    elapsedDays,
    retrievability: R,
  };
}

/** Map an objectively graded attempt to an FSRS rating. */
export function ratingFromAttempt(a: { correct: boolean; typo?: boolean; responseMs?: number | null; productive: boolean }): Rating {
  if (!a.correct) return 1;
  const ms = a.responseMs ?? 0;
  const slow = a.productive ? 25_000 : 12_000;
  const fast = a.productive ? 6_000 : 2_500;
  if (a.typo || ms > slow) return 2;
  if (ms > 0 && ms < fast) return 4;
  return 3;
}

export function isMastered(card: Pick<MemoryState, "state" | "stability">): boolean {
  return card.state === "review" && card.stability >= MASTERED_STABILITY_DAYS;
}
