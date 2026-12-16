import { getCurrentUser, learnerCtx } from "@/server/current-user";
import { accountLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { features } from "@/lib/env";
import { PLANS } from "@/lib/billing/plans";
import { ASSESS_MAX_BYTES } from "@/lib/speech/wav";
import { assessPronunciation, SpeakingError } from "@/server/services/speaking";

/**
 * Phoneme-level pronunciation assessment. Body: a 16 kHz mono PCM WAV
 * (≤ 15 s); query: `set` and `target`. The audio is forwarded to Azure AI
 * Speech once, never stored or logged; only the scores are saved.
 */
const STATUS: Record<SpeakingError["code"], number> = { consent: 403, cloud_consent: 403, plan: 403, not_configured: 404, invalid: 400, audio: 400, nothing_heard: 422, upstream: 502 };
const DAILY = Math.max(1, Number(process.env.AZURE_SPEECH_DAILY_REQUESTS ?? 200));

async function readLimited(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return null;
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.byteLength;
  }
  return out;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!features.pronunciationAssessment()) return Response.json({ error: "not_configured" }, { status: 404 });
  if (!PLANS[user.plan].limits.advancedPronunciation) return Response.json({ error: "plan" }, { status: 403 });
  if (!user.settings.voiceConsent) return Response.json({ error: "consent" }, { status: 403 });
  if (!user.settings.voiceCloudConsent) return Response.json({ error: "cloud_consent" }, { status: 403 });
  const url = new URL(req.url);
  const setId = url.searchParams.get("set") ?? "";
  const target = url.searchParams.get("target") ?? "";
  if (!setId || setId.length > 80 || !target || target.length > 300) return Response.json({ error: "invalid" }, { status: 400 });
  if (Number(req.headers.get("content-length") ?? 0) > ASSESS_MAX_BYTES) return Response.json({ error: "audio" }, { status: 413 });
  if (!(await accountLimit(user, `assess:${user.id}`, 20, 60_000)).ok || !(await accountLimit(user, `assess-day:${user.id}`, DAILY, 24 * 60 * 60_000)).ok) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }
  const wav = await readLimited(req, ASSESS_MAX_BYTES);
  if (!wav) return Response.json({ error: "audio" }, { status: 413 });
  try {
    const result = await assessPronunciation({ ...learnerCtx(user), voiceConsent: user.settings.voiceConsent, voiceCloudConsent: user.settings.voiceCloudConsent, plan: user.plan }, { setId, target, wav });
    return Response.json({ ok: true, result }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof SpeakingError) {
      if (err.code === "upstream") logger.warn("assess.upstream_failed", { userId: user.id });
      return Response.json({ error: err.code }, { status: STATUS[err.code] });
    }
    throw err;
  }
}
