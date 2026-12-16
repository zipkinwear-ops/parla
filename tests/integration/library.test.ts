/**
 * Library (graded readings + listening) against a real embedded PostgreSQL:
 * server-side grading, plan gating, XP caps, learner model and achievements.
 */
import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getCourse } from "@/content/registry";
import { createAccount } from "@/server/services/accounts";
import { achievementSnapshot, enroll, type LearnerCtx } from "@/server/services/learning";
import { libraryProgress, listeningById, publicQuestions, readingById, submitComprehension } from "@/server/services/library";

async function learner(email: string, plan: LearnerCtx["plan"] = "free"): Promise<LearnerCtx> {
  const r = await createAccount({ email, password: "correct horse battery staple", displayName: "Reader", locale: "tr" });
  if (!r.ok) throw new Error(r.error);
  await enroll(await getDb(), r.userId, "en", "us");
  return { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 20, plan };
}

const rightAnswers = (id: string) => (readingById(id) ?? listeningById(id))!.questions.map((q) => q.answer);

describe("library", () => {
  const readings = getCourse("en").readings;
  const first = readings.find((r) => r.level === "prea1")!;

  it("never sends the answer key to the client", () => {
    const qs = publicQuestions(first);
    expect(qs.length).toBe(first.questions.length);
    expect(JSON.stringify(qs)).not.toContain('"answer"');
  });

  it("grades on the server, rewards a first completion more, and records progress", async () => {
    const ctx = await learner("reader@example.com");
    const db = await getDb();
    const answers = rightAnswers(first.id);
    const wrongFirst = [...answers];
    wrongFirst[0] = (answers[0] + 1) % first.questions[0].options.length;

    const a = await submitComprehension(ctx, { kind: "reading", id: first.id, answers: wrongFirst });
    expect(a.firstTime).toBe(true);
    expect(a.correct).toBe(answers.length - 1);
    expect(a.results[0]).toEqual({ correct: false, answer: answers[0] });
    expect(a.xp).toBe(5 + 2 * (answers.length - 1));

    const b = await submitComprehension(ctx, { kind: "reading", id: first.id, answers }, new Date(Date.now() + 1000));
    expect(b.firstTime).toBe(false);
    expect(b.correct).toBe(answers.length);
    expect(b.xp).toBe(answers.length);

    const progress = await libraryProgress(db, ctx.userId, "en");
    expect(progress[first.id]).toMatchObject({ correct: answers.length, total: answers.length });

    const [est] = await db.select().from(s.skillEstimates).where(and(eq(s.skillEstimates.userId, ctx.userId), eq(s.skillEstimates.skill, "reading")));
    expect(est.attempts).toBe(answers.length * 2);
  });

  it("rejects incomplete or out-of-range answers and locked levels", async () => {
    const ctx = await learner("strict-reader@example.com");
    await expect(submitComprehension(ctx, { kind: "reading", id: first.id, answers: [0] })).rejects.toMatchObject({ code: "incomplete" });
    await expect(submitComprehension(ctx, { kind: "reading", id: first.id, answers: first.questions.map(() => 99) })).rejects.toMatchObject({ code: "incomplete" });
    await expect(submitComprehension(ctx, { kind: "reading", id: "en.r.missing", answers: [0] })).rejects.toMatchObject({ code: "not_found" });
    const b1 = readings.find((r) => r.level === "b1")!;
    await expect(submitComprehension(ctx, { kind: "reading", id: b1.id, answers: rightAnswers(b1.id) })).rejects.toMatchObject({ code: "locked" });
    // A listening id is not accepted as a reading.
    const l = getCourse("en").listening[0];
    await expect(submitComprehension(ctx, { kind: "reading", id: l.id, answers: rightAnswers(l.id) })).rejects.toMatchObject({ code: "not_found" });
  });

  it("counts completions for achievements even after the daily XP cap", async () => {
    const ctx = await learner("bookworm@example.com", "plus");
    const db = await getDb();
    const now = new Date("2026-12-10T09:00:00Z");
    let total = 0;
    for (const [i, r] of readings.slice(0, 6).entries()) {
      const out = await submitComprehension(ctx, { kind: "reading", id: r.id, answers: rightAnswers(r.id) }, new Date(now.getTime() + i * 1000));
      total += out.xp;
      if (i === 4) expect(out.newAchievements).toContain("bookworm");
    }
    expect(total).toBeLessThanOrEqual(40); // daily reading cap
    const snap = await achievementSnapshot(db, ctx.userId);
    expect(snap.readingsDone).toBe(6);

    const listening = getCourse("en").listening[0];
    await submitComprehension(ctx, { kind: "listening", id: listening.id, answers: rightAnswers(listening.id) }, now);
    expect((await achievementSnapshot(db, ctx.userId)).listeningsDone).toBe(1);
    const [mission] = await db.select().from(s.dailyMissions).where(and(eq(s.dailyMissions.userId, ctx.userId), eq(s.dailyMissions.kind, "listening")));
    if (mission) expect(mission.progress).toBeGreaterThanOrEqual(1);
  });
});
