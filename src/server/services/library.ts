import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { getCourse } from "@/content/registry";
import { isLang, type LangCode, type Level, type ListeningItem, type ReadingText } from "@/content/types";
import { levelAllowed } from "@/lib/billing/plans";
import { initialRating, updateRating } from "@/lib/learning/learner-model";
import { finishActivity, getEnrollment, LearningError, today, type LearnerCtx } from "@/server/services/learning";

/**
 * Library: graded readings and listening pieces with comprehension questions.
 * Answers are checked on the server; the client receives questions without
 * the answer key and learns the correct options only after submitting.
 */
export type LibraryKind = "reading" | "listening";

export function readingById(id: string): ReadingText | undefined {
  const lang = id.slice(0, 2);
  return isLang(lang) ? getCourse(lang).readings.find((r) => r.id === id) : undefined;
}

export function listeningById(id: string): ListeningItem | undefined {
  const lang = id.slice(0, 2);
  return isLang(lang) ? getCourse(lang).listening.find((l) => l.id === id) : undefined;
}

export function libraryFor(lang: LangCode) {
  const c = getCourse(lang);
  return { readings: c.readings, listening: c.listening };
}

/** Questions without the answer key, safe to send to the browser. */
export function publicQuestions(item: ReadingText | ListeningItem) {
  return item.questions.map((q) => ({ q: q.q, options: q.options }));
}

export type LibraryResult = { correct: number; total: number; at: Date };

/** Latest result per item (all rows of one submission share one timestamp). */
export async function libraryProgress(q: DB, userId: string, lang: LangCode): Promise<Record<string, LibraryResult>> {
  const rows = await q
    .select({ item: s.exerciseAttempts.lessonId, source: s.exerciseAttempts.source, correct: s.exerciseAttempts.correct, at: s.exerciseAttempts.createdAt })
    .from(s.exerciseAttempts)
    .where(and(eq(s.exerciseAttempts.userId, userId), eq(s.exerciseAttempts.language, lang), eq(s.exerciseAttempts.exerciseType, "comprehension")))
    .orderBy(desc(s.exerciseAttempts.createdAt));
  const out: Record<string, LibraryResult> = {};
  for (const r of rows) {
    if (!r.item) continue;
    const cur = out[r.item];
    if (!cur) out[r.item] = { correct: r.correct ? 1 : 0, total: 1, at: r.at };
    else if (cur.at.getTime() === r.at.getTime()) {
      cur.total += 1;
      if (r.correct) cur.correct += 1;
    }
  }
  return out;
}

export type ComprehensionOutcome = {
  results: { correct: boolean; answer: number }[];
  correct: number;
  total: number;
  xp: number;
  firstTime: boolean;
  newAchievements: string[];
};

export async function submitComprehension(
  ctx: LearnerCtx,
  input: { kind: LibraryKind; id: string; answers: number[] },
  now = new Date(),
): Promise<ComprehensionOutcome> {
  const item = input.kind === "reading" ? readingById(input.id) : listeningById(input.id);
  if (!item) throw new LearningError("not_found");
  if (!levelAllowed(ctx.plan, item.level)) throw new LearningError("locked");
  const lang = item.lang;
  const qs = item.questions;
  if (input.answers.length !== qs.length) throw new LearningError("incomplete");
  input.answers.forEach((a, i) => {
    if (!Number.isInteger(a) || a < 0 || a >= qs[i].options.length) throw new LearningError("incomplete");
  });

  const db = await getDb();
  const enr = await getEnrollment(db, ctx.userId, lang);
  if (!enr) throw new LearningError("not_enrolled");
  const results = qs.map((q, i) => ({ correct: input.answers[i] === q.answer, answer: q.answer }));
  const correct = results.filter((r) => r.correct).length;
  const day = today(ctx, now);

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [prior] = await q
      .select({ id: s.exerciseAttempts.id })
      .from(s.exerciseAttempts)
      .where(and(eq(s.exerciseAttempts.userId, ctx.userId), eq(s.exerciseAttempts.lessonId, item.id), eq(s.exerciseAttempts.source, input.kind)))
      .limit(1);
    const firstTime = !prior;

    await q.insert(s.exerciseAttempts).values(
      results.map((r, i) => ({
        userId: ctx.userId,
        language: lang,
        source: input.kind,
        lessonId: item.id,
        exerciseType: "comprehension",
        itemRef: `${item.id}#${i}`,
        skill: input.kind,
        correct: r.correct,
        answer: String(input.answers[i]),
        createdAt: now,
      })),
    );

    // Learner model: each question is one observation of reading/listening at the item's level.
    const [est] = await q
      .select()
      .from(s.skillEstimates)
      .where(and(eq(s.skillEstimates.userId, ctx.userId), eq(s.skillEstimates.language, lang), eq(s.skillEstimates.skill, input.kind)));
    let rating = est?.rating ?? initialRating(enr.level as Level);
    let attempts = est?.attempts ?? 0;
    for (const r of results) {
      rating = updateRating(rating, attempts, item.level, r.correct);
      attempts += 1;
    }
    await q
      .insert(s.skillEstimates)
      .values({ userId: ctx.userId, language: lang, skill: input.kind, rating, attempts, updatedAt: now })
      .onConflictDoUpdate({ target: [s.skillEstimates.userId, s.skillEstimates.language, s.skillEstimates.skill], set: { rating, attempts, updatedAt: now } });

    // First completion earns the most; re-reading still counts, capped per day by source.
    const amount = firstTime ? 5 + 2 * correct : correct;
    const fin = await finishActivity(q, ctx, lang, day, { amount, source: input.kind, refId: item.id }, { [input.kind]: 1 });
    return { results, correct, total: qs.length, xp: fin.awarded, firstTime, newAchievements: fin.achievements.map((a) => a.id) };
  });
}
