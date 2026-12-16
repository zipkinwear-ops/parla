/**
 * Learning services: everything that turns graded answers into durable
 * learning state. All writes for one activity happen in a single transaction:
 * attempts, lesson progress, FSRS cards + review logs, skill estimates,
 * mistakes, XP, streak, missions and achievements.
 *
 * These functions take an explicit user context (never read cookies) so they
 * are callable from Server Actions and from integration tests alike.
 */
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, sql, sum } from "drizzle-orm";
import { getDb, schema, type DB } from "@/db";
import { notify } from "@/server/services/notifications";
import { getCourse, getLesson } from "@/content/registry";
import { LANGS, levelIndex, type Bilingual, type LangCode, type Lesson, type Level } from "@/content/types";
import { levelAllowed, type PlanId } from "@/lib/billing/plans";
import { dayKey } from "@/lib/time";
import { buildLessonExercises, gradeAll, isProductive, type Exercise, type GradedAnswer, type SubmittedAnswer } from "@/lib/learning/exercises";
import { isMastered, newCard, ratingFromAttempt, review, type CardState, type MemoryState, type Rating } from "@/lib/learning/fsrs";
import { initialRating, updateRating, type Skill } from "@/lib/learning/learner-model";
import {
  ACHIEVEMENTS,
  applyActivity,
  DAILY_XP_CAPS,
  lessonXp,
  missionTemplates,
  newlyUnlocked,
  pickMissions,
  type AchievementSnapshot,
  type MissionEvent,
} from "@/lib/learning/gamification";
import { buildReviewExercise, cardForRef, chooseVariant, type ReviewCard } from "@/lib/learning/review";
import { buildPracticeExercises, practiceAvailable } from "@/lib/learning/practice";
import { placementLength, placementLevel, placementRating, maxLevelOf } from "@/lib/learning/placement";

const s = schema;

export type LearnerCtx = { userId: string; timezone: string; dailyGoalXp: number; plan: PlanId; aiAvailable?: boolean };

export class LearningError extends Error {
  constructor(public code: "not_found" | "locked" | "incomplete" | "not_enrolled" | "invalid") {
    super(code);
  }
}

export const today = (ctx: LearnerCtx, now = new Date()) => dayKey(now, ctx.timezone);

// ─── Enrollment ───────────────────────────────────────────────────────────

export async function getEnrollment(q: DB, userId: string, lang: LangCode) {
  const rows = await q.select().from(s.enrollments).where(and(eq(s.enrollments.userId, userId), eq(s.enrollments.language, lang))).limit(1);
  return rows[0] ?? null;
}

export async function listEnrollments(q: DB, userId: string) {
  return q.select().from(s.enrollments).where(eq(s.enrollments.userId, userId)).orderBy(asc(s.enrollments.createdAt));
}

export async function enroll(q: DB, userId: string, lang: LangCode, variant: string | null) {
  await q
    .insert(s.enrollments)
    .values({ userId, language: lang, variant })
    .onConflictDoUpdate({ target: [s.enrollments.userId, s.enrollments.language], set: { variant } });
  return (await getEnrollment(q, userId, lang))!;
}

/** Highest CEFR level the course currently teaches (placement results are capped to it). */
export function courseMaxLevel(lang: LangCode): Level {
  return maxLevelOf(getCourse(lang).units.map((u) => u.level));
}

// ─── Next lesson ──────────────────────────────────────────────────────────

export async function completedLessonIds(q: DB, userId: string, lang: LangCode): Promise<Map<string, { bestAccuracy: number }>> {
  const rows = await q
    .select({ id: s.lessonProgress.lessonId, best: s.lessonProgress.bestAccuracy })
    .from(s.lessonProgress)
    .where(and(eq(s.lessonProgress.userId, userId), eq(s.lessonProgress.language, lang), eq(s.lessonProgress.status, "completed")));
  return new Map(rows.map((r) => [r.id, { bestAccuracy: r.best }]));
}

export function pickNextLesson(lang: LangCode, startLevel: Level, completed: Set<string>, plan: PlanId): { lesson: Lesson; locked: boolean } | null {
  const units = getCourse(lang).units;
  const from = levelIndex(startLevel);
  const ordered = [...units.filter((u) => levelIndex(u.level) >= from), ...units.filter((u) => levelIndex(u.level) < from)];
  for (const u of ordered) {
    for (const l of u.lessons) {
      if (!completed.has(l.id)) return { lesson: l, locked: !levelAllowed(plan, l.level) };
    }
  }
  return null;
}

export async function nextLessonFor(q: DB, ctx: LearnerCtx, lang: LangCode) {
  const enr = await getEnrollment(q, ctx.userId, lang);
  if (!enr) return null;
  const done = await completedLessonIds(q, ctx.userId, lang);
  return pickNextLesson(lang, enr.level as Level, new Set(done.keys()), ctx.plan);
}

// ─── XP, streaks, missions, achievements ─────────────────────────────────

export async function dailyXp(q: DB, userId: string, day: string): Promise<number> {
  const [r] = await q.select({ n: sum(s.xpEvents.amount) }).from(s.xpEvents).where(and(eq(s.xpEvents.userId, userId), eq(s.xpEvents.day, day)));
  return Number(r?.n ?? 0);
}

