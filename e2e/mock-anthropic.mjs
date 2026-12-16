/**
 * Test double for the Anthropic Messages API, used ONLY by the E2E suite so the
 * real SDK code path (request shape, structured output parsing) runs without
 * credentials or network. It is never imported by the application.
 *
 * GET /__requests returns every request body received, for assertions.
 * Streaming requests (`stream: true`) get server-sent events in small, delayed
 * chunks, with the JSON keys in the order of the requested schema — as the
 * real API generates them — so the app's streaming path is exercised.
 */
import http from "node:http";

function tutorTurn(body) {
  const last = String(body.messages.at(-1)?.content ?? "");
  const learnerTurns = body.messages.filter((m) => m.role === "user" && /<learner_message[ >]/.test(String(m.content))).length;
  const scenario = String(body.system).includes("Role-play simulation");
  if (last.includes("<scene_start>")) {
    return { corrections: [], reply: "Hi there! Welcome to the café. What can I get you?", replyTranslation: "Merhaba! Kafeye hoş geldin. Sana ne vereyim?", newWords: [{ term: "What can I get you?", meaning: "Ne alırsınız?" }], objectivesMet: [] };
  }
  const corrections = last.includes("I am work")
    ? [{ original: "I am work", corrected: "I work", explanation: "Geniş zamanda 'am' ile fiil birlikte kullanılmaz: I work.", tag: "be-verb", severity: "major" }]
    : [];
  return {
    corrections,
    reply: scenario ? "Sure! Anything else?" : "Nice! What do you like most about your job?",
    replyTranslation: scenario ? "Tabii! Başka bir şey?" : "Güzel! İşinde en çok neyi seviyorsun?",
    newWords: [{ term: "colleague", meaning: "iş arkadaşı" }],
    objectivesMet: scenario ? [0, 1, 2].slice(0, learnerTurns) : [],
  };
}

const evaluation = {
  summary: "Sipariş verme ve fiyat sorma hedeflerini başardın. Kısa ama net cümleler kurdun.",
  cefr: "a2",
  scores: { task: 85, fluency: 60, accuracy: 70, vocabulary: 55 },
  objectives: [
    { index: 0, met: true, note: "Kibarca selamlaştın ve sipariş verdin." },
    { index: 1, met: true, note: "Boyut sorusunu yanıtladın." },
    { index: 2, met: true, note: "Fiyatı sordun." },
  ],
  strengths: ["Kibar ifadeler kullandın."],
  improvements: ["Cümlelerini 'and' / 'but' ile bağlamayı dene."],
  usefulPhrases: [{ phrase: "Could I have a large latte, please?", meaning: "Büyük bir latte alabilir miyim lütfen?" }],
};

const writingFeedback = {
  summary: "Kendini net tanıttın; bir fiil hatası dışında anlaşılır bir paragraf.",
  cefr: "a1",
  scores: { task: 80, coherence: 65, grammar: 60, vocabulary: 55 },
  checklist: [
    { index: 0, met: true, note: "'I am' doğru kullanılmış." },
    { index: 1, met: false, note: "'I has' yerine 'I have'." },
    { index: 2, met: true, note: "'and' ve 'but' var." },
  ],
  corrections: [{ original: "I has", corrected: "I have", explanation: "I öznesiyle 'have' kullanılır.", tag: "third-person-s", severity: "major" }],
  improved: "My name is Ada. I'm thirty and I live in Izmir. I have a cat and a small garden.",
  nextSteps: ["Fikirlerini 'because' ile gerekçelendir."],
};

/** Writes the message as server-sent events: JSON keys in schema order, ~12 characters per 40 ms. */
async function streamMessage(res, body, payload, n) {
  const order = Object.keys(body.output_config?.format?.schema?.properties ?? payload);
  const ordered = Object.fromEntries([...order.filter((k) => k in payload), ...Object.keys(payload).filter((k) => !order.includes(k))].map((k) => [k, payload[k]]));
  const text = JSON.stringify(ordered);
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "request-id": `req_mock_${n}` });
  const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  send("message_start", { message: { id: `msg_mock_${n}`, type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } });
  send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  for (let i = 0; i < text.length; i += 12) {
    send("content_block_delta", { index: 0, delta: { type: "text_delta", text: text.slice(i, i + 12) } });
    await new Promise((r) => setTimeout(r, 40));
  }
  send("content_block_stop", { index: 0 });
  send("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 150 } });
  send("message_stop", {});
  res.end();
}

export function startMockAnthropic(port) {
  const requests = [];
  const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/__requests") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(requests));
    }
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) {
        res.writeHead(404, { "content-type": "application/json" });
        return res.end(JSON.stringify({ type: "error", error: { type: "not_found_error", message: "not found" } }));
      }
      const body = JSON.parse(raw);
      requests.push({ url: req.url, beta: req.headers["anthropic-beta"] ?? null, apiKey: req.headers["x-api-key"] ?? null, body });
      const system = String(body.system);
      const payload = system.includes("writing tutor") ? writingFeedback : system.includes("examiner") ? evaluation : tutorTurn(body);
      if (body.stream) return streamMessage(res, body, payload, requests.length);
      res.writeHead(200, { "content-type": "application/json", "request-id": `req_mock_${requests.length}` });
      res.end(
        JSON.stringify({
          id: `msg_mock_${requests.length}`,
          type: "message",
          role: "assistant",
          model: body.model,
          content: [{ type: "text", text: JSON.stringify(payload) }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1200, output_tokens: 150, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        }),
      );
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ close: () => server.close(), requests })));
}
