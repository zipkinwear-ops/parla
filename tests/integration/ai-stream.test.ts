/**
 * Streaming structured output through the real Anthropic SDK, pointed at a
 * local test double that speaks the Messages API's server-sent events. No key,
 * no network: checks the request we send, that the reply text is passed on
 * while it arrives, and how refusals, bad output and errors are reported.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ServerResponse } from "node:http";
import { streamStructured, AiError } from "@/lib/ai/client";
import { SpokenTurnSchema, type TutorTurn } from "@/lib/ai/prompts";
import { httpDouble } from "../helpers/http-double";

type Block = { kind: "text"; chunks: string[] } | { kind: "other"; block: Record<string, unknown> };
let plan: { status?: number; headers?: Record<string, string>; blocks: Block[]; stop?: string } = { blocks: [] };

async function writeSse(res: ServerResponse, model: string) {
  if (plan.status && plan.status !== 200) {
    res.writeHead(plan.status, { "content-type": "application/json", ...plan.headers }).end(JSON.stringify({ type: "error", error: { type: "api_error", message: "test double error" } }));
    return;
  }
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  const send = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  send("message_start", { message: { id: "msg_test", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 900, output_tokens: 1 } } });
  for (const [index, b] of plan.blocks.entries()) {
    if (b.kind === "other") {
      send("content_block_start", { index, content_block: b.block });
      send("content_block_stop", { index });
      continue;
    }
    send("content_block_start", { index, content_block: { type: "text", text: "" } });
    for (const text of b.chunks) {
      send("content_block_delta", { index, delta: { type: "text_delta", text } });
      await new Promise((r) => setTimeout(r, 2));
    }
    send("content_block_stop", { index });
  }
  send("message_delta", { delta: { stop_reason: plan.stop ?? "end_turn", stop_sequence: null }, usage: { output_tokens: 120 } });
  send("message_stop", {});
  res.end();
}

const turn: TutorTurn = {
  reply: "Nice! What do you like most about your job?",
  replyTranslation: "Güzel! İşinde en çok neyi seviyorsun?",
  corrections: [{ original: "I am work", corrected: "I work", explanation: "'am' gereksiz.", tag: "be-verb", severity: "major" }],
  newWords: [],
  objectivesMet: [],
};
const chunked = (s: string, n = 9) => Array.from({ length: Math.ceil(s.length / n) }, (_, i) => s.slice(i * n, i * n + n));

let api: Awaited<ReturnType<typeof httpDouble>>;
beforeAll(async () => {
  api = await httpDouble((req, res) => void writeSse(res, (JSON.parse(req.body.toString()) as { model: string }).model));
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  process.env.ANTHROPIC_BASE_URL = api.url;
});
afterAll(() => api.close());

const call = (deltas: string[]) =>
  streamStructured({
    schema: SpokenTurnSchema,
    system: "You are Pip.",
    messages: [{ role: "user", content: "<learner_message mode=\"spoken\">\nI am work in a bank\n</learner_message>" }],
    maxTokens: 8000,
    effort: "low",
    userKey: "0123456789abcdef0123456789abcdef",
    field: "reply",
    onField: (d) => deltas.push(d),
  });

describe("streamStructured (real SDK, local SSE double)", () => {
  it("passes the reply on while it streams and returns the validated object", async () => {
    plan = { blocks: [{ kind: "text", chunks: chunked(JSON.stringify(turn)) }] };
    const deltas: string[] = [];
    const out = await call(deltas);
    expect(out).toEqual(turn);
    expect(deltas.length).toBeGreaterThan(2);
    expect(deltas.join("")).toBe(turn.reply);

    const body = JSON.parse(api.seen.at(-1)!.body.toString());
    expect(body.stream).toBe(true);
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.output_config.effort).toBe("low");
    expect(body.output_config.format.type).toBe("json_schema");
    expect(Object.keys(body.output_config.format.schema.properties)[0]).toBe("reply"); // reply is generated first
    expect(body.fallbacks).toBe("default");
    expect(body.cache_control).toEqual({ type: "ephemeral" });
    expect(body.metadata).toEqual({ user_id: "0123456789abcdef0123456789abcdef" });
    expect(String(api.seen.at(-1)!.headers["anthropic-beta"])).toContain("server-side-fallback-2026-07-01");
    const h = api.seen.at(-1)!.headers;
    expect(h["x-api-key"] ?? h.authorization).toContain("test-key-not-real"); // sent by the server-side SDK only
  });

  it("reads the object across a mid-stream fallback boundary", async () => {
    const json = JSON.stringify(turn);
    plan = { blocks: [{ kind: "text", chunks: chunked(json.slice(0, 30)) }, { kind: "other", block: { type: "fallback", from: { model: "claude-opus-5-5" }, to: { model: "claude-opus-4-8" }, trigger: { type: "refusal", category: null } } }, { kind: "text", chunks: chunked(json.slice(30)) }] };
    const deltas: string[] = [];
    expect(await call(deltas)).toEqual(turn);
    expect(deltas.join("")).toBe(turn.reply);
  });

  it("reports a refusal, even after part of the reply was streamed", async () => {
    plan = { blocks: [{ kind: "text", chunks: chunked('{"reply":"Sure, here is') }], stop: "refusal" };
    const deltas: string[] = [];
    await expect(call(deltas)).rejects.toMatchObject({ code: "refused" });
    expect(deltas.join("")).toBe("Sure, here is");
  });

  it("rejects output that does not match the schema or was cut off", async () => {
    plan = { blocks: [{ kind: "text", chunks: chunked(JSON.stringify({ reply: "Hi" })) }] };
    await expect(call([])).rejects.toMatchObject({ code: "invalid_output" });
    plan = { blocks: [{ kind: "text", chunks: chunked(JSON.stringify(turn).slice(0, 60)) }], stop: "max_tokens" };
    await expect(call([])).rejects.toMatchObject({ code: "invalid_output" });
  });

  it("maps API errors without leaking details", async () => {
    plan = { status: 400, blocks: [] };
    const err = await call([]).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiError);
    expect((err as AiError).code).toBe("upstream");
    plan = { status: 429, headers: { "retry-after-ms": "1" }, blocks: [] };
    await expect(call([])).rejects.toMatchObject({ code: "rate_limited" });
  });
});