async function recordXp(q: DB, ctx: LearnerCtx, lang: LangCode, amount: number, source: string, refId: string | null, day: string): Promise<number> {
  let award = Math.max(0, Math.round(amount));
  const cap = DAILY_XP_CAPS[source];
  if (cap !== undefined) {
    const [r] = await q
      .select({ n: sum(s.xpEvents.amount) })
      .from(s.xpEvents)
      .where(and(eq(s.xpEvents.userId, ctx.userId), eq(s.xpEvents.day, day), eq(s.xpEvents.source, source)));
    award = Math.min(award, Math.max(0, cap - Number(r?.n ?? 0)));
  }
  if (award <= 0) return 0;
  await q.insert(s.xpEvents).values({ userId: ctx.userId, language: lang, amount: award, source, refId, day });
  await q.update(s.userStats).set({ totalXp: sql`${s.userStats.totalXp} + ${award}` }).where(eq(s.userStats.userId, ctx.userId));
  return award;
}

async function touchStreak(q: DB, userId: string, day: string) {
  const [st] = await q.select().from(s.userStats).where(eq(s.userStats.userId, userId)).limit(1);
  if (!st) throw new LearningError("invalid");
  const next = applyActivity(st, day);
  if (next.extended) {
    await q
      .update(s.userStats)
      .set({ currentStreak: next.currentStreak, longestStreak: next.longestStreak, lastActiveDay: next.lastActiveDay, streakFreezes: next.streakFreezes })
      .where(eq(s.userStats.userId, userId));
  }
  return { streak: next.currentStreak, extended: next.extended && next.currentStreak > st.currentStreak, freezesUsed: next.freezesUsed };
}

export async function dueCount(q: DB, userId: string, lang: LangCode, now = new Date()): Promise<number> {
  const [r] = await q
    .select({ n: count() })
    .from(s.srsCards)
    .where(and(eq(s.srsCards.userId, userId), eq(s.srsCards.language, lang), eq(s.srsCards.suspended, false), lte(s.srsCards.due, now)));
  return r?.n ?? 0;
}

export async function ensureMissions(q: DB, ctx: LearnerCtx, lang: LangCode, day: string) {
  const existing = await q.select().from(s.dailyMissions).where(and(eq(s.dailyMissions.userId, ctx.userId), eq(s.dailyMissions.day, day)));
  if (existing.length) return existing;
  const [due, mistakes] = await Promise.all([
    dueCount(q, ctx.userId, lang),
    q
      .select({ n: count() })
      .from(s.mistakes)
      .where(and(eq(s.mistakes.userId, ctx.userId), eq(s.mistakes.language, lang), isNull(s.mistakes.resolvedAt))),
  ]);
  const picked = pickMissions({ seed: `${ctx.userId}|${day}`, dailyGoalXp: ctx.dailyGoalXp, dueCards: due, hasMistakes: (mistakes[0]?.n ?? 0) > 0, aiAvailable: !!ctx.aiAvailable });
  await q
    .insert(s.dailyMissions)
    .values(picked.map((m) => ({ userId: ctx.userId, day, kind: m.kind, target: m.target, rewardSparks: m.reward })))
    .onConflictDoNothing();
  return q.select().from(s.dailyMissions).where(and(eq(s.dailyMissions.userId, ctx.userId), eq(s.dailyMissions.day, day)));
}

export type MissionView = { kind: MissionEvent; title: Bilingual; target: number; progress: number; reward: number; done: boolean };

export function missionView(row: typeof s.dailyMissions.$inferSelect, dailyGoalXp: number): MissionView {
  const t = missionTemplates(dailyGoalXp)[row.kind as MissionEvent];
  const title = t ? { tr: t.title.tr.replace("{n}", String(row.target)), en: t.title.en.replace("{n}", String(row.target)) } : { tr: row.kind, en: row.kind };
  return { kind: row.kind as MissionEvent, title, target: row.target, progress: row.progress, reward: row.rewardSparks, done: !!row.completedAt };
}

async function bumpMissions(q: DB, ctx: LearnerCtx, lang: LangCode, day: string, events: Partial<Record<MissionEvent, number>>): Promise<MissionView[]> {
  const missions = await ensureMissions(q, ctx, lang, day);
  const completed: MissionView[] = [];
  for (const m of missions) {
    const inc = events[m.kind as MissionEvent] ?? 0;
    if (!inc || m.completedAt) continue;
    const progress = Math.min(m.target, m.progress + inc);
    const done = progress >= m.target;
    await q
      .update(s.dailyMissions)
      .set({ progress, completedAt: done ? new Date() : null })
      .where(eq(s.dailyMissions.id, m.id));
    if (done) {
      await q.update(s.userStats).set({ sparks: sql`${s.userStats.sparks} + ${m.rewardSparks}` }).where(eq(s.userStats.userId, ctx.userId));
      completed.push(missionView({ ...m, progress, completedAt: new Date() }, ctx.dailyGoalXp));
    }
  }
  return completed;
}

