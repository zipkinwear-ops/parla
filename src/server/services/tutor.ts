import "server-only";
import { createHash } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import type { LangCode } from "@/content/types";
import { isLevel } from "@/content/types";
import { scenarioById, type Scenario } from "@/content/scenarios";
import { PLANS } from "@/lib/billing/plans";
import { isIntensity, personaById } from "@/lib/ai/personas";
import { AiError, streamStructured, structured } from "@/lib/ai/client";
import {
  EvaluationSchema,
  evaluationSystemPrompt,
  learnerTurn,
  overallScore,
  sanitizeEvaluation,
  sanitizeTurn,
  SCENE_START,
  SpokenTurnSchema,
  transcriptForEvaluation,
  tutorSystemPrompt,
  TutorTurnSchema,
  type Evaluation,
  type TutorProfile,
  type TutorTurn,
} from "@/lib/ai/prompts";
import { finishActivity, getEnrollment, noteMistake, today, weakSpots, type LearnerCtx } from "./learning";

/**
 * AI language twin: free conversation and role-play simulations.
 * The model is injected so the orchestration (quotas, persistence, mistakes,
 * XP) is tested without network; production uses Claude via `claudeTutor`.
 */

type Msg = { role: "user" | "assistant"; content: string };

export type TutorModel = {
  available(): boolean;
  turn(system: string, messages: Msg[], userKey: string): Promise<TutorTurn>;
  /** A spoken turn: `onReply` receives the reply text while the rest of the turn is generated. */
  streamTurn(system: string, messages: Msg[], userKey: string, onReply: (delta: string) => void): Promise<TutorTurn>;
  evaluate(system: string, transcript: string, userKey: string): Promise<Evaluation>;
};

export const claudeTutor: TutorModel = {
  available: () => !!process.env.ANTHROPIC_API_KEY,
  // Chat turns: low effort keeps latency down; evaluation gets more thought.
  turn: (system, messages, userKey) => structured({ schema: TutorTurnSchema, system, messages, maxTokens: 8000, effort: "low", userKey }),
  streamTurn: (system, messages, userKey, onReply) =>
    streamStructured({ schema: SpokenTurnSchema, system, messages, maxTokens: 8000, effort: "low", userKey, field: "reply", onField: onReply }),
  evaluate: (system, transcript, userKey) =>
    structured({ schema: EvaluationSchema, system, messages: [{ role: "user", content: transcript }], maxTokens: 12000, effort: "medium", userKey }),
};

export type TutorUser = {
  ctx: LearnerCtx;
  displayName: string;
  settings: { aiConsent: boolean; tutorPersona: string; correctionIntensity: string; explanationMode: string; twinName: string };
};

export const MAX_MESSAGE_CHARS = 600;
const HISTORY_TURNS = 24;
export const MIN_TURNS_FOR_EVALUATION = 3;

const userKey = (userId: string) => createHash("sha256").update(`parla:${userId}`).digest("hex").slice(0, 32);

// ─── Quotas ──────────────────────────────────────────────────────────────

export type UsageKind = "ai_message" | "simulation";

export async function usageToday(q: DB, ctx: LearnerCtx, kind: UsageKind, now = new Date()): Promise<number> {
  const [r] = await q
    .select({ n: s.usageCounters.count })
    .from(s.usageCounters)
    .where(and(eq(s.usageCounters.userId, ctx.userId), eq(s.usageCounters.day, today(ctx, now)), eq(s.usageCounters.kind, kind)));
  return r?.n ?? 0;
}

async function bumpUsage(q: DB, ctx: LearnerCtx, kind: UsageKind, now: Date) {
  await q
    .insert(s.usageCounters)
    .values({ userId: ctx.userId, day: today(ctx, now), kind, count: 1 })
    .onConflictDoUpdate({ target: [s.usageCounters.userId, s.usageCounters.day, s.usageCounters.kind], set: { count: sql`${s.usageCounters.count} + 1` } });
}

export function limitsFor(ctx: LearnerCtx) {
  const l = PLANS[ctx.plan].limits;
  return { messages: l.aiMessagesPerDay, simulations: l.simulationsPerDay };
}

