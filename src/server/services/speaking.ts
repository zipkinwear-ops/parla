import "server-only";
import { and, avg, count, eq } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { getCourse, langOf, type PronunciationSet } from "@/content/registry";
import { isLang, LANGS, type LangCode } from "@/content/types";
import { normalize, speechMatch, type WordMatch } from "@/lib/learning/answer-check";
import { ttsLocale } from "@/content/languages";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { azureAssess, azureSpeechConfig, AssessmentUpstreamError, type Assessment } from "@/lib/speech/azure";
import { isAssessableWav, readWavHeader } from "@/lib/speech/wav";
import { finishActivity, getEnrollment, noteMistake, today, type LearnerCtx } from "./learning";

/**
 * Speaking & pronunciation lab. Two scoring paths, both storing only text +
 * scores (never audio) and feeding confusions into the mistake model:
 *  - browser-asr: the browser's speech recognition produces a transcript and
 *    the server re-scores it (intelligibility, not phonemes);
 *  - azure-pa: when the operator configured Azure AI Speech and the plan
 *    includes it, a 16 kHz WAV is forwarded once for word/phoneme-level
 *    assessment and discarded.
 */

export function pronunciationSet(id: string): PronunciationSet | undefined {
  const lang = langOf(id);
  if (!isLang(lang)) return undefined;
  return getCourse(lang).pronunciation.find((p) => p.id === id);
}

export function pronunciationSets(lang: LangCode): PronunciationSet[] {
  return getCourse(lang).pronunciation;
}

export const SPEAKING_LANGS = LANGS;

export type ScoredWord = WordMatch & { accuracy?: number; errorType?: string; weakPhoneme?: { phoneme: string; accuracy: number } | null };
export type SpeakingResult = {
  score: number;
  words: ScoredWord[];
  confusedWith: string | null;
  xp: number;
  method: "browser-asr" | "azure-pa";
  /** Present for azure-pa only. */
  detail?: { accuracy: number; fluency: number; completeness: number };
  heard?: string;
};

export class SpeakingError extends Error {
  constructor(public code: "consent" | "cloud_consent" | "invalid" | "not_configured" | "plan" | "audio" | "nothing_heard" | "upstream") {
    super(code);
  }
}

export function assessmentAvailable(plan: PlanId): boolean {
  return !!azureSpeechConfig() && PLANS[plan].limits.advancedPronunciation;
}

function validTarget(set: PronunciationSet, target: string) {
  return set.sentences.includes(target) || set.pairs.some(([a, b]) => a === target || b === target);
}

/** Minimal-pair partner of a single-word target, if any. */
function partnerOf(set: PronunciationSet, target: string): string | null {
  for (const [a, b] of set.pairs) {
    if (a === target) return b;
    if (b === target) return a;
  }
  return null;
}

export async function recordPronunciation(
  ctx: LearnerCtx & { voiceConsent: boolean },
  input: { setId: string; target: string; transcript: string },
  now = new Date(),
): Promise<SpeakingResult> {
  if (!ctx.voiceConsent) throw new SpeakingError("consent");
  const set = pronunciationSet(input.setId);
  if (!set) throw new SpeakingError("invalid");
  const lang = langOf(set.id) as LangCode;
  if (!validTarget(set, input.target)) throw new SpeakingError("invalid");
  const transcript = input.transcript.trim().slice(0, 300);

  const m = speechMatch(input.target, transcript, lang);
  const score = Math.round(m.score * 100);
  // Recognised as the other word of a minimal pair → a concrete, tagged confusion.
  const partner = partnerOf(set, input.target);
  const heard = normalize(transcript, lang).split(" ");
  const confusedWith = partner && score < 100 && heard.includes(normalize(partner, lang)) ? partner : null;

  const db = await getDb();
  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    await q.insert(s.pronunciationAttempts).values({ userId: ctx.userId, language: lang, targetText: input.target, recognizedText: transcript, score, method: "browser-asr", details: { setId: set.id, confusedWith }, createdAt: now });
    if (confusedWith) {
      await noteMistake(q, ctx.userId, lang, { tag: set.tag, source: "pronunciation", original: confusedWith, corrected: input.target, explanation: set.tipTr }, now);
    }
    const fin = await finishActivity(q, ctx, lang, today(ctx, now), { amount: score >= 60 ? 2 : 1, source: "speaking", refId: set.id }, { speak: 1 });
    return { score, words: m.words, confusedWith, xp: fin.awarded, method: "browser-asr" as const };
  });
}

/** Lowest-scoring phoneme of a word, if the service returned phonemes. */
function weakest(phonemes: { phoneme: string; accuracy: number }[]) {
  let low: { phoneme: string; accuracy: number } | null = null;
  for (const p of phonemes) if (!low || p.accuracy < low.accuracy) low = p;
  return low;
}