export async function achievementSnapshot(q: DB, userId: string): Promise<AchievementSnapshot> {
  const lp = s.lessonProgress;
  const [[lessons], [cards], [reviews], [tutor], [speakA], [speakB], [sims], [writings], [reads], [enrolls], [placements], [resolved], [stats]] = await Promise.all([
    q
      .select({ n: count(), perfect: sql<number>`count(*) filter (where ${lp.bestAccuracy} >= 0.999)`.mapWith(Number) })
      .from(lp)
      .where(and(eq(lp.userId, userId), eq(lp.status, "completed"))),
    q
      .select({
        n: count(),
        mastered: sql<number>`count(*) filter (where ${s.srsCards.state} = 'review' and ${s.srsCards.stability} >= 21)`.mapWith(Number),
      })
      .from(s.srsCards)
      .where(and(eq(s.srsCards.userId, userId), eq(s.srsCards.kind, "vocab"))),
    q.select({ n: count() }).from(s.reviewLogs).where(eq(s.reviewLogs.userId, userId)),
    q
      .select({ n: count() })
      .from(s.messages)
      .innerJoin(s.conversations, eq(s.messages.conversationId, s.conversations.id))
      .where(and(eq(s.conversations.userId, userId), eq(s.messages.role, "user"), eq(s.conversations.mode, "tutor"))),
    q.select({ n: count() }).from(s.exerciseAttempts).where(and(eq(s.exerciseAttempts.userId, userId), eq(s.exerciseAttempts.skill, "speaking"))),
    q.select({ n: count() }).from(s.pronunciationAttempts).where(eq(s.pronunciationAttempts.userId, userId)),
    q
      .select({ n: count() })
      .from(s.conversations)
      .where(and(eq(s.conversations.userId, userId), eq(s.conversations.mode, "scenario"), isNotNull(s.conversations.endedAt))),
    q.select({ n: count() }).from(s.writingSubmissions).where(eq(s.writingSubmissions.userId, userId)),
    // Completed library items, counted from submissions (not XP, which is capped per day).
    q
      .select({
        reading: sql<number>`count(distinct ${s.exerciseAttempts.lessonId}) filter (where ${s.exerciseAttempts.source} = 'reading')`.mapWith(Number),
        listening: sql<number>`count(distinct ${s.exerciseAttempts.lessonId}) filter (where ${s.exerciseAttempts.source} = 'listening')`.mapWith(Number),
      })
      .from(s.exerciseAttempts)
      .where(and(eq(s.exerciseAttempts.userId, userId), eq(s.exerciseAttempts.exerciseType, "comprehension"))),
    q.select({ n: count() }).from(s.enrollments).where(eq(s.enrollments.userId, userId)),
    q.select({ n: count() }).from(s.placementResults).where(eq(s.placementResults.userId, userId)),
    q
      .select({ n: sql<number>`count(distinct ${s.mistakes.tag})`.mapWith(Number) })
      .from(s.mistakes)
      .where(and(eq(s.mistakes.userId, userId), isNotNull(s.mistakes.resolvedAt))),
    q.select().from(s.userStats).where(eq(s.userStats.userId, userId)),
  ]);
  return {
    totalXp: stats?.totalXp ?? 0,
    longestStreak: stats?.longestStreak ?? 0,
    lessonsCompleted: lessons?.n ?? 0,
    perfectLessons: lessons?.perfect ?? 0,
    wordsLearned: cards?.n ?? 0,
    wordsMastered: cards?.mastered ?? 0,
    reviewsDone: reviews?.n ?? 0,
    tutorMessages: tutor?.n ?? 0,
    speakingAttempts: (speakA?.n ?? 0) + (speakB?.n ?? 0),
    simulationsDone: sims?.n ?? 0,
    writingsDone: writings?.n ?? 0,
    readingsDone: reads?.reading ?? 0,
    listeningsDone: reads?.listening ?? 0,
    languagesStarted: enrolls?.n ?? 0,
    placementDone: (placements?.n ?? 0) > 0,
    mistakesResolved: resolved?.n ?? 0,
  };
}

export type UnlockedAchievement = { id: string; emoji: string; title: Bilingual };

export async function checkAchievements(q: DB, userId: string): Promise<UnlockedAchievement[]> {
  const [snapshot, rows] = await Promise.all([
    achievementSnapshot(q, userId),
    q.select({ id: s.userAchievements.achievementId }).from(s.userAchievements).where(eq(s.userAchievements.userId, userId)),
  ]);
  const fresh = newlyUnlocked(snapshot, new Set(rows.map((r) => r.id)));
  if (fresh.length) {
    const inserted = await q
      .insert(s.userAchievements)
      .values(fresh.map((a) => ({ userId, achievementId: a.id })))
      .onConflictDoNothing()
      .returning({ id: s.userAchievements.achievementId });
    // Only rows this call actually inserted are announced, so a concurrent unlock cannot notify twice.
    for (const r of inserted) await notify(q, userId, { kind: "achievement", data: { id: r.id } });
  }
  return fresh.map((a) => ({ id: a.id, emoji: a.emoji, title: a.title }));
}

// ─── Graded answers → learning state ─────────────────────────────────────

type CardRow = typeof s.srsCards.$inferSelect;

function memoryOf(c: CardRow): MemoryState {
  return { state: c.state as CardState, stability: c.stability, difficulty: c.difficulty, due: c.due, lastReview: c.lastReview, reps: c.reps, lapses: c.lapses };
}

async function saveReview(q: DB, userId: string, card: CardRow, rating: Rating, now: Date) {
  const out = review(memoryOf(card), rating, now);
  await q
    .update(s.srsCards)
    .set({ state: out.state, stability: out.stability, difficulty: out.difficulty, due: out.due, lastReview: out.lastReview, reps: out.reps, lapses: out.lapses })
    .where(eq(s.srsCards.id, card.id));
  await q.insert(s.reviewLogs).values({ cardId: card.id, userId, rating, elapsedDays: out.elapsedDays, scheduledDays: out.scheduledDays, retrievability: out.retrievability, reviewedAt: now });
  return out;
}

