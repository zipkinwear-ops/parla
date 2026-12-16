/**
 * GDPR/KVKK data rights against a real embedded PostgreSQL:
 * settings updates, consent audit trail, full export, and cascading deletion.
 */
import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getCourse } from "@/content/registry";
import { buildLessonExercises } from "@/lib/learning/exercises";
import { createAccount, deleteAccount, exportUserData, setConsents, updateProfile } from "@/server/services/accounts";
import { completeLesson, enroll, type LearnerCtx } from "@/server/services/learning";
import { wrong } from "../helpers/answers";

async function learnerWithHistory(email: string) {
  const r = await createAccount({ email, password: "correct horse battery staple", displayName: "Data Subject", locale: "en", timezone: "Europe/Berlin" });
  if (!r.ok) throw new Error(r.error);
  const db = await getDb();
  await enroll(db, r.userId, "en", "uk");
  const ctx: LearnerCtx = { userId: r.userId, timezone: "Europe/Berlin", dailyGoalXp: 20, plan: "free" };
  // A grammar lesson: its drills carry error tags, so wrong answers become tracked mistakes.
  const lesson = getCourse("en").units.flatMap((u) => u.lessons).find((l) => l.kind === "grammar" && l.level === "prea1")!;
  const seed = "data-rights";
  // Wrong answers produce mistakes and drill cards, so the export has something in every learning table.
  const answers = buildLessonExercises(lesson.id, seed).map(wrong).filter((a) => a !== null);
  await completeLesson(ctx, { lessonId: lesson.id, seed, answers, durationMs: 60_000 });
  return r.userId;
}

describe("account data rights", () => {
  it("updates profile and settings, logging only real consent changes", async () => {
    const userId = await learnerWithHistory("settings@example.com");
    const db = await getDb();
    await updateProfile(db, userId, { displayName: "  Renamed  ", settings: { dailyGoalXp: 50, tutorPersona: "business", correctionIntensity: "thorough", uiLocale: "tr" } });
    await setConsents(db, userId, { ai: true, voice: false, analytics: false, marketing: false });
    await setConsents(db, userId, { ai: true });
    const [u] = await db.select().from(s.users).where(eq(s.users.id, userId));
    const [st] = await db.select().from(s.userSettings).where(eq(s.userSettings.userId, userId));
    expect(u.displayName).toBe("Renamed");
    expect(st).toMatchObject({ dailyGoalXp: 50, tutorPersona: "business", correctionIntensity: "thorough", uiLocale: "tr", aiConsent: true, voiceConsent: false });
    const events = await db.select().from(s.consentEvents).where(eq(s.consentEvents.userId, userId));
    // terms + age at signup, then a single "ai granted" — unchanged values are not re-logged.
    expect(events.map((e) => `${e.kind}:${e.granted}`).sort()).toEqual(["age_confirmed:true", "ai:true", "terms_privacy:true"]);
  });

  it("exports every personal table and never secrets", async () => {
    const userId = await learnerWithHistory("export@example.com");
    const data = await exportUserData(userId);
    expect(data).not.toBeNull();
    const json = JSON.stringify(data);
    const [u] = await (await getDb()).select().from(s.users).where(eq(s.users.id, userId));
    expect(json).not.toContain(u.passwordHash);
    expect(json).not.toContain("passwordHash");
    expect(data!.user.email).toBe("export@example.com");
    expect(data!.lessonProgress).toHaveLength(1);
    expect(data!.exerciseAttempts.length).toBeGreaterThan(5);
    expect(data!.srsCards.length).toBeGreaterThan(0);
    expect(data!.mistakes.length).toBeGreaterThan(0);
    expect(data!.consentEvents.length).toBeGreaterThanOrEqual(2);
    expect(data!.enrollments[0]).toMatchObject({ language: "en", variant: "uk" });
    // Sessions are listed without their identifiers.
    for (const sess of data!.activeSessions) expect(Object.keys(sess)).not.toContain("id");
  });

  it("deletes the account and all its data only with the right password", async () => {
    const userId = await learnerWithHistory("delete@example.com");
    const db = await getDb();
    expect(await deleteAccount(userId, "not the password")).toEqual({ ok: false, error: "password" });
    expect((await db.select().from(s.users).where(eq(s.users.id, userId))).length).toBe(1);

    expect(await deleteAccount(userId, "correct horse battery staple")).toEqual({ ok: true });
    const tables = [s.userSettings, s.userStats, s.consentEvents, s.enrollments, s.lessonProgress, s.exerciseAttempts, s.srsCards, s.mistakes, s.xpEvents, s.dailyMissions, s.skillEstimates] as const;
    for (const t of tables) {
      const rows = await db.select().from(t).where(eq(t.userId, userId));
      expect(rows).toHaveLength(0);
    }
    expect(await exportUserData(userId)).toBeNull();
  });
});