export async function tutorQuota(q: DB, ctx: LearnerCtx, now = new Date()) {
  const lim = limitsFor(ctx);
  const [m, sim] = await Promise.all([usageToday(q, ctx, "ai_message", now), usageToday(q, ctx, "simulation", now)]);
  return { messagesLeft: Math.max(0, lim.messages - m), messagesLimit: lim.messages, simulationsLeft: Math.max(0, lim.simulations - sim), simulationsLimit: lim.simulations };
}

function assertReady(user: TutorUser, model: TutorModel) {
  if (!model.available()) throw new AiError("not_configured");
  if (!user.settings.aiConsent) throw new AiError("consent");
}

// ─── Profile ─────────────────────────────────────────────────────────────

async function buildProfile(q: DB, user: TutorUser, lang: LangCode, scenario?: Scenario): Promise<TutorProfile> {
  const enr = await getEnrollment(q, user.ctx.userId, lang);
  const weak = await weakSpots(q, user.ctx.userId, lang, 5);
  const st = user.settings;
  const mode = st.explanationMode === "mixed" || st.explanationMode === "target" ? st.explanationMode : "native";
  return {
    lang,
    variant: enr?.variant ?? null,
    level: enr && isLevel(enr.level) ? enr.level : "prea1",
    persona: personaById(st.tutorPersona),
    intensity: isIntensity(st.correctionIntensity) ? st.correctionIntensity : "balanced",
    explanationMode: mode,
    twinName: st.twinName || "Pip",
    weakTags: weak.map((w) => w.tag),
    scenario,
  };
}

// ─── Conversations ───────────────────────────────────────────────────────

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  corrections?: TutorTurn["corrections"];
  translation?: string;
  newWords?: TutorTurn["newWords"];
  createdAt: Date;
};

function toChat(m: typeof s.messages.$inferSelect): ChatMessage {
  const a = (m.analysis ?? {}) as Partial<{ corrections: TutorTurn["corrections"]; translation: string; newWords: TutorTurn["newWords"] }>;
  return { id: m.id, role: m.role === "user" ? "user" : "assistant", content: m.content, corrections: a.corrections, translation: a.translation, newWords: a.newWords, createdAt: m.createdAt };
}

async function ownedConversation(q: DB, userId: string, id: string) {
  const [c] = await q.select().from(s.conversations).where(and(eq(s.conversations.id, id), eq(s.conversations.userId, userId))).limit(1);
  return c ?? null;
}

export async function listConversations(q: DB, userId: string, lang: LangCode, limit = 20) {
  return q
    .select({ id: s.conversations.id, mode: s.conversations.mode, scenarioId: s.conversations.scenarioId, title: s.conversations.title, endedAt: s.conversations.endedAt, updatedAt: s.conversations.updatedAt, evaluation: s.conversations.evaluation })
    .from(s.conversations)
    .where(and(eq(s.conversations.userId, userId), eq(s.conversations.language, lang)))
    .orderBy(desc(s.conversations.updatedAt))
    .limit(limit);
}

export async function loadConversation(q: DB, userId: string, id: string) {
  const conv = await ownedConversation(q, userId, id);
  if (!conv) return null;
  const rows = await q.select().from(s.messages).where(eq(s.messages.conversationId, id)).orderBy(asc(s.messages.id));
  return { conv, messages: rows.map(toChat), objectivesMet: lastObjectives(rows) };
}

function lastObjectives(rows: (typeof s.messages.$inferSelect)[]): number[] {
  for (let i = rows.length - 1; i >= 0; i--) {
    const a = rows[i].analysis as { objectivesMet?: number[] } | null;
    if (rows[i].role === "assistant" && a?.objectivesMet) return a.objectivesMet;
  }
  return [];
}