async function createCard(q: DB, userId: string, lang: LangCode, kind: string, refId: string, rating: Rating, now: Date) {
  const out = review(newCard(now), rating, now);
  const [row] = await q
    .insert(s.srsCards)
    .values({ userId, language: lang, kind, refId, state: out.state, stability: out.stability, difficulty: out.difficulty, due: out.due, lastReview: out.lastReview, reps: out.reps, lapses: out.lapses })
    .onConflictDoNothing()
    .returning({ id: s.srsCards.id });
  if (row) await q.insert(s.reviewLogs).values({ cardId: row.id, userId, rating, elapsedDays: 0, scheduledDays: out.scheduledDays, retrievability: null, reviewedAt: now });
  return !!row;
}

function expectedText(ex: Exercise): string {
  switch (ex.type) {
    case "choice":
      return ex.mode === "fill" ? ex.prompt.replace(/_{3,}/, ex.options[ex.answer]?.text ?? "") : (ex.options[ex.answer]?.text ?? "");
    case "build":
    case "type":
      return ex.accepted[0];
    case "speak":
      return ex.text;
    default:
      return "";
  }
}

function promptText(ex: Exercise): string {
  switch (ex.type) {
    case "choice":
      return ex.mode === "fill" ? ex.prompt : ex.prompt || ex.audio || "";
    case "build":
      return ex.promptTr;
    case "type":
      return ex.promptTr || ex.audio || "";
    case "speak":
      return ex.tr;
    default:
      return "";
  }
}

function givenText(g: GradedAnswer): string {
  const ex = g.exercise;
  if (ex.type === "choice" && ex.mode === "fill") return ex.prompt.replace(/_{3,}/, g.given || "…");
  return g.given;
}

export type ReviewItem = { prompt: string; expected: string; given: string; why?: string; tag?: string };

type ApplyOptions = { source: "lesson" | "review" | "practice"; lang: LangCode; lessonId?: string; baseLevel: Level; cardPolicy: "learn" | "review"; now: Date };

/** Record one tagged error, merging repeats of the same pattern (lessons, AI tutor, writing). */
export async function noteMistake(
  q: DB,
  userId: string,
  lang: LangCode,
  m: { tag: string; source: string; original: string; corrected: string; explanation: string | null },
  now = new Date(),
) {
  const corrected = m.corrected.slice(0, 300);
  const original = m.original.slice(0, 300);
  const [hit] = await q
    .select({ id: s.mistakes.id })
    .from(s.mistakes)
    .where(and(eq(s.mistakes.userId, userId), eq(s.mistakes.language, lang), eq(s.mistakes.tag, m.tag), eq(s.mistakes.corrected, corrected), isNull(s.mistakes.resolvedAt)))
    .limit(1);
  if (hit) {
    await q.update(s.mistakes).set({ occurrences: sql`${s.mistakes.occurrences} + 1`, lastSeenAt: now, original }).where(eq(s.mistakes.id, hit.id));
  } else {
    await q.insert(s.mistakes).values({ userId, language: lang, tag: m.tag, source: m.source, original, corrected, explanation: m.explanation?.slice(0, 600) ?? null, lastSeenAt: now });
  }
}

