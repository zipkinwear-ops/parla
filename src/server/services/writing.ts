import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { getCourse, langOf } from "@/content/registry";
import { isLang, isLevel, type LangCode } from "@/content/types";
import type { WritingPrompt } from "@/content/types";
import { PLANS } from "@/lib/billing/plans";
import { isIntensity, personaById } from "@/lib/ai/personas";
import { AiError, structured } from "@/lib/ai/client";
import { sanitizeWriting, WritingFeedbackSchema, writingSystemPrompt, type WritingFeedback } from "@/lib/ai/prompts";
import { finishActivity, getEnrollment, noteMistake, today, type LearnerCtx } from "./learning";
import type { TutorUser } from "./tutor";

/** Writing academy: prompts per language, AI feedback, mistakes → weak spots. */

export type WritingModel = { available(): boolean; review(system: string, text: string, userKey: string): Promise<WritingFeedback> };

export const claudeWriting: WritingModel = {
  available: () => !!process.env.ANTHROPIC_API_KEY,
  review: (system, text, userKey) =>
    structured({ schema: WritingFeedbackSchema, system, messages: [{ role: "user", content: `<learner_text>\n${text}\n</learner_text>` }], maxTokens: 16000, effort: "medium", userKey }),
};

export type StoredFeedback = WritingFeedback & { overall: number };

export function writingPrompt(id: string): WritingPrompt | undefined {
  const lang = langOf(id);
  return isLang(lang) ? getCourse(lang).writing.find((w) => w.id === id) : undefined;
}

export function writingPrompts(lang: LangCode): WritingPrompt[] {
  return getCourse(lang).writing;
}

export function countWords(text: string, lang: LangCode): number {
  // Chinese has no spaces: count Han characters (≈ words for task length purposes).
  if (lang === "zh") return [...text.replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, "")].length;
  return text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function lengthWindow(p: WritingPrompt) {
  return { min: Math.max(5, Math.floor(p.minWords * 0.5)), max: p.maxWords * 2 };
}

const userKey = (userId: string) => createHash("sha256").update(`parla:${userId}`).digest("hex").slice(0, 32);

export async function writingQuota(q: DB, ctx: LearnerCtx, now = new Date()) {
  const limit = PLANS[ctx.plan].limits.writingFeedbackPerDay;
  const [r] = await q
    .select({ n: s.usageCounters.count })
    .from(s.usageCounters)
    .where(and(eq(s.usageCounters.userId, ctx.userId), eq(s.usageCounters.day, today(ctx, now)), eq(s.usageCounters.kind, "writing")));
  return { left: Math.max(0, limit - (r?.n ?? 0)), limit };
}

export async function submitWriting(user: TutorUser, promptId: string, textRaw: string, model: WritingModel = claudeWriting, now = new Date()) {
  if (!model.available()) throw new AiError("not_configured");
  if (!user.settings.aiConsent) throw new AiError("consent");
  const prompt = writingPrompt(promptId);
  if (!prompt) throw new AiError("invalid_output", "unknown prompt");
  const lang = langOf(prompt.id) as LangCode;
  const text = textRaw.replace(/\r\n/g, "\n").trim().slice(0, 12_000);
  const words = countWords(text, lang);
  const win = lengthWindow(prompt);
  if (words < win.min || words > win.max) throw new AiError("invalid_output", "length");
  const db = await getDb();
  if ((await writingQuota(db, user.ctx, now)).left <= 0) throw new AiError("quota");

  const enr = await getEnrollment(db, user.ctx.userId, lang);
  const st = user.settings;
  const profile = {
    lang,
    variant: enr?.variant ?? null,
    level: enr && isLevel(enr.level) ? enr.level : ("prea1" as const),
    persona: personaById(st.tutorPersona),
    intensity: isIntensity(st.correctionIntensity) ? st.correctionIntensity : ("balanced" as const),
    explanationMode: (st.explanationMode === "mixed" || st.explanationMode === "target" ? st.explanationMode : "native") as "native" | "mixed" | "target",
    twinName: st.twinName,
    weakTags: [],
  };
  const system = writingSystemPrompt(profile, { title: prompt.title.en, prompt: prompt.prompt.en, kind: prompt.kind, level: prompt.level, minWords: prompt.minWords, maxWords: prompt.maxWords, checklist: prompt.checklist });
  const feedback = sanitizeWriting(await model.review(system, text, userKey(user.ctx.userId)), lang, prompt.checklist.length);

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    const [row] = await q.insert(s.writingSubmissions).values({ userId: user.ctx.userId, language: lang, promptId: prompt.id, text, feedback, score: feedback.overall, createdAt: now }).returning({ id: s.writingSubmissions.id });
    for (const c of feedback.corrections) {
      await noteMistake(q, user.ctx.userId, lang, { tag: c.tag, source: "writing", original: c.original, corrected: c.corrected, explanation: c.explanation }, now);
    }
    await q
      .insert(s.usageCounters)
      .values({ userId: user.ctx.userId, day: today(user.ctx, now), kind: "writing", count: 1 })
      .onConflictDoUpdate({ target: [s.usageCounters.userId, s.usageCounters.day, s.usageCounters.kind], set: { count: sql`${s.usageCounters.count} + 1` } });
    const fin = await finishActivity(q, user.ctx, lang, today(user.ctx, now), { amount: 10 + Math.round(feedback.overall / 10), source: "writing", refId: String(row.id) }, { writing: 1 });
    return { id: row.id, feedback, words, xp: fin.awarded };
  });
}

export async function listSubmissions(q: DB, userId: string, promptId: string, limit = 10) {
  const rows = await q
    .select()
    .from(s.writingSubmissions)
    .where(and(eq(s.writingSubmissions.userId, userId), eq(s.writingSubmissions.promptId, promptId)))
    .orderBy(desc(s.writingSubmissions.createdAt))
    .limit(limit);
  return rows.map((r) => ({ id: r.id, text: r.text, score: r.score, feedback: r.feedback as StoredFeedback | null, createdAt: r.createdAt }));
}

export async function bestScores(q: DB, userId: string, lang: LangCode) {
  const rows = await q
    .select({ promptId: s.writingSubmissions.promptId, score: s.writingSubmissions.score })
    .from(s.writingSubmissions)
    .where(and(eq(s.writingSubmissions.userId, userId), eq(s.writingSubmissions.language, lang)));
  const out: Record<string, number> = {};
  for (const r of rows) out[r.promptId] = Math.max(out[r.promptId] ?? 0, Math.round(r.score ?? 0));
  return out;
}