export async function startConversation(user: TutorUser, lang: LangCode, scenarioId: string | null, model: TutorModel = claudeTutor, now = new Date()) {
  assertReady(user, model);
  const db = await getDb();
  const scenario = scenarioId ? scenarioById(scenarioId) : undefined;
  if (scenarioId && !scenario) throw new AiError("invalid_output", "unknown scenario");
  if (scenario && (await usageToday(db, user.ctx, "simulation", now)) >= limitsFor(user.ctx).simulations) throw new AiError("quota");

  const profile = await buildProfile(db, user, lang, scenario);
  let opener: TutorTurn | null = null;
  if (scenario) {
    // The scene opens with the partner's first line; if the model fails, no conversation is created.
    opener = sanitizeTurn(await model.turn(tutorSystemPrompt(profile), [{ role: "user", content: SCENE_START }], userKey(user.ctx.userId)), lang, scenario.objectives.length);
  }
  const id = await db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [c] = await q
      .insert(s.conversations)
      .values({ userId: user.ctx.userId, language: lang, mode: scenario ? "scenario" : "tutor", persona: profile.persona.id, scenarioId: scenario?.id ?? null, title: scenario ? scenario.title.en : "Free conversation", createdAt: now, updatedAt: now })
      .returning({ id: s.conversations.id });
    if (opener) {
      await q.insert(s.messages).values({ conversationId: c.id, role: "assistant", content: opener.reply, analysis: { translation: opener.replyTranslation, newWords: opener.newWords, objectivesMet: opener.objectivesMet }, createdAt: now });
      await bumpUsage(q, user.ctx, "simulation", now);
    }
    return c.id;
  });
  return id;
}

export type TurnResult = { user: ChatMessage; assistant: ChatMessage; xp: number; objectivesMet: number[]; messagesLeft: number };

const MAX_REPLY_CHARS = 2000;

type PreparedTurn = {
  conv: typeof s.conversations.$inferSelect;
  lang: LangCode;
  scenario: Scenario | undefined;
  messagesLeft: number;
  system: string;
  history: Msg[];
  text: string;
  spoken: boolean;
};

/** Every check that can refuse a turn, before the model is called. */
async function prepareTurn(user: TutorUser, conversationId: string, textRaw: string, model: TutorModel, now: Date, spoken: boolean): Promise<PreparedTurn> {
  assertReady(user, model);
  const text = textRaw.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_CHARS);
  if (!text) throw new AiError("invalid_output", "empty");
  const db = await getDb();
  const conv = await ownedConversation(db, user.ctx.userId, conversationId);
  if (!conv || conv.endedAt) throw new AiError("invalid_output", "conversation unavailable");
  const lang = conv.language as LangCode;
  const quota = await tutorQuota(db, user.ctx, now);
  if (quota.messagesLeft <= 0) throw new AiError("quota");

  const scenario = conv.scenarioId ? scenarioById(conv.scenarioId) : undefined;
  const profile = await buildProfile(db, user, lang, scenario);
  const rows = await db.select().from(s.messages).where(eq(s.messages.conversationId, conv.id)).orderBy(asc(s.messages.id));
  // Earlier turns are rebuilt exactly as they were first sent (spoken marker included), so the cached prefix stays valid.
  const history: Msg[] = rows.slice(-HISTORY_TURNS).map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.role === "user" ? learnerTurn(m.content, !!(m.analysis as { spoken?: boolean } | null)?.spoken) : m.content,
  }));
  if (scenario) history.unshift({ role: "user", content: SCENE_START });
  // The API expects alternating turns starting with the user.
  while (history.length && history[0].role === "assistant") history.shift();
  history.push({ role: "user", content: learnerTurn(text, spoken) });
  return { conv, lang, scenario, messagesLeft: quota.messagesLeft, system: tutorSystemPrompt(profile), history, text, spoken };
}

/** Stores a finished turn: both messages, corrections as mistakes, usage and XP. */
async function commitTurn(user: TutorUser, prep: PreparedTurn, raw: TutorTurn, now: Date): Promise<TurnResult> {
  const { conv, lang, scenario, text } = prep;
  const turn = sanitizeTurn(raw, lang, scenario?.objectives.length ?? 0);
  const db = await getDb();
  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [u] = await q
      .insert(s.messages)
      .values({ conversationId: conv.id, role: "user", content: text, analysis: prep.spoken ? { corrections: turn.corrections, spoken: true } : { corrections: turn.corrections }, createdAt: now })
      .returning();
    const [a] = await q
      .insert(s.messages)
      .values({ conversationId: conv.id, role: "assistant", content: turn.reply, analysis: { translation: turn.replyTranslation, newWords: turn.newWords, objectivesMet: turn.objectivesMet }, createdAt: now })
      .returning();
    await q.update(s.conversations).set({ updatedAt: now }).where(eq(s.conversations.id, conv.id));
    // Corrections feed the same mistake model as lessons → weak spots → targeted practice.
    for (const c of turn.corrections) {
      await noteMistake(q, user.ctx.userId, lang, { tag: c.tag, source: scenario ? "simulation" : "tutor", original: c.original, corrected: c.corrected, explanation: c.explanation }, now);
    }
    await bumpUsage(q, user.ctx, "ai_message", now);
    const day = today(user.ctx, now);
    const fin = await finishActivity(q, user.ctx, lang, day, { amount: 2, source: "tutor", refId: conv.id }, { tutor: 1 });
    return { user: toChat(u), assistant: toChat(a), xp: fin.awarded, objectivesMet: turn.objectivesMet, messagesLeft: prep.messagesLeft - 1 };
  });
}