async function applyGraded(q: DB, ctx: LearnerCtx, graded: GradedAnswer[], o: ApplyOptions) {
  const { lang, now } = o;
  const answered = graded.filter((g) => !g.skipped);

  // 1) Raw attempts — the evidence base for every analytic.
  if (graded.length) {
    await q.insert(s.exerciseAttempts).values(
      graded.map((g) => ({
        userId: ctx.userId,
        language: lang,
        source: o.source,
        lessonId: o.lessonId ?? null,
        exerciseType: g.exercise.type === "choice" ? `choice:${g.exercise.mode}` : g.exercise.type === "type" ? `type:${g.exercise.mode}` : g.exercise.type,
        itemRef: g.exercise.ref,
        skill: g.exercise.skill,
        correct: g.correct,
        responseMs: g.ms || null,
        answer: g.skipped ? null : g.given.slice(0, 300),
        errorTag: g.exercise.tag ?? null,
        createdAt: now,
      })),
    );
  }

  // 2) Spaced-repetition memory.
  let newWords = 0;
  if (o.cardPolicy === "review") {
    const ids = answered.map((g) => g.exercise.id);
    const cards = ids.length ? await q.select().from(s.srsCards).where(and(eq(s.srsCards.userId, ctx.userId), inArray(s.srsCards.id, ids))) : [];
    const byId = new Map(cards.map((c) => [c.id, c]));
    for (const g of answered) {
      const card = byId.get(g.exercise.id);
      if (!card) continue;
      await saveReview(q, ctx.userId, card, ratingFromAttempt({ correct: g.correct, typo: g.typo, responseMs: g.ms, productive: isProductive(g.exercise) }), now);
    }
  } else {
    const agg = new Map<string, { kind: string; refId: string; rating: Rating }>();
    for (const g of answered) {
      const c = cardForRef(g.exercise.ref);
      if (!c) continue;
      const r = ratingFromAttempt({ correct: g.correct, typo: g.typo, responseMs: g.ms, productive: isProductive(g.exercise) });
      const key = `${c.kind}|${c.refId}`;
      const prev = agg.get(key);
      if (!prev || r < prev.rating) agg.set(key, { ...c, rating: r });
    }
    const refs = [...new Set([...agg.values()].map((a) => a.refId))];
    const existing = refs.length
      ? await q.select().from(s.srsCards).where(and(eq(s.srsCards.userId, ctx.userId), eq(s.srsCards.language, lang), inArray(s.srsCards.refId, refs)))
      : [];
    const byKey = new Map(existing.map((c) => [`${c.kind}|${c.refId}`, c]));
    for (const [key, a] of agg) {
      const card = byKey.get(key);
      if (card) {
        // Only count it as a review when it was actually due, or when it was forgotten.
        if (card.due <= now || a.rating === 1) await saveReview(q, ctx.userId, card, a.rating, now);
      } else if (a.kind === "vocab" || a.rating === 1) {
        // New words always enter memory; sentences and drills enter when they caused trouble.
        const created = await createCard(q, ctx.userId, lang, a.kind, a.refId, a.rating, now);
        if (created && a.kind === "vocab") newWords++;
      }
    }
  }

  // 3) Learner model (Elo per skill).
  const est = await q.select().from(s.skillEstimates).where(and(eq(s.skillEstimates.userId, ctx.userId), eq(s.skillEstimates.language, lang)));
  const ratings = new Map<string, { rating: number; attempts: number }>(est.map((e) => [e.skill, { rating: e.rating, attempts: e.attempts }]));
  for (const g of answered) {
    const sk = g.exercise.skill as Skill;
    const cur = ratings.get(sk) ?? { rating: initialRating(o.baseLevel), attempts: 0 };
    ratings.set(sk, { rating: updateRating(cur.rating, cur.attempts, g.exercise.level, g.correct), attempts: cur.attempts + 1 });
  }
  const touched = new Set(answered.map((g) => g.exercise.skill));
  for (const sk of touched) {
    const v = ratings.get(sk)!;
    await q
      .insert(s.skillEstimates)
      .values({ userId: ctx.userId, language: lang, skill: sk, rating: v.rating, attempts: v.attempts, updatedAt: now })
      .onConflictDoUpdate({ target: [s.skillEstimates.userId, s.skillEstimates.language, s.skillEstimates.skill], set: { rating: v.rating, attempts: v.attempts, updatedAt: now } });
  }

  // 4) Mistake patterns: record tagged errors, resolve patterns the learner has now overcome.
  const toReview: ReviewItem[] = [];
  for (const g of answered) {
    if (g.correct && !g.typo) continue;
    const ex = g.exercise;
    const item: ReviewItem = { prompt: promptText(ex), expected: expectedText(ex), given: givenText(g), tag: ex.tag };
    if (ex.type === "choice" && ex.why) item.why = ex.why;
    if (ex.type !== "match") toReview.push(item);
    if (g.correct || !ex.tag) continue;
    await noteMistake(q, ctx.userId, lang, { tag: ex.tag, source: o.source, original: item.given, corrected: item.expected, explanation: item.why ?? null }, now);
  }
  const resolvedTags: string[] = [];
  const tags = [...new Set(answered.filter((g) => g.correct && g.exercise.tag).map((g) => g.exercise.tag!))];
  for (const tag of tags) {
    const open = await q
      .select({ n: count() })
      .from(s.mistakes)
      .where(and(eq(s.mistakes.userId, ctx.userId), eq(s.mistakes.language, lang), eq(s.mistakes.tag, tag), isNull(s.mistakes.resolvedAt)));
    if (!open[0]?.n) continue;
    const recent = await q
      .select({ correct: s.exerciseAttempts.correct })
      .from(s.exerciseAttempts)
      .where(and(eq(s.exerciseAttempts.userId, ctx.userId), eq(s.exerciseAttempts.language, lang), eq(s.exerciseAttempts.errorTag, tag)))
      .orderBy(desc(s.exerciseAttempts.createdAt), desc(s.exerciseAttempts.id))
      .limit(RESOLVE_STREAK);
    if (recent.length === RESOLVE_STREAK && recent.every((r) => r.correct)) {
      await q
        .update(s.mistakes)
        .set({ resolvedAt: now })
        .where(and(eq(s.mistakes.userId, ctx.userId), eq(s.mistakes.language, lang), eq(s.mistakes.tag, tag), isNull(s.mistakes.resolvedAt)));
      resolvedTags.push(tag);
    }
  }

  const speakCount = answered.filter((g) => g.exercise.type === "speak").length;
  return { newWords, toReview, resolvedTags, speakCount };
}

/** Consecutive correct answers on a pattern needed to mark it as overcome. */
export const RESOLVE_STREAK = 4;

export type SessionSummary = {
  kind: "lesson" | "review" | "practice";
  lessonId?: string;
  correct: number;
  total: number;
  accuracy: number;
  xp: number;
  firstCompletion: boolean;
  newWords: number;
  streak: number;
  streakExtended: boolean;
  freezesUsed: number;
  dailyXp: number;
  dailyGoal: number;
  durationSec: number;
  achievements: UnlockedAchievement[];
  missions: MissionView[];
  toReview: ReviewItem[];
  resolvedTags: string[];
  nextLessonId: string | null;
};

function score(graded: GradedAnswer[]) {
  // A speaking item skipped because no microphone/consent is available is not a failure.
  const counted = graded.filter((g) => !(g.skipped && g.exercise.type === "speak"));
  const correct = counted.filter((g) => g.correct).length;
  return { counted, correct, total: counted.length, accuracy: counted.length ? correct / counted.length : 0 };
}

