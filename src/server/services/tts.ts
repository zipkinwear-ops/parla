import "server-only";
import { createHash } from "node:crypto";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { isLang } from "@/content/types";
import { elevenLabsConfig, elevenLabsSpeech, TtsUpstreamError } from "@/lib/speech/elevenlabs";

/**
 * Premium voice for lesson/tutor text. Only text goes to the provider; the
 * generated audio is cached briefly in process memory (same text → same
 * audio) and never written to the database.
 */

export const TTS_MAX_CHARS = 300;

export class TtsError extends Error {
  constructor(public code: "not_configured" | "plan" | "invalid" | "upstream") {
    super(code);
  }
}

export function premiumVoiceAvailable(plan: PlanId): boolean {
  return !!elevenLabsConfig() && PLANS[plan].limits.premiumTts;
}

const CACHE_MAX = 300;
const CACHE_TTL_MS = 6 * 60 * 60_000;
const cache = new Map<string, { audio: Uint8Array; contentType: string; at: number }>();

export function clearTtsCache() {
  cache.clear();
}

export function cleanTtsText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\s+/g, " ").trim();
  return text && text.length <= TTS_MAX_CHARS ? text : null;
}

export async function synthesizeSpeech(plan: PlanId, input: { text: unknown; lang: unknown }, now = Date.now()): Promise<{ audio: Uint8Array; contentType: string; cached: boolean }> {
  const cfg = elevenLabsConfig();
  if (!cfg) throw new TtsError("not_configured");
  if (!PLANS[plan].limits.premiumTts) throw new TtsError("plan");
  const text = cleanTtsText(input.text);
  if (!text || typeof input.lang !== "string" || !isLang(input.lang)) throw new TtsError("invalid");

  const key = createHash("sha256").update(`${cfg.voiceFor(input.lang)}\u0000${cfg.modelId}\u0000${text}`).digest("hex");
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_TTL_MS) {
    cache.delete(key);
    cache.set(key, hit); // LRU: most recent last
    return { audio: hit.audio, contentType: hit.contentType, cached: true };
  }
  try {
    const out = await elevenLabsSpeech(cfg, text, input.lang);
    cache.set(key, { ...out, at: now });
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
    return { ...out, cached: false };
  } catch (err) {
    if (err instanceof TtsUpstreamError || (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError" || err.name === "TypeError"))) throw new TtsError("upstream");
    throw err;
  }
}
