/**
 * End-to-end service tests against a real (embedded, in-memory) PostgreSQL:
 * registration → enrollment → lessons → FSRS cards → reviews → mistakes →
 * targeted practice → placement. Uses the same migrations as production.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getCourse } from "@/content/registry";
import { courseCoverage } from "@/content/coverage";
import { buildLessonExercises, gradeAll } from "@/lib/learning/exercises";
import { authenticate, createAccount, setConsents } from "@/server/services/accounts";
import {
  completeLesson,
  completePractice,
  completeReview,
  enroll,
  gradePlacement,
  homeData,
  LearningError,
  nextLessonFor,
  practiceExercises,
  savePlacement,
  startReview,
  type LearnerCtx,
} from "@/server/services/learning";
import { perfect, wrong } from "../helpers/answers";
import { nextPlacementItem } from "@/lib/learning/placement";

let ctx: LearnerCtx;

/** Simulate the client's adaptive test: the next item depends on previous correctness. */
function adaptive(lang: "en" | "es", knows: (level: string) => boolean) {
  const items = getCourse(lang).placement;
  const history: { id: string; correct: boolean }[] = [];
  const answers: { id: string; choice: number | null }[] = [];
  for (let item = nextPlacementItem(items, history); item; item = nextPlacementItem(items, history)) {
    const ok = knows(item.level);
    answers.push({ id: item.id, choice: ok ? item.answer : null });
    history.push({ id: item.id, correct: ok });
  }
  return answers;
}
const firstLesson = getCourse("en").units[0].lessons[0];

beforeAll(async () => {
  await getDb();
  const r = await createAccount({ email: "Learner@Example.com", password: "a long enough sentence", displayName: "Ada", locale: "tr", timezone: "Europe/Istanbul" });
  if (!r.ok) throw new Error(r.error);
  ctx = { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 30, plan: "free" };
  const db = await getDb();
  await enroll(db, ctx.userId, "en", "us");
});

describe("accounts", () => {
  it("normalizes email, rejects duplicates and authenticates", async () => {
    const dup = await createAccount({ email: " learner@example.com ", password: "another long sentence", displayName: "X", locale: "en" });
    expect(dup).toEqual({ ok: false, error: "email_taken" });
    expect(await authenticate("LEARNER@example.com", "a long enough sentence")).toBe(ctx.userId);
    expect(await authenticate("learner@example.com", "wrong password here")).toBeNull();
    expect(await authenticate("nobody@example.com", "a long enough sentence")).toBeNull();
  });

  it("creates settings, stats and an auditable consent trail", async () => {
    const db = await getDb();
    const [st] = await db.select().from(s.userStats).where(eq(s.userStats.userId, ctx.userId));
    expect(st.totalXp).toBe(0);
    await setConsents(db, ctx.userId, { ai: true, voice: false });
    await setConsents(db, ctx.userId, { ai: true }); // no change → no new event
    const events = await db.select().from(s.consentEvents).where(eq(s.consentEvents.userId, ctx.userId));
    expect(events.map((e) => `${e.kind}:${e.granted}`).sort()).toEqual(["age_confirmed:true", "ai:true", "terms_privacy:true"]);
  });
});