export async function finishActivity(
  q: DB,
  ctx: LearnerCtx,
  lang: LangCode,
  day: string,
  xp: { amount: number; source: string; refId: string | null },
  events: Partial<Record<MissionEvent, number>>,
) {
  const awarded = await recordXp(q, ctx, lang, xp.amount, xp.source, xp.refId, day);
  const streak = await touchStreak(q, ctx.userId, day);
  const missions = await bumpMissions(q, ctx, lang, day, { ...events, xp: awarded });
  const achievements = await checkAchievements(q, ctx.userId);
  const dXp = await dailyXp(q, ctx.userId, day);
  return { awarded, streak, missions, achievements, dXp };
}

// ─── Lessons ─────────────────────────────────────────────────────────────

export type LessonSubmission = { lessonId: string; seed: string; answers: SubmittedAnswer[]; durationMs: number };

export async function completeLesson(ctx: LearnerCtx, sub: LessonSubmission, now = new Date()): Promise<SessionSummary> {
  const lesson = getLesson(sub.lessonId);
  if (!lesson) throw new LearningError("not_found");
  if (!levelAllowed(ctx.plan, lesson.level)) throw new LearningError("locked");
  const db = await getDb();
  const enr = await getEnrollment(db, ctx.userId, lesson.lang);
  if (!enr) throw new LearningError("not_enrolled");

  const exercises = buildLessonExercises(lesson.id, sub.seed);
  const graded = gradeAll(exercises, sub.answers);
  const sc = score(graded);
  const answeredShare = graded.length ? graded.filter((g) => !g.skipped).length / graded.length : 0;
  if (answeredShare < 0.5) throw new LearningError("incomplete");
  const day = today(ctx, now);

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [prev] = await q
      .select()
      .from(s.lessonProgress)
      .where(and(eq(s.lessonProgress.userId, ctx.userId), eq(s.lessonProgress.lessonId, lesson.id)))
      .limit(1);
    const firstCompletion = !prev || prev.status !== "completed";
    const applied = await applyGraded(q, ctx, graded, { source: "lesson", lang: lesson.lang, lessonId: lesson.id, baseLevel: enr.level as Level, cardPolicy: "learn", now });
    const xpAmount = lessonXp(sc.accuracy, sc.total, firstCompletion);

    // Progress first, so achievements see this completion.
    await q
      .insert(s.lessonProgress)
      .values({ userId: ctx.userId, lessonId: lesson.id, language: lesson.lang, status: "completed", bestAccuracy: sc.accuracy, attempts: 1, xpEarned: 0, completedAt: now, lastAttemptAt: now })
      .onConflictDoUpdate({
        target: [s.lessonProgress.userId, s.lessonProgress.lessonId],
        set: {
          status: "completed",
          bestAccuracy: sql`greatest(${s.lessonProgress.bestAccuracy}, ${sc.accuracy})`,
          attempts: sql`${s.lessonProgress.attempts} + 1`,
          completedAt: sql`coalesce(${s.lessonProgress.completedAt}, ${now.toISOString()}::timestamptz)`,
          lastAttemptAt: now,
        },
      });

    const fin = await finishActivity(q, ctx, lesson.lang, day, { amount: xpAmount, source: "lesson", refId: lesson.id }, {
      lesson: 1,
      new_word: applied.newWords,
      speak: applied.speakCount,
      listening: lesson.kind === "listening" ? 1 : 0,
    });
    if (fin.awarded) {
      await q
        .update(s.lessonProgress)
        .set({ xpEarned: sql`${s.lessonProgress.xpEarned} + ${fin.awarded}` })
        .where(and(eq(s.lessonProgress.userId, ctx.userId), eq(s.lessonProgress.lessonId, lesson.id)));
    }

    // Course position moves forward as lessons of a higher level are completed.
    if (levelIndex(lesson.level) > levelIndex(enr.level as Level)) {
      await q.update(s.enrollments).set({ level: lesson.level }).where(eq(s.enrollments.id, enr.id));
    }

    const done = await completedLessonIds(q, ctx.userId, lesson.lang);
    const next = pickNextLesson(lesson.lang, (levelIndex(lesson.level) > levelIndex(enr.level as Level) ? lesson.level : enr.level) as Level, new Set(done.keys()), ctx.plan);

    return {
      kind: "lesson" as const,
      lessonId: lesson.id,
      correct: sc.correct,
      total: sc.total,
      accuracy: sc.accuracy,
      xp: fin.awarded,
      firstCompletion,
      newWords: applied.newWords,
      streak: fin.streak.streak,
      streakExtended: fin.streak.extended,
      freezesUsed: fin.streak.freezesUsed,
      dailyXp: fin.dXp,
      dailyGoal: ctx.dailyGoalXp,
      durationSec: Math.round(Math.max(0, Math.min(sub.durationMs, 4 * 3600_000)) / 1000),
      achievements: fin.achievements,
      missions: fin.missions,
      toReview: applied.toReview.slice(0, 8),
      resolvedTags: applied.resolvedTags,
      nextLessonId: next && !next.locked ? next.lesson.id : null,
    };
  });
}

// ─── Reviews ─────────────────────────────────────────────────────────────

export const REVIEW_SESSION_SIZE = 15;

export type ReviewPlanItem = { cardId: string; variant: string };