export async function sendTutorMessage(user: TutorUser, conversationId: string, textRaw: string, model: TutorModel = claudeTutor, now = new Date()): Promise<TurnResult> {
  const prep = await prepareTurn(user, conversationId, textRaw, model, now, false);
  const raw = await model.turn(prep.system, prep.history, userKey(user.ctx.userId));
  return commitTurn(user, prep, raw, now);
}

/**
 * A spoken turn, streamed. Every check (configuration, consent, ownership,
 * quota) runs here, before anything is streamed, so a caller can answer it
 * with an ordinary HTTP error. `run` then streams the reply text through
 * `onReply` and stores the turn exactly like `sendTutorMessage`. If the model
 * fails or refuses, nothing is stored and `run` throws an AiError: text
 * already streamed must then be discarded by the client.
 */
export async function beginSpokenTurn(user: TutorUser, conversationId: string, textRaw: string, model: TutorModel = claudeTutor, now = new Date()) {
  const prep = await prepareTurn(user, conversationId, textRaw, model, now, true);
  return {
    run: async (onReply: (delta: string) => void): Promise<TurnResult> => {
      let sent = 0;
      const raw = await model.streamTurn(prep.system, prep.history, userKey(user.ctx.userId), (delta) => {
        // The stored reply is capped; never stream more than will be kept.
        const piece = delta.slice(0, Math.max(0, MAX_REPLY_CHARS - sent));
        sent += piece.length;
        if (piece) onReply(piece);
      });
      return commitTurn(user, prep, raw, now);
    },
  };
}

export type EndResult = { evaluated: boolean; evaluation: (Evaluation & { overall: number }) | null; xp: number };

export async function endConversation(user: TutorUser, conversationId: string, model: TutorModel = claudeTutor, now = new Date()): Promise<EndResult> {
  const db = await getDb();
  const conv = await ownedConversation(db, user.ctx.userId, conversationId);
  if (!conv) throw new AiError("invalid_output", "conversation unavailable");
  if (conv.endedAt) {
    const ev = conv.evaluation as (Evaluation & { overall: number }) | null;
    return { evaluated: !!ev, evaluation: ev, xp: 0 };
  }
  const rows = await db.select().from(s.messages).where(eq(s.messages.conversationId, conv.id)).orderBy(asc(s.messages.id));
  const learnerTurns = rows.filter((m) => m.role === "user").length;
  const lang = conv.language as LangCode;
  const scenario = conv.scenarioId ? scenarioById(conv.scenarioId) : undefined;

  let evaluation: (Evaluation & { overall: number }) | null = null;
  if (learnerTurns >= MIN_TURNS_FOR_EVALUATION && model.available() && user.settings.aiConsent) {
    const profile = await buildProfile(db, user, lang, scenario);
    const raw = await model.evaluate(evaluationSystemPrompt(profile), transcriptForEvaluation(rows.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })), profile.twinName), userKey(user.ctx.userId));
    const clean = sanitizeEvaluation(raw, scenario?.objectives.length ?? 0);
    evaluation = { ...clean, overall: overallScore(clean) };
  }

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [updated] = await q
      .update(s.conversations)
      .set({ endedAt: now, updatedAt: now, evaluation })
      .where(and(eq(s.conversations.id, conv.id), isNull(s.conversations.endedAt)))
      .returning({ id: s.conversations.id });
    if (!updated) return { evaluated: !!evaluation, evaluation, xp: 0 };
    let xp = 0;
    if (scenario && evaluation) {
      const fin = await finishActivity(q, user.ctx, lang, today(user.ctx, now), { amount: 10 + Math.round(evaluation.overall / 10), source: "simulation", refId: conv.id }, { simulation: 1 });
      xp = fin.awarded;
    }
    return { evaluated: !!evaluation, evaluation, xp };
  });
}
