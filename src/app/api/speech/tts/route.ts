import { getCurrentUser } from "@/server/current-user";
import { accountLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { features } from "@/lib/env";
import { PLANS } from "@/lib/billing/plans";
import { synthesizeSpeech, TtsError } from "@/server/services/tts";

/**
 * Premium voice proxy. The provider key stays on the server; the browser
 * sends `{ text, lang }` and gets audio back. Plans without premium voice,
 * or a server without ElevenLabs configured, get an error and the client
 * falls back to the device voice.
 */
const STATUS: Record<TtsError["code"], number> = { not_configured: 404, plan: 403, invalid: 400, upstream: 502 };
const DAILY = Math.max(1, Number(process.env.ELEVENLABS_DAILY_REQUESTS ?? 300));

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  // Configuration and plan are checked before any quota is spent.
  if (!features.premiumTts()) return Response.json({ error: "not_configured" }, { status: 404 });
  if (!PLANS[user.plan].limits.premiumTts) return Response.json({ error: "plan" }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 4096) return Response.json({ error: "invalid" }, { status: 413 });
  let body: { text?: unknown; lang?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  try {
    if (!(await accountLimit(user, `tts:${user.id}`, 40, 60_000)).ok || !(await accountLimit(user, `tts-day:${user.id}`, DAILY, 24 * 60 * 60_000)).ok) {
      return Response.json({ error: "rate_limited" }, { status: 429 });
    }
    const out = await synthesizeSpeech(user.plan, { text: body?.text, lang: body?.lang });
    return new Response(Buffer.from(out.audio), {
      headers: { "content-type": out.contentType, "cache-control": "private, max-age=86400", "x-tts-cache": out.cached ? "hit" : "miss" },
    });
  } catch (err) {
    if (err instanceof TtsError) {
      if (err.code === "upstream") logger.warn("tts.upstream_failed", { userId: user.id });
      return Response.json({ error: err.code }, { status: STATUS[err.code] });
    }
    throw err;
  }
}