export async function dueCards(q: DB, userId: string, lang: LangCode, limit = REVIEW_SESSION_SIZE, now = new Date()) {
  return q
    .select({ id: s.srsCards.id, kind: s.srsCards.kind, refId: s.srsCards.refId, state: s.srsCards.state, due: s.srsCards.due })
    .from(s.srsCards)
    .where(and(eq(s.srsCards.userId, userId), eq(s.srsCards.language, lang), eq(s.srsCards.suspended, false), lte(s.srsCards.due, now)))
    .orderBy(asc(s.srsCards.due))
    .limit(limit);
}

export async function startReview(ctx: LearnerCtx, lang: LangCode, seed: string) {
  const db = await getDb();
  const cards = await dueCards(db, ctx.userId, lang);
  const plan: ReviewPlanItem[] = [];
  const exercises: Exercise[] = [];
  for (const c of cards) {
    const variant = chooseVariant(c, seed);
    if (!variant) continue;
    const ex = buildReviewExercise(c, variant, seed);
    if (!ex) continue;
    plan.push({ cardId: c.id, variant });
    exercises.push(ex);
  }
  return { plan, exercises };
}

export type ReviewSubmission = { lang: LangCode; seed: string; plan: ReviewPlanItem[]; answers: SubmittedAnswer[]; durationMs: number };

export async function completeReview(ctx: LearnerCtx, sub: ReviewSubmission, now = new Date()): Promise<SessionSummary> {
  const db = await getDb();
  const ids = [...new Set(sub.plan.map((p) => p.cardId))].slice(0, REVIEW_SESSION_SIZE * 2);
  if (!ids.length) throw new LearningError("incomplete");
  const cards = await db.select().from(s.srsCards).where(and(eq(s.srsCards.userId, ctx.userId), eq(s.srsCards.language, sub.lang), inArray(s.srsCards.id, ids)));
  const byId = new Map(cards.map((c) => [c.id, c]));
  const exercises: Exercise[] = [];
  for (const p of sub.plan) {
    const card = byId.get(p.cardId);
    if (!card) continue; // someone else's card or deleted: ignore
    const ex = buildReviewExercise(card as ReviewCard, p.variant, sub.seed);
    if (ex) exercises.push(ex);
  }
  const graded = gradeAll(exercises, sub.answers);
  const sc = score(graded);
  if (!graded.some((g) => !g.skipped)) throw new LearningError("incomplete");
  const enr = await getEnrollment(db, ctx.userId, sub.lang);
  const day = today(ctx, now);

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const applied = await applyGraded(q, ctx, graded, { source: "review", lang: sub.lang, baseLevel: (enr?.level ?? "prea1") as Level, cardPolicy: "review", now });
    const drillCount = graded.filter((g) => !g.skipped && byId.get(g.exercise.id)?.kind === "drill").length;
    const fin = await finishActivity(q, ctx, sub.lang, day, { amount: sc.correct + 2, source: "review", refId: null }, {
      review: graded.filter((g) => !g.skipped).length,
      mistake_practice: drillCount > 0 ? 1 : 0,
      speak: applied.speakCount,
    });
    const next = await nextLessonFor(q, ctx, sub.lang);
    return {
      kind: "review" as const,
      correct: sc.correct,
      total: sc.total,
      accuracy: sc.accuracy,
      xp: fin.awarded,
      firstCompletion: false,
      newWords: 0,
      streak: fin.streak.streak,
      streakExtended: fin.streak.extended,
      freezesUsed: fin.streak.freezesUsed,
      dailyXp: fin.dXp,
      dailyGoal: ctx.dailyGoalXp,
      durationSec: Math.round(Math.max(0, Math.min(sub.durationMs, 4 * 3600_000)) / 1000),
      achievements: fin.achievements,
      missions: fin.missions,
      toReview: applied.toReview.slice(0, 8),
      resolvedTags: applied.resolvedTags,
      nextLessonId: next && !next.locked ? next.lesson.id : null,
    };
  });
}

// ─── Targeted practice from mistakes ─────────────────────────────────────

export function practiceExercises(lang: LangCode, tag: string, level: Level, seed: string) {
  if (!practiceAvailable(lang, tag, level)) return null;
  return buildPracticeExercises(lang, tag, level, seed);
}

export type PracticeSubmission = { lang: LangCode; tag: string; seed: string; answers: SubmittedAnswer[]; durationMs: number };

export async function completePractice(ctx: LearnerCtx, sub: PracticeSubmission, now = new Date()): Promise<SessionSummary> {
  const db = await getDb();
  const enr = await getEnrollment(db, ctx.userId, sub.lang);
  if (!enr) throw new LearningError("not_enrolled");
  const exercises = practiceExercises(sub.lang, sub.tag, enr.level as Level, sub.seed);
  if (!exercises) throw new LearningError("not_found");
  const graded = gradeAll(exercises, sub.answers);
  const sc = score(graded);
  if (!graded.some((g) => !g.skipped)) throw new LearningError("incomplete");
  const day = today(ctx, now);
  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const applied = await applyGraded(q, ctx, graded, { source: "practice", lang: sub.lang, baseLevel: enr.level as Level, cardPolicy: "learn", now });
    const fin = await finishActivity(q, ctx, sub.lang, day, { amount: 5 + sc.correct, source: "practice", refId: sub.tag }, { mistake_practice: 1 });
    const next = await nextLessonFor(q, ctx, sub.lang);
    return {
      kind: "practice" as const,
      correct: sc.correct,
      total: sc.total,
      accuracy: sc.accuracy,
      xp: fin.awarded,
      firstCompletion: false,
      newWords: applied.newWords,
      streak: fin.streak.streak,
      streakExtended: fin.streak.extended,
      freezesUsed: fin.streak.freezesUsed,
      dailyXp: fin.dXp,
      dailyGoal: ctx.dailyGoalXp,
      durationSec: Math.round(Math.max(0, Math.min(sub.durationMs, 4 * 3600_000)) / 1000),
      achievements: fin.achievements,
      missions: fin.missions,
      toReview: applied.toReview.slice(0, 8),
      resolvedTags: applied.resolvedTags,
      nextLessonId: next && !next.locked ? next.lesson.id : null,
    };
  });
}

