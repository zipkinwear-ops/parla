import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { logger, errorInfo } from "@/lib/logger";
import { extractJsonStringField } from "./stream-json";

/**
 * Server-side Claude access. The API key is read from the server environment
 * only and never reaches the browser. Without ANTHROPIC_API_KEY every AI
 * feature reports "not connected" — nothing is simulated.
 */
export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";

export type AiErrorCode = "not_configured" | "consent" | "quota" | "refused" | "upstream" | "invalid_output" | "rate_limited";

export class AiError extends Error {
  constructor(public code: AiErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AiError";
  }
}

let client: Anthropic | null = null;

export function aiClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return (client ??= new Anthropic({ maxRetries: 2, timeout: 90_000 }));
}

// Server-side refusal fallback is available on these model families (Claude API).
const FALLBACK_MODELS = /^claude-(opus-5|fable-5|sonnet-5-5)/;

export type StructuredCall<S extends z.ZodType> = {
  schema: S;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens: number;
  effort: "low" | "medium" | "high";
  /** Opaque per-user id for abuse monitoring; never an email or name. */
  userKey?: string;
};

/** One structured-output request. Throws AiError; never returns invented content. */
export async function structured<S extends z.ZodType>(call: StructuredCall<S>): Promise<z.infer<S>> {
  const c = aiClient();
  if (!c) throw new AiError("not_configured");
  const useFallback = FALLBACK_MODELS.test(AI_MODEL) && process.env.AI_REFUSAL_FALLBACK !== "off";
  try {
    const res = await c.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: call.maxTokens,
      system: call.system,
      messages: call.messages,
      // Caches the stable system prompt + earlier turns across a conversation.
      cache_control: { type: "ephemeral" },
      output_config: { effort: call.effort, format: betaZodOutputFormat(call.schema) },
      ...(call.userKey ? { metadata: { user_id: call.userKey } } : {}),
      ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    if (res.stop_reason === "refusal") {
      logger.warn("ai.refusal", { category: res.stop_details?.category ?? null });
      throw new AiError("refused");
    }
    if (res.stop_reason === "max_tokens" || !res.parsed_output) {
      logger.warn("ai.invalid_output", { stop: res.stop_reason });
      throw new AiError("invalid_output");
    }
    logger.info("ai.call", {
      model: res.model,
      in: res.usage.input_tokens,
      out: res.usage.output_tokens,
      cacheRead: res.usage.cache_read_input_tokens ?? 0,
    });
    return res.parsed_output as z.infer<S>;
  } catch (err) {
    if (err instanceof AiError) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new AiError("rate_limited");
    logger.error("ai.upstream_error", errorInfo(err));
    throw new AiError("upstream");
  }
}

export type StreamedCall<S extends z.ZodType> = StructuredCall<S> & {
  /** Top-level string field of the output whose text is passed on while it is generated. */
  field: string;
  onField: (delta: string) => void;
};

/** Parses the structured output from the message's text blocks (whole message first, then single blocks). */
function parseOutput<S extends z.ZodType>(schema: S, content: { type: string; text?: string }[]): z.infer<S> | null {
  const texts = content.filter((b) => b.type === "text").map((b) => b.text ?? "");
  // After a mid-stream fallback the reply continues in a later text block, so the joined text comes first.
  for (const candidate of [texts.join(""), ...texts.slice().reverse()]) {
    try {
      const r = schema.safeParse(JSON.parse(candidate));
      if (r.success) return r.data as z.infer<S>;
    } catch {
      // not JSON: try the next candidate
    }
  }
  return null;
}

/**
 * Like `structured`, but streams: `onField` receives one string field of the
 * output (the tutor's reply) as it is generated, so the client can show and
 * speak it before the rest of the object is complete. The final object is
 * validated against the schema exactly as in `structured`; text passed to
 * `onField` before a refusal or an invalid result must be discarded by the
 * caller (it gets an AiError).
 */
export async function streamStructured<S extends z.ZodType>(call: StreamedCall<S>): Promise<z.infer<S>> {
  const c = aiClient();
  if (!c) throw new AiError("not_configured");
  const useFallback = FALLBACK_MODELS.test(AI_MODEL) && process.env.AI_REFUSAL_FALLBACK !== "off";
  // The JSON schema without the SDK's automatic parser: parsing happens below, over every text block.
  const { schema } = betaZodOutputFormat(call.schema);
  const started = Date.now();
  let firstFieldMs: number | null = null;
  let json = "";
  let emitted = 0;
  try {
    const stream = c.beta.messages.stream({
      model: AI_MODEL,
      max_tokens: call.maxTokens,
      system: call.system,
      messages: call.messages,
      cache_control: { type: "ephemeral" },
      output_config: { effort: call.effort, format: { type: "json_schema", schema } },
      ...(call.userKey ? { metadata: { user_id: call.userKey } } : {}),
      ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    stream.on("text", (delta) => {
      json += delta;
      const f = extractJsonStringField(json, call.field);
      if (!f || f.value.length <= emitted) return;
      const piece = f.value.slice(emitted);
      emitted = f.value.length;
      firstFieldMs ??= Date.now() - started;
      try {
        call.onField(piece);
      } catch (err) {
        logger.warn("ai.stream_consumer_failed", errorInfo(err));
      }
    });
    const res = await stream.finalMessage();
    if (res.stop_reason === "refusal") {
      logger.warn("ai.refusal", { category: res.stop_details?.category ?? null, stream: true });
      throw new AiError("refused");
    }
    const parsed = res.stop_reason === "max_tokens" ? null : parseOutput(call.schema, res.content);
    if (!parsed) {
      logger.warn("ai.invalid_output", { stop: res.stop_reason, stream: true });
      throw new AiError("invalid_output");
    }
    logger.info("ai.call", {
      model: res.model,
      in: res.usage.input_tokens,
      out: res.usage.output_tokens,
      cacheRead: res.usage.cache_read_input_tokens ?? 0,
      stream: true,
      firstFieldMs,
      totalMs: Date.now() - started,
    });
    return parsed;
  } catch (err) {
    if (err instanceof AiError) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new AiError("rate_limited");
    logger.error("ai.upstream_error", { ...errorInfo(err), stream: true });
    throw new AiError("upstream");
  }
}
