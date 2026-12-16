/**
 * AI tutor orchestration against real PostgreSQL with a scripted test double in
 * place of Claude (tests never call the network). Verifies consent/config gates,
 * quotas, persistence, mistakes → weak spots, XP, simulations and evaluation.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { createAccount } from "@/server/services/accounts";
import { enroll, weakSpots, type LearnerCtx } from "@/server/services/learning";
import { beginSpokenTurn, endConversation, loadConversation, sendTutorMessage, startConversation, tutorQuota, type TutorModel, type TutorUser } from "@/server/services/tutor";
import { SCENE_START, type Evaluation, type TutorTurn } from "@/lib/ai/prompts";
import { AiError } from "@/lib/ai/client";

type Call = { system: string; messages: { role: string; content: string }[] };

function scripted(turns: Partial<TutorTurn>[] = [], opts: { failStream?: boolean } = {}): TutorModel & { calls: Call[] } {
  const calls: Call[] = [];
  let i = 0;
  const next = (system: string, messages: Call["messages"]): TutorTurn => {
    calls.push({ system, messages });
    const t = turns[i++] ?? {};
    return { reply: "Great! And what do you do?", replyTranslation: "Harika! Peki ne iş yapıyorsun?", corrections: [], newWords: [], objectivesMet: [], ...t };
  };
  return {
    calls,
    available: () => true,
    async turn(system, messages) {
      return next(system, messages);
    },
    async streamTurn(system, messages, _key, onReply) {
      const t = next(system, messages);
      // The reply arrives in small pieces, as it would from the API.
      for (let k = 0; k < t.reply.length; k += 7) onReply(t.reply.slice(k, k + 7));
      if (opts.failStream) throw new AiError("refused");
      return t;
    },
    async evaluate(system, transcript) {
      calls.push({ system, messages: [{ role: "user", content: transcript }] });
      const e: Evaluation = {
        summary: "İyi iş.",
        cefr: "a2",
        scores: { task: 90, fluency: 70, accuracy: 60, vocabulary: 140 },
        objectives: [{ index: 0, met: true, note: "Sipariş verdin." }, { index: 7, met: true, note: "invalid index" }],
        strengths: ["Net sorular"],
        improvements: ["Tanımlıkları kullan"],
        usefulPhrases: [{ phrase: "Could I get…?", meaning: "…alabilir miyim?" }],
      };
      return e;
    },
  };
}

let user: TutorUser;
let other: TutorUser;

async function makeUser(email: string): Promise<TutorUser> {
  const r = await createAccount({ email, password: "a long enough sentence", displayName: "Ada", locale: "tr", timezone: "Europe/Istanbul" });
  if (!r.ok) throw new Error(r.error);
  await enroll(await getDb(), r.userId, "en", "us");
  const ctx: LearnerCtx = { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 30, plan: "free", aiAvailable: true };
  return { ctx, displayName: "Ada", settings: { aiConsent: true, tutorPersona: "friendly", correctionIntensity: "balanced", explanationMode: "native", twinName: "Pip" } };
}

beforeAll(async () => {
  user = await makeUser("tutor@example.com");
  other = await makeUser("other@example.com");
});

describe("AI tutor", () => {
  it("refuses honestly when not configured or without consent", async () => {
    const off = { ...scripted(), available: () => false };
    await expect(startConversation(user, "en", null, off)).rejects.toMatchObject({ code: "not_configured" });
    await expect(startConversation({ ...user, settings: { ...user.settings, aiConsent: false } }, "en", null, scripted())).rejects.toMatchObject({ code: "consent" });
  });

  it("runs a free conversation, stores corrections as mistakes and awards capped XP", async () => {
    const model = scripted([
      {
        corrections: [
          { original: "I am work in bank", corrected: "I work in a bank", explanation: "Geniş zamanda 'am' kullanılmaz.", tag: "be-verb", severity: "major" },
          { original: "bank", corrected: "a bank", explanation: "Tekil sayılabilir isimden önce 'a'.", tag: "articles", severity: "minor" },
          { original: "x", corrected: "x", explanation: "no-op", tag: "articles", severity: "minor" },
          { original: "foo", corrected: "bar", explanation: "Unknown tag", tag: "made-up-tag", severity: "minor" },
        ],
        newWords: [{ term: "colleague", meaning: "iş arkadaşı" }],
      },
    ]);
    const now = new Date("2026-12-14T09:00:00Z");
    const id = await startConversation(user, "en", null, model, now);
    expect(model.calls).toHaveLength(0); // free chat opens without a model call

    const r = await sendTutorMessage(user, id, "  I am work in bank  ", model, now);
    expect(r.user.content).toBe("I am work in bank");
    expect(r.user.corrections?.map((c) => c.tag)).toEqual(["be-verb", "articles", "word-choice"]); // no-op dropped, unknown tag normalized
    expect(r.assistant.translation).toContain("Harika");
    expect(r.xp).toBe(2);

    const call = model.calls[0];
    expect(call.system).toContain("You are Pip");
    expect(call.system).toContain("American English");
    expect(call.messages.at(-1)).toEqual({ role: "user", content: "<learner_message>\nI am work in bank\n</learner_message>" });

    const db = await getDb();
    const spots = await weakSpots(db, user.ctx.userId, "en");
    expect(spots.map((w) => w.tag)).toEqual(expect.arrayContaining(["be-verb", "articles"]));
    const [m] = await db.select().from(s.mistakes).where(and(eq(s.mistakes.userId, user.ctx.userId), eq(s.mistakes.tag, "be-verb")));
    expect(m.source).toBe("tutor");

    // Second turn: history alternates and replays earlier messages.
    await sendTutorMessage(user, id, "I work in a bank.", model, now);
    expect(model.calls[1].messages.map((x) => x.role)).toEqual(["user", "assistant", "user"]);
    const loaded = await loadConversation(db, user.ctx.userId, id);
    expect(loaded?.messages.map((x) => x.role)).toEqual(["user", "assistant", "user", "assistant"]);

    const quota = await tutorQuota(db, user.ctx, now);
    expect(quota.messagesLeft).toBe(quota.messagesLimit - 2);
  });

  it("isolates conversations between users", async () => {
    const model = scripted();
    const id = await startConversation(user, "en", null, model);
    await expect(sendTutorMessage(other, id, "hello", model)).rejects.toBeInstanceOf(AiError);
    expect(await loadConversation(await getDb(), other.ctx.userId, id)).toBeNull();
  });

  it("enforces the daily message quota", async () => {
    const db = await getDb();
    const now = new Date("2026-12-15T09:00:00Z");
    const q = await tutorQuota(db, other.ctx, now);
    await db.insert(s.usageCounters).values({ userId: other.ctx.userId, day: "2026-12-15", kind: "ai_message", count: q.messagesLimit });
    const model = scripted();
    const id = await startConversation(other, "en", null, model, now);
    await expect(sendTutorMessage(other, id, "hello", model, now)).rejects.toMatchObject({ code: "quota" });
    expect(model.calls).toHaveLength(0);
  });

  it("runs a simulation: opener, objectives, evaluation, XP and the daily simulation limit", async () => {
    const model = scripted([{ reply: "Hi! What can I get you?", objectivesMet: [] }, { objectivesMet: [0, 9] }, { objectivesMet: [0, 1] }, { objectivesMet: [0, 1, 2] }]);
    const now = new Date("2026-12-16T09:00:00Z");
    const id = await startConversation(user, "en", "cafe-order", model, now);
    expect(model.calls[0].messages).toEqual([{ role: "user", content: SCENE_START }]);
    expect(model.calls[0].system).toContain("Role-play simulation");

    // Free plan: one simulation per day.
    await expect(startConversation(user, "en", "hotel-checkin", model, now)).rejects.toMatchObject({ code: "quota" });

    const db = await getDb();
    let loaded = await loadConversation(db, user.ctx.userId, id);
    expect(loaded?.messages[0]).toMatchObject({ role: "assistant", content: "Hi! What can I get you?" });

    const t1 = await sendTutorMessage(user, id, "Hello, a coffee please.", model, now);
    expect(t1.objectivesMet).toEqual([0]); // out-of-range index dropped
    // The scene start is replayed so the API sees user → assistant → user.
    expect(model.calls[1].messages.map((x) => x.role)).toEqual(["user", "assistant", "user"]);
    await sendTutorMessage(user, id, "Large, with milk.", model, now);
    await sendTutorMessage(user, id, "How much is it? Here you are.", model, now);
    loaded = await loadConversation(db, user.ctx.userId, id);
    expect(loaded?.objectivesMet).toEqual([0, 1, 2]);

    const end = await endConversation(user, id, model, now);
    expect(end.evaluated).toBe(true);
    expect(end.evaluation?.scores.vocabulary).toBe(100); // clamped
    expect(end.evaluation?.objectives).toHaveLength(1);
    expect(end.evaluation?.overall).toBe(Math.round(90 * 0.3 + 70 * 0.25 + 60 * 0.25 + 100 * 0.2));
    expect(end.xp).toBeGreaterThan(10);
    await expect(sendTutorMessage(user, id, "one more", model, now)).rejects.toBeInstanceOf(AiError);
    // Ending twice is idempotent and awards nothing.
    expect((await endConversation(user, id, model, now)).xp).toBe(0);
  });

  it("streams a spoken turn, then stores it like a typed one", async () => {
    const model = scripted([
      { reply: "Nice! What do you like about it?", corrections: [{ original: "I likes", corrected: "I like", explanation: "I ile 'like' kullanılır.", tag: "third-person-s", severity: "major" }] },
      { reply: "Sounds fun." },
    ]);
    const now = new Date("2026-12-17T09:00:00Z");
    const id = await startConversation(user, "en", null, model, now);
    const deltas: string[] = [];
    const turn = await beginSpokenTurn(user, id, "i likes my job", model, now);
    expect(model.calls).toHaveLength(0); // checks only: nothing is called or stored before run()
    const r = await turn.run((d) => deltas.push(d));
    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.join("")).toBe("Nice! What do you like about it?");
    expect(r.assistant.content).toBe("Nice! What do you like about it?");
    expect(r.user.corrections?.map((c) => c.tag)).toEqual(["third-person-s"]);
    expect(r.xp).toBe(2);
    // The model is told the message was spoken; the system prompt explains what that means.
    expect(model.calls[0].messages.at(-1)?.content).toBe('<learner_message mode="spoken">\ni likes my job\n</learner_message>');
    expect(model.calls[0].system).toContain('mode="spoken"');

    const db = await getDb();
    const [m] = await db.select().from(s.mistakes).where(and(eq(s.mistakes.userId, user.ctx.userId), eq(s.mistakes.tag, "third-person-s")));
    expect(m.source).toBe("tutor");
    // A later typed turn replays the spoken one unchanged (keeps the cached prefix valid).
    await sendTutorMessage(user, id, "I like the people.", model, now);
    expect(model.calls[1].messages.map((x) => x.content)).toEqual([
      '<learner_message mode="spoken">\ni likes my job\n</learner_message>',
      "Nice! What do you like about it?",
      "<learner_message>\nI like the people.\n</learner_message>",
    ]);
  });

  it("refuses a spoken turn before streaming, and stores nothing when the model fails mid-stream", async () => {
    const now = new Date("2026-12-18T09:00:00Z");
    const id = await startConversation(user, "en", null, scripted(), now);
    await expect(beginSpokenTurn({ ...user, settings: { ...user.settings, aiConsent: false } }, id, "hello", scripted(), now)).rejects.toMatchObject({ code: "consent" });
    await expect(beginSpokenTurn(user, id, "hello", { ...scripted(), available: () => false }, now)).rejects.toMatchObject({ code: "not_configured" });
    await expect(beginSpokenTurn(other, id, "hello", scripted(), now)).rejects.toBeInstanceOf(AiError);
    await expect(beginSpokenTurn(user, id, "   ", scripted(), now)).rejects.toBeInstanceOf(AiError);

    const failing = scripted([], { failStream: true });
    const before = await tutorQuota(await getDb(), user.ctx, now);
    const deltas: string[] = [];
    const turn = await beginSpokenTurn(user, id, "hello there", failing, now);
    await expect(turn.run((d) => deltas.push(d))).rejects.toMatchObject({ code: "refused" });
    expect(deltas.join("")).toBe("Great! And what do you do?"); // already streamed: the client must discard it
    const loaded = await loadConversation(await getDb(), user.ctx.userId, id);
    expect(loaded?.messages).toEqual([]);
    expect((await tutorQuota(await getDb(), user.ctx, now)).messagesLeft).toBe(before.messagesLeft); // no usage counted
  });

  it("caps a streamed reply at the stored length", async () => {
    const long = "word ".repeat(600).trim();
    const id = await startConversation(user, "en", null, scripted());
    const deltas: string[] = [];
    const r = await (await beginSpokenTurn(user, id, "tell me a story", scripted([{ reply: long }]))).run((d) => deltas.push(d));
    expect(deltas.join("").length).toBe(2000);
    expect(r.assistant.content).toBe(deltas.join("").trim());
  });

  it("does not evaluate (or reward) a conversation that is too short", async () => {
    const model = scripted();
    const id = await startConversation(user, "en", null, model);
    await sendTutorMessage(user, id, "Hi", model);
    const end = await endConversation(user, id, model);
    expect(end).toEqual({ evaluated: false, evaluation: null, xp: 0 });
  });
});