// ─── Placement ───────────────────────────────────────────────────────────

export type PlacementAnswer = { id: string; choice: number | null };

export function gradePlacement(lang: LangCode, answers: PlacementAnswer[]) {
  const items = getCourse(lang).placement;
  const byId = new Map(items.map((i) => [i.id, i]));
  const seen = new Set<string>();
  const history: { id: string; correct: boolean }[] = [];
  for (const a of answers) {
    const item = byId.get(a.id);
    if (!item || seen.has(a.id)) continue;
    seen.add(a.id);
    history.push({ id: a.id, correct: a.choice !== null && a.choice === item.answer });
    if (history.length >= placementLength(items)) break;
  }
  const rating = placementRating(items, history);
  const max = courseMaxLevel(lang);
  return { history, rating, level: placementLevel(rating, max), capped: placementLevel(rating, "c2") !== placementLevel(rating, max), courseMax: max };
}

export async function savePlacement(ctx: LearnerCtx, lang: LangCode, answers: PlacementAnswer[], now = new Date()) {
  const result = gradePlacement(lang, answers);
  if (result.history.length < Math.min(6, getCourse(lang).placement.length)) throw new LearningError("incomplete");
  const db = await getDb();
  const enr = await getEnrollment(db, ctx.userId, lang);
  if (!enr) throw new LearningError("not_enrolled");
  const achievements = await db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    await q.insert(s.placementResults).values({
      userId: ctx.userId,
      language: lang,
      level: result.level,
      details: { rating: Math.round(result.rating * 10) / 10, answered: result.history.length, correct: result.history.filter((h) => h.correct).length, capped: result.capped },
    });
    await q.update(s.enrollments).set({ level: result.level, placementLevel: result.level, placementTakenAt: now }).where(eq(s.enrollments.id, enr.id));
    // Seed the learner model with the placement estimate; few attempts so lessons can correct it quickly.
    for (const skill of ["vocabulary", "grammar", "reading", "listening", "writing", "speaking"] as const) {
      await q
        .insert(s.skillEstimates)
        .values({ userId: ctx.userId, language: lang, skill, rating: result.rating, attempts: 2, updatedAt: now })
        .onConflictDoUpdate({ target: [s.skillEstimates.userId, s.skillEstimates.language, s.skillEstimates.skill], set: { rating: result.rating, attempts: 2, updatedAt: now } });
    }
    return checkAchievements(q, ctx.userId);
  });
  return { ...result, achievements };
}

// ─── Read models for pages ───────────────────────────────────────────────

export async function weakSpots(q: DB, userId: string, lang: LangCode, limit = 3) {
  return q
    .select({ tag: s.mistakes.tag, occurrences: sql<number>`sum(${s.mistakes.occurrences})`.mapWith(Number), patterns: count() })
    .from(s.mistakes)
    .where(and(eq(s.mistakes.userId, userId), eq(s.mistakes.language, lang), isNull(s.mistakes.resolvedAt)))
    .groupBy(s.mistakes.tag)
    .orderBy(desc(sql`sum(${s.mistakes.occurrences})`))
    .limit(limit);
}

export async function skillEstimates(q: DB, userId: string, lang: LangCode) {
  return q.select().from(s.skillEstimates).where(and(eq(s.skillEstimates.userId, userId), eq(s.skillEstimates.language, lang)));
}

export async function homeData(ctx: LearnerCtx, lang: LangCode, now = new Date()) {
  const db = await getDb();
  const day = today(ctx, now);
  const [enr, dXp, due, missions, weak, skills, next, done] = await Promise.all([
    getEnrollment(db, ctx.userId, lang),
    dailyXp(db, ctx.userId, day),
    dueCount(db, ctx.userId, lang, now),
    ensureMissions(db, ctx, lang, day),
    weakSpots(db, ctx.userId, lang),
    skillEstimates(db, ctx.userId, lang),
    nextLessonFor(db, ctx, lang),
    completedLessonIds(db, ctx.userId, lang),
  ]);
  return { day, enrollment: enr, dailyXp: dXp, due, missions: missions.map((m) => missionView(m, ctx.dailyGoalXp)), weak, skills, next, completedCount: done.size };
}

export async function cardsMastery(q: DB, userId: string, lang: LangCode) {
  const rows = await q
    .select({ state: s.srsCards.state, stability: s.srsCards.stability })
    .from(s.srsCards)
    .where(and(eq(s.srsCards.userId, userId), eq(s.srsCards.language, lang), eq(s.srsCards.kind, "vocab")));
  return { words: rows.length, mastered: rows.filter((r) => isMastered({ state: r.state as CardState, stability: r.stability })).length };
}

export { ACHIEVEMENTS, LANGS };
