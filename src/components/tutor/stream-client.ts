"use client";

/**
 * Client side of /api/tutor/stream: posts a spoken message and reads the
 * newline-delimited JSON events while the tutor's reply is generated.
 */
export type StreamedTurn<T> = { ok: true; turn: T } | { ok: false; error: string };

export async function streamSpokenTurn<T>(conversationId: string, text: string, onDelta: (text: string) => void): Promise<StreamedTurn<T>> {
  let res: Response;
  try {
    res = await fetch("/api/tutor/stream", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId, text }) });
  } catch {
    return { ok: false, error: "upstream" };
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, error: body?.error ?? "upstream" };
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        const ev = JSON.parse(line) as { t: "delta"; text: string } | { t: "done"; turn: T } | { t: "error"; error: string };
        if (ev.t === "delta") onDelta(ev.text);
        else if (ev.t === "done") return { ok: true, turn: ev.turn };
        else if (ev.t === "error") return { ok: false, error: ev.error };
      }
      if (done) break;
    }
  } catch {
    // The connection dropped. The server still finishes and stores the turn.
    return { ok: false, error: "interrupted" };
  }
  return { ok: false, error: "interrupted" };
}
