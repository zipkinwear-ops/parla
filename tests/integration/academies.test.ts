/**
 * Academies: every curated reference exists, and progress is computed only
 * from what the learner actually did.
 */
import { describe, expect, it } from "vitest";
import { getDb, schema as s } from "@/db";
import { ACADEMIES, academyById } from "@/content/academies";
import { getCourse } from "@/content/registry";
import { LANGS } from "@/content/types";
import { buildLessonExercises } from "@/lib/learning/exercises";
import { createAccount } from "@/server/services/accounts";
import { academiesFor, buildAcademyView, doneSets } from "@/server/services/academies";
import { completeLesson, enroll, type LearnerCtx } from "@/server/services/learning";
import { perfect } from "../helpers/answers";

describe("academy catalogue", () => {
  it("only references content that exists", () => {
    for (const a of ACADEMIES) {
      for (const [lang, items] of Object.entries(a.items)) {
        const c = getCourse(lang as (typeof LANGS)[number]);
        for (const id of items.units ?? []) expect(c.units.some((u) => u.id === id), `${a.id}: ${id}`).toBe(true);
        for (const id of items.writing ?? []) expect(c.writing.some((w) => w.id === id), `${a.id}: ${id}`).toBe(true);
        for (const id of items.readings ?? []) expect(c.readings.some((r) => r.id === id), `${a.id}: ${id}`).toBe(true);
        for (const id of items.listening ?? []) expect(c.listening.some((l) => l.id === id), `${a.id}: ${id}`).toBe(true);
      }
    }
  });

  it("gives every language at least one academy with content", () => {
    const empty = { lessons: new Set<string>(), scenarios: new Set<string>(), writing: new Set<string>(), library: new Set<string>() };
    for (const lang of LANGS) {
      const totals = ACADEMIES.map((a) => buildAcademyView(a, lang, "ultimate", empty).progress.total);
      expect(Math.max(...totals), lang).toBeGreaterThan(0);
      expect(totals.every((t) => t >= 0)).toBe(true);
    }
  });

  it("without AI leaves out role-plays and writing feedback, and still teaches every language", () => {
    const empty = { lessons: new Set<string>(), scenarios: new Set<string>(), writing: new Set<string>(), library: new Set<string>() };
    for (const lang of LANGS) {
      const views = ACADEMIES.map((a) => buildAcademyView(a, lang, "ultimate", empty, false));
      expect(views.every((v) => v.scenarios.length === 0 && v.writing.length === 0)).toBe(true);
      expect(Math.max(...views.map((v) => v.progress.total)), lang).toBeGreaterThan(0);
    }
  });
});

describe("academy progress", () => {
  it("starts at zero, counts real completions and respects plan locks", async () => {
    const r = await createAccount({ email: "academy@example.com", password: "correct horse battery staple", displayName: "Aca", locale: "tr" });
    if (!r.ok) throw new Error(r.error);
    const db = await getDb();
    await enroll(db, r.userId, "en", "us");
    const ctx: LearnerCtx = { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 20, plan: "free" };

    const before = await academiesFor(db, r.userId, "en", "free");
    expect(before.every((v) => v.progress.done === 0)).toBe(true);

    const conv = academyById("conversation")!;
    const firstUnit = getCourse("en").units.find((u) => u.id === conv.items.en!.units![0])!;
    const lesson = firstUnit.lessons[0];
    await completeLesson(ctx, { lessonId: lesson.id, seed: "a", answers: buildLessonExercises(lesson.id, "a").map(perfect).filter((x) => x !== null), durationMs: 60_000 });
    await db.insert(s.writingSubmissions).values({ userId: r.userId, language: "en", promptId: "en.w.intro", text: "Hello, I am Aca." });

    const view = buildAcademyView(conv, "en", "free", await doneSets(db, r.userId, "en"));
    expect(view.progress.done).toBe(2);
    expect(view.units[0]).toMatchObject({ done: 1, nextLessonId: firstUnit.lessons[1].id, allowed: true });
    expect(view.writing.find((w) => w.prompt.id === "en.w.intro")?.done).toBe(true);

    const business = buildAcademyView(academyById("business")!, "en", "free", await doneSets(db, r.userId, "en"));
    expect(business.units.every((u) => !u.allowed)).toBe(true); // B1+ needs Plus
    expect(business.readings.find((x) => x.item.id === "en.r.email-landlord")?.allowed).toBe(false); // A2
    const plus = buildAcademyView(academyById("business")!, "en", "plus", await doneSets(db, r.userId, "en"));
    expect(plus.units.every((u) => u.allowed)).toBe(true);

    const grammar = buildAcademyView(academyById("grammar")!, "en", "free", await doneSets(db, r.userId, "en"));
    expect(grammar.grammar.length).toBe(getCourse("en").grammar.length);
  });
});