describe("lesson completion", () => {
  it("starts at the first lesson", async () => {
    const db = await getDb();
    const next = await nextLessonFor(db, ctx, "en");
    expect(next?.lesson.id).toBe(firstLesson.id);
    expect(next?.locked).toBe(false);
  });

  it("re-grades on the server and persists progress, cards, XP, streak and missions", async () => {
    const seed = "seed-1";
    const exercises = buildLessonExercises(firstLesson.id, seed);
    const answers = exercises.map(perfect).filter((a) => a !== null);
    const now = new Date("2026-12-10T10:00:00Z");
    const sum = await completeLesson(ctx, { lessonId: firstLesson.id, seed, answers, durationMs: 120_000 }, now);
    expect(sum.accuracy).toBe(1);
    expect(sum.firstCompletion).toBe(true);
    expect(sum.xp).toBeGreaterThan(10);
    expect(sum.newWords).toBe(firstLesson.vocabIds.length);
    expect(sum.streak).toBe(1);
    expect(sum.achievements.map((a) => a.id)).toContain("first-steps");
    expect(sum.nextLessonId).toBe(getCourse("en").units[0].lessons[1].id);

    const db = await getDb();
    const [lp] = await db.select().from(s.lessonProgress).where(and(eq(s.lessonProgress.userId, ctx.userId), eq(s.lessonProgress.lessonId, firstLesson.id)));
    expect(lp.status).toBe("completed");
    expect(lp.xpEarned).toBe(sum.xp);
    const cards = await db.select().from(s.srsCards).where(eq(s.srsCards.userId, ctx.userId));
    expect(cards.length).toBe(firstLesson.vocabIds.length);
    expect(cards.every((c) => c.due > now)).toBe(true);
    const [st] = await db.select().from(s.userStats).where(eq(s.userStats.userId, ctx.userId));
    expect(st.totalXp).toBe(sum.xp);
    expect(st.lastActiveDay).toBe("2026-12-10");
    const missions = await db.select().from(s.dailyMissions).where(eq(s.dailyMissions.userId, ctx.userId));
    expect(missions).toHaveLength(3);
    expect(missions.find((m) => m.kind === "xp")?.progress).toBe(Math.min(30, sum.xp));
  });

  it("gives reduced XP on repeats and never trusts client-claimed correctness", async () => {
    const seed = "seed-2";
    const exercises = buildLessonExercises(firstLesson.id, seed);
    const answers = exercises.map(wrong).filter((a) => a !== null);
    const sum = await completeLesson(ctx, { lessonId: firstLesson.id, seed, answers, durationMs: 60_000 }, new Date("2026-12-10T11:00:00Z"));
    expect(sum.accuracy).toBe(0);
    expect(sum.firstCompletion).toBe(false);
    expect(sum.toReview.length).toBeGreaterThan(0);
    const db = await getDb();
    const [lp] = await db.select().from(s.lessonProgress).where(and(eq(s.lessonProgress.userId, ctx.userId), eq(s.lessonProgress.lessonId, firstLesson.id)));
    expect(lp.bestAccuracy).toBe(1); // best is kept
    expect(lp.attempts).toBe(2);
  });

  it("rejects mostly-empty submissions and locked levels", async () => {
    await expect(completeLesson(ctx, { lessonId: firstLesson.id, seed: "x", answers: [], durationMs: 1 })).rejects.toBeInstanceOf(LearningError);
    const b1 = getCourse("en").units.find((u) => u.level === "b1")!.lessons[0];
    await expect(completeLesson(ctx, { lessonId: b1.id, seed: "x", answers: [], durationMs: 1 })).rejects.toMatchObject({ code: "locked" });
  });

  it("extends the streak on the next calendar day in the learner's timezone", async () => {
    const lesson = getCourse("en").units[0].lessons[1];
    const seed = "seed-3";
    const answers = buildLessonExercises(lesson.id, seed).map(perfect).filter((a) => a !== null);
    // 22:30 UTC on Dec 10 is already Dec 11 in Istanbul (UTC+3).
    const sum = await completeLesson(ctx, { lessonId: lesson.id, seed, answers, durationMs: 90_000 }, new Date("2026-12-10T22:30:00Z"));
    expect(sum.streak).toBe(2);
    expect(sum.streakExtended).toBe(true);
  });
});

describe("mistakes → practice → resolution", () => {
  it("records tagged grammar mistakes and builds targeted practice from them", async () => {
    const grammarLesson = getCourse("en").units.flatMap((u) => u.lessons).find((l) => l.kind === "grammar" && l.level === "prea1")!;
    const seed = "g-1";
    const exercises = buildLessonExercises(grammarLesson.id, seed);
    const answers = exercises.map(wrong).filter((a) => a !== null);
    await completeLesson(ctx, { lessonId: grammarLesson.id, seed, answers, durationMs: 100_000 }, new Date("2026-12-11T09:00:00Z"));
    const db = await getDb();
    const ms = await db.select().from(s.mistakes).where(eq(s.mistakes.userId, ctx.userId));
    expect(ms.length).toBeGreaterThan(0);
    const tag = ms[0].tag;
    const home = await homeData(ctx, "en", new Date("2026-12-11T09:05:00Z"));
    expect(home.weak[0].tag).toBeDefined();

    // Failed drills became review cards (mistakes feed reviews).
    const drillCards = await db.select().from(s.srsCards).where(and(eq(s.srsCards.userId, ctx.userId), eq(s.srsCards.kind, "drill")));
    expect(drillCards.length).toBeGreaterThan(0);

    const ex = practiceExercises("en", tag, "prea1", "p-1");
    expect(ex && ex.length).toBeGreaterThanOrEqual(4);
    const sum = await completePractice(ctx, { lang: "en", tag, seed: "p-1", answers: ex!.map(perfect).filter((a) => a !== null), durationMs: 50_000 }, new Date("2026-12-11T09:10:00Z"));
    expect(sum.accuracy).toBe(1);
    expect(sum.resolvedTags).toContain(tag);
    const open = await db.select().from(s.mistakes).where(and(eq(s.mistakes.userId, ctx.userId), eq(s.mistakes.tag, tag)));
    expect(open.every((m) => m.resolvedAt !== null)).toBe(true);
  });
});

