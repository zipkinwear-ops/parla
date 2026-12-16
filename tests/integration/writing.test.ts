/** Writing tutor with a scripted test double (no network): gates, length window, quota, feedback storage, mistakes, XP. */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { createAccount } from "@/server/services/accounts";
import { enroll } from "@/server/services/learning";
import { countWords, listSubmissions, submitWriting, writingPrompt, writingQuota, type WritingModel } from "@/server/services/writing";
import type { TutorUser } from "@/server/services/tutor";
import type { WritingFeedback } from "@/lib/ai/prompts";

let user: TutorUser;
const calls: string[] = [];
const model: WritingModel = {
  available: () => true,
  async review(system, text) {
    calls.push(system + "\n" + text);
    const f: WritingFeedback = {
      summary: "Açık ve anlaşılır.",
      cefr: "a1",
      scores: { task: 80, coherence: 70, grammar: 120, vocabulary: 50 },
      checklist: [{ index: 0, met: true, note: "Doğru." }, { index: 9, met: false, note: "out of range" }],
      corrections: [{ original: "I has", corrected: "I have", explanation: "I ile have kullanılır.", tag: "third-person-s", severity: "major" }],
      improved: "My name is Ada and I have a cat.",
      nextSteps: ["Bağlaç kullan."],
    };
    return f;
  },
};
const text = "My name is Ada. I am thirty years old and I live in Izmir. I has a cat and a small garden. I work in a bank but I like music and swimming a lot.";

beforeAll(async () => {
  const r = await createAccount({ email: "writer@example.com", password: "a long enough sentence", displayName: "Ada", locale: "tr", timezone: "Europe/Istanbul" });
  if (!r.ok) throw new Error(r.error);
  await enroll(await getDb(), r.userId, "en", "uk");
  user = { ctx: { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 30, plan: "free" }, displayName: "Ada", settings: { aiConsent: true, tutorPersona: "teacher", correctionIntensity: "thorough", explanationMode: "native", twinName: "Pip" } };
});

describe("writing tutor", () => {
  it("counts words per script", () => {
    expect(countWords("I live in Izmir.", "en")).toBe(4);
    expect(countWords("我住在北京。", "zh")).toBe(5);
  });

  it("gates on configuration, consent and length", async () => {
    await expect(submitWriting(user, "en.w.intro", text, { ...model, available: () => false })).rejects.toMatchObject({ code: "not_configured" });
    await expect(submitWriting({ ...user, settings: { ...user.settings, aiConsent: false } }, "en.w.intro", text, model)).rejects.toMatchObject({ code: "consent" });
    await expect(submitWriting(user, "en.w.intro", "Too short.", model)).rejects.toMatchObject({ code: "invalid_output" });
    expect(calls).toHaveLength(0);
  });

  it("stores clamped feedback, records mistakes and enforces the daily quota", async () => {
    const r = await submitWriting(user, "en.w.intro", text, model);
    expect(r.feedback.scores.grammar).toBe(100);
    expect(r.feedback.checklist).toHaveLength(1);
    expect(r.feedback.corrections[0].tag).toBe("third-person-s");
    expect(r.xp).toBeGreaterThanOrEqual(10);
    expect(calls[0]).toContain("British English");
    expect(calls[0]).toContain("<learner_text>");
    const db = await getDb();
    const [m] = await db.select().from(s.mistakes).where(and(eq(s.mistakes.userId, user.ctx.userId), eq(s.mistakes.source, "writing")));
    expect(m).toMatchObject({ original: "I has", corrected: "I have" });
    expect((await listSubmissions(db, user.ctx.userId, "en.w.intro"))[0].feedback?.improved).toContain("I have a cat");
    expect((await writingQuota(db, user.ctx)).left).toBe(0); // free: 1 per day
    await expect(submitWriting(user, "en.w.intro", text, model)).rejects.toMatchObject({ code: "quota" });
    expect(writingPrompt("en.w.intro")?.checklist.length).toBeGreaterThan(0);
  });
});
