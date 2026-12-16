import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser, learnerCtx } from "@/server/current-user";
import { accountLimit } from "@/lib/rate-limit";
import { logger, errorInfo } from "@/lib/logger";
import { AiError, type AiErrorCode } from "@/lib/ai/client";
import { beginSpokenTurn } from "@/server/services/tutor";

/**
 * Streamed, spoken tutor turn (hands-free voice mode).
 *
 * Request: POST `{ conversationId, text }` (JSON). Every check — sign-in,
 * AI configuration, consent, conversation ownership, daily quota, rate limit —
 * runs before the stream opens and is answered with an ordinary HTTP error.
 * Response: newline-delimited JSON events:
 *   { "t": "delta", "text": "…" }   reply text as it is generated
 *   { "t": "done", "turn": {…} }     the stored turn (corrections, translation, XP)
 *   { "t": "error", "error": code }   the model failed or refused: discard the deltas
 * The model call runs on the server only; the browser never sees the key.
 */
const Input = z.object({ conversationId: z.uuid(), text: z.string().min(1).max(2000) });

const STATUS: Record<AiErrorCode, number> = { not_configured: 404, consent: 403, quota: 429, rate_limited: 429, invalid_output: 400, refused: 422, upstream: 502 };

/** Same-origin requests only (the session cookie is SameSite=Lax; this is defence in depth). */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!user.settings.onboardedAt || !user.settings.activeLanguage) return Response.json({ error: "onboarding" }, { status: 403 });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return Response.json({ error: "invalid_output" }, { status: 415 });
  if (Number(req.headers.get("content-length") ?? 0) > 8192) return Response.json({ error: "invalid_output" }, { status: 413 });

  let input: z.infer<typeof Input>;
  try {
    const parsed = Input.safeParse(await req.json());
    if (!parsed.success) return Response.json({ error: "invalid_output" }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ error: "invalid_output" }, { status: 400 });
  }
  // Shares the limit with typed messages: one bucket per learner.
  if (!(await accountLimit(user, `tutor-msg:${user.id}`, 20, 60_000)).ok) return Response.json({ error: "rate_limited" }, { status: 429 });

  let turn: Awaited<ReturnType<typeof beginSpokenTurn>>;
  try {
    turn = await beginSpokenTurn({ ctx: learnerCtx(user), displayName: user.displayName, settings: user.settings }, input.conversationId, input.text);
  } catch (err) {
    if (err instanceof AiError) return Response.json({ error: err.code }, { status: STATUS[err.code] });
    logger.error("tutor.stream_failed", errorInfo(err));
    return Response.json({ error: "upstream" }, { status: 500 });
  }

  const enc = new TextEncoder();
  let open = true;
  let finished: Promise<void> = Promise.resolve();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      finished = runTurn(controller);
      return finished;
    },
    cancel() {
      open = false;
    },
  });
  async function runTurn(controller: ReadableStreamDefaultController<Uint8Array>) {
    const send = (event: object) => {
      if (!open) return;
      try {
        controller.enqueue(enc.encode(JSON.stringify(event) + "\n"));
      } catch {
        open = false;
      }
    };
    // If the browser goes away mid-turn, the turn still completes and is stored,
    // so the conversation stays consistent when the learner comes back.
    try {
      const result = await turn.run((text) => send({ t: "delta", text }));
      send({ t: "done", turn: result });
    } catch (err) {
      const code: AiErrorCode = err instanceof AiError ? err.code : "upstream";
      if (!(err instanceof AiError)) logger.error("tutor.stream_failed", errorInfo(err));
      send({ t: "error", error: code });
    } finally {
      if (open) {
        open = false;
        controller.close();
      }
    }
  }
  // Serverless hosts may freeze the function once the response ends; keep it
  // alive until a turn whose browser went away has been stored.
  after(() => finished);
  return new Response(body, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      // no-transform keeps compression from buffering the stream; X-Accel-Buffering does the same for nginx.
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