describe("reviews", () => {
  it("serves due cards and reschedules them after a review session", async () => {
    // Pretend time passed: make every card due.
    const db = await getDb();
    await db.update(s.srsCards).set({ due: new Date("2026-12-01T00:00:00Z") }).where(eq(s.srsCards.userId, ctx.userId));
    const { plan, exercises } = await startReview(ctx, "en", "r-1");
    expect(plan.length).toBeGreaterThan(0);
    expect(exercises.map((e) => e.id)).toEqual(plan.map((p) => p.cardId));
    const answers = exercises.map(perfect).filter((a) => a !== null);
    const now = new Date("2026-12-12T08:00:00Z");
    const sum = await completeReview(ctx, { lang: "en", seed: "r-1", plan, answers, durationMs: 80_000 }, now);
    expect(sum.correct).toBe(plan.length);
    const reviewed = await db.select().from(s.srsCards).where(eq(s.srsCards.userId, ctx.userId));
    const touched = reviewed.filter((c) => plan.some((p) => p.cardId === c.id));
    expect(touched.every((c) => c.due > now)).toBe(true);
  });

  it("ignores cards that belong to someone else", async () => {
    const other = await createAccount({ email: "other@example.com", password: "yet another sentence", displayName: "O", locale: "en" });
    if (!other.ok) throw new Error();
    const db = await getDb();
    const [card] = await db.select().from(s.srsCards).where(eq(s.srsCards.userId, ctx.userId)).limit(1);
    const octx = { ...ctx, userId: other.userId };
    await enroll(db, other.userId, "en", "us");
    await expect(
      completeReview(octx, { lang: "en", seed: "z", plan: [{ cardId: card.id, variant: "meaning" }], answers: [{ id: card.id, value: 0 }], durationMs: 1 }),
    ).rejects.toBeInstanceOf(LearningError);
  });
});

describe("placement", () => {
  it("grades on the server and caps the level to the course", () => {
    // Spanish content currently ends at A2: a perfect run is capped there, not placed higher.
    const all = gradePlacement("es", adaptive("es", () => true));
    expect(all.level).toBe(courseCoverage("es").to);
    expect(all.capped).toBe(true);
    const none = gradePlacement("en", adaptive("en", () => false));
    expect(none.level).toBe("prea1");
    const top = gradePlacement("en", adaptive("en", () => true));
    expect(["c1", "c2"]).toContain(top.level);
    const mid = gradePlacement("en", adaptive("en", (lvl) => ["prea1", "a1", "a2", "b1"].includes(lvl)));
    expect(["a2", "b1", "b2"]).toContain(mid.level);
  });

  it("stores the result and moves the course position", async () => {
    const db = await getDb();
    const r = await createAccount({ email: "placed@example.com", password: "placement sentence ok", displayName: "P", locale: "tr" });
    if (!r.ok) throw new Error();
    const pctx: LearnerCtx = { userId: r.userId, timezone: "UTC", dailyGoalXp: 20, plan: "plus" };
    await enroll(db, r.userId, "en", "uk");
    const answers = adaptive("en", (lvl) => ["prea1", "a1", "a2"].includes(lvl));
    const res = await savePlacement(pctx, "en", answers);
    expect(["a1", "a2", "b1"]).toContain(res.level);
    expect(res.achievements.map((a) => a.id)).toContain("placement");
    const next = await nextLessonFor(db, pctx, "en");
    expect(next?.lesson.level).toBe(res.level);
  });
});

it("grading helper sanity: wrong() never grades correct", () => {
  const ex = buildLessonExercises(firstLesson.id, "s");
  expect(gradeAll(ex, ex.map(wrong).filter((a) => a !== null)).filter((g) => g.correct)).toEqual([]);
});
