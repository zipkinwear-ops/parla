/** Speaking lab: consent gate, server-side scoring, minimal-pair confusions → mistakes, XP. */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { createAccount } from "@/server/services/accounts";
import { enroll, type LearnerCtx } from "@/server/services/learning";
import { pronunciationSet, recordPronunciation, speakingStats, SpeakingError } from "@/server/services/speaking";

let ctx: LearnerCtx & { voiceConsent: boolean };

beforeAll(async () => {
  const r = await createAccount({ email: "speaker@example.com", password: "a long enough sentence", displayName: "Su", locale: "tr", timezone: "Europe/Istanbul" });
  if (!r.ok) throw new Error(r.error);
  await enroll(await getDb(), r.userId, "en", "us");
  ctx = { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 30, plan: "free", voiceConsent: true };
});

describe("speaking lab", () => {
  it("requires voice consent and a target from the set", async () => {
    await expect(recordPronunciation({ ...ctx, voiceConsent: false }, { setId: "en.pr.th", target: "think", transcript: "think" })).rejects.toMatchObject({ code: "consent" });
    await expect(recordPronunciation(ctx, { setId: "en.pr.th", target: "anything else", transcript: "x" })).rejects.toBeInstanceOf(SpeakingError);
    await expect(recordPronunciation(ctx, { setId: "nope", target: "think", transcript: "think" })).rejects.toBeInstanceOf(SpeakingError);
  });

  it("scores on the server and stores text + score only", async () => {
    const set = pronunciationSet("en.pr.th")!;
    const sentence = set.sentences[0];
    const r = await recordPronunciation(ctx, { setId: set.id, target: sentence, transcript: sentence.toLowerCase().replace(/[.!?]/g, "") });
    expect(r.score).toBe(100);
    expect(r.confusedWith).toBeNull();
    expect(r.xp).toBe(2);
    const half = await recordPronunciation(ctx, { setId: set.id, target: "I think three of them are thirsty.", transcript: "I tink tree of them are thirsty" });
    expect(half.score).toBeLessThan(100);
    expect(half.words.filter((w) => !w.ok).map((w) => w.word)).toEqual(["think", "three"]);
    const db = await getDb();
    const rows = await db.select().from(s.pronunciationAttempts).where(eq(s.pronunciationAttempts.userId, ctx.userId));
    expect(rows).toHaveLength(2);
    expect(rows[0].method).toBe("browser-asr");
    expect(Object.keys(rows[0])).not.toContain("audio");
  });

  it("turns a minimal-pair confusion into a tagged mistake", async () => {
    const r = await recordPronunciation(ctx, { setId: "en.pr.th", target: "think", transcript: "tink" });
    expect(r.confusedWith).toBe("tink");
    const db = await getDb();
    const [m] = await db.select().from(s.mistakes).where(and(eq(s.mistakes.userId, ctx.userId), eq(s.mistakes.tag, "th-sound")));
    expect(m).toMatchObject({ source: "pronunciation", original: "tink", corrected: "think" });
    const stats = await speakingStats(db, ctx.userId, "en");
    expect(stats["en.pr.th"].attempts).toBe(3);
    expect(stats["en.pr.vw"].attempts).toBe(0);
  });
});