/** Turns an assessment into per-word feedback over the target text (insertions are dropped). */
export function assessmentWords(a: Assessment): ScoredWord[] {
  return a.words
    .filter((w) => w.errorType !== "Insertion")
    .map((w) => ({
      word: w.word,
      ok: (w.errorType === "None" || w.errorType === "") && w.accuracy >= 60,
      accuracy: w.accuracy,
      errorType: w.errorType,
      weakPhoneme: w.phonemes.length ? weakest(w.phonemes) : null,
    }));
}

export async function assessPronunciation(
  ctx: LearnerCtx & { voiceConsent: boolean; voiceCloudConsent: boolean; plan: PlanId },
  input: { setId: string; target: string; wav: Uint8Array },
  now = new Date(),
): Promise<SpeakingResult> {
  const cfg = azureSpeechConfig();
  if (!cfg) throw new SpeakingError("not_configured");
  if (!PLANS[ctx.plan].limits.advancedPronunciation) throw new SpeakingError("plan");
  if (!ctx.voiceConsent) throw new SpeakingError("consent");
  if (!ctx.voiceCloudConsent) throw new SpeakingError("cloud_consent");
  const set = pronunciationSet(input.setId);
  if (!set || !validTarget(set, input.target)) throw new SpeakingError("invalid");
  if (!isAssessableWav(readWavHeader(input.wav))) throw new SpeakingError("audio");
  const lang = langOf(set.id) as LangCode;
  const db = await getDb();
  const enr = await getEnrollment(db, ctx.userId, lang);

  let a: Assessment;
  try {
    a = await azureAssess(cfg, input.wav, input.target, ttsLocale(lang, enr?.variant));
  } catch (err) {
    if (err instanceof AssessmentUpstreamError && err.status === 422) throw new SpeakingError("nothing_heard");
    if (err instanceof AssessmentUpstreamError || (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError" || err.name === "TypeError"))) throw new SpeakingError("upstream");
    throw err;
  }
  const words = assessmentWords(a);
  const score = a.pron;
  const recognized = a.recognized.trim().slice(0, 300);
  const partner = partnerOf(set, input.target);
  const heard = normalize(recognized, lang).split(" ");
  const confusedWith = partner && score < 100 && heard.includes(normalize(partner, lang)) ? partner : null;
  // The single weakest mispronounced word becomes a tagged mistake (one per attempt).
  const worst = words.filter((w) => w.errorType === "Mispronunciation" && (w.accuracy ?? 100) < 60).sort((x, y) => (x.accuracy ?? 0) - (y.accuracy ?? 0))[0];

  return db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    await q.insert(s.pronunciationAttempts).values({
      userId: ctx.userId,
      language: lang,
      targetText: input.target,
      recognizedText: recognized,
      score,
      method: "azure-pa",
      details: { setId: set.id, confusedWith, accuracy: a.accuracy, fluency: a.fluency, completeness: a.completeness, words: words.map((w) => ({ w: w.word, a: w.accuracy, e: w.errorType, p: w.weakPhoneme?.phoneme ?? null })) },
      createdAt: now,
    });
    if (confusedWith) {
      await noteMistake(q, ctx.userId, lang, { tag: set.tag, source: "pronunciation", original: confusedWith, corrected: input.target, explanation: set.tipTr }, now);
    } else if (worst) {
      const ph = worst.weakPhoneme ? ` /${worst.weakPhoneme.phoneme}/` : "";
      await noteMistake(q, ctx.userId, lang, { tag: set.tag, source: "pronunciation", original: `${worst.word}${ph} · ${worst.accuracy}/100`, corrected: worst.word, explanation: set.tipTr }, now);
    }
    const fin = await finishActivity(q, ctx, lang, today(ctx, now), { amount: score >= 60 ? 2 : 1, source: "speaking", refId: set.id }, { speak: 1 });
    return { score, words, confusedWith, xp: fin.awarded, method: "azure-pa" as const, detail: { accuracy: a.accuracy, fluency: a.fluency, completeness: a.completeness }, heard: recognized };
  });
}

/** Per-set practice summary for the lab overview (real attempts only). */
export async function speakingStats(q: DB, userId: string, lang: LangCode) {
  const rows = await q
    .select({ target: s.pronunciationAttempts.targetText, n: count(), avg: avg(s.pronunciationAttempts.score) })
    .from(s.pronunciationAttempts)
    .where(and(eq(s.pronunciationAttempts.userId, userId), eq(s.pronunciationAttempts.language, lang)))
    .groupBy(s.pronunciationAttempts.targetText);
  const byTarget = new Map(rows.map((r) => [r.target, { n: r.n, avg: Number(r.avg ?? 0) }]));
  const out: Record<string, { attempts: number; avg: number | null }> = {};
  for (const set of pronunciationSets(lang)) {
    const targets = [...set.pairs.flat(), ...set.sentences];
    let n = 0;
    let total = 0;
    for (const t of targets) {
      const r = byTarget.get(t);
      if (r) {
        n += r.n;
        total += r.avg * r.n;
      }
    }
    out[set.id] = { attempts: n, avg: n ? Math.round(total / n) : null };
  }
  return out;
}
