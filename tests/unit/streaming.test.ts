import { describe, expect, it } from "vitest";
import { extractJsonStringField } from "@/lib/ai/stream-json";
import { MAX_CHUNK_CHARS, SentenceChunker } from "@/lib/speech/sentences";

describe("extractJsonStringField (partial structured output)", () => {
  const full = JSON.stringify({ reply: 'Hi "you"!\nCafé ☕ 😀', corrections: [{ reply: "nested" }], n: 1 });

  it("reads the value from every prefix, growing monotonically", () => {
    let last = "";
    for (let i = 0; i <= full.length; i++) {
      const f = extractJsonStringField(full.slice(0, i), "reply");
      const v = f?.value ?? "";
      expect(v.startsWith(last)).toBe(true);
      last = v;
    }
    expect(extractJsonStringField(full, "reply")).toEqual({ value: 'Hi "you"!\nCafé ☕ 😀', complete: true });
  });

  it("never emits half an escape or half a surrogate pair", () => {
    const json = '{"reply":"a\\u00e9b\\ud83d\\ude00c"}';
    const seen = new Set<string>();
    for (let i = 0; i <= json.length; i++) seen.add(extractJsonStringField(json.slice(0, i), "reply")?.value ?? "");
    expect([...seen]).toEqual(["", "a", "aé", "aéb", "aéb😀", "aéb😀c"]);
  });

  it("finds the field wherever it is in the object, and ignores nested keys", () => {
    const json = JSON.stringify({ corrections: [{ reply: "no", note: "x, y" }], other: "q\"}", reply: "yes" });
    expect(extractJsonStringField(json, "reply")).toEqual({ value: "yes", complete: true });
    expect(extractJsonStringField(json.slice(0, json.indexOf("yes")), "reply")).toEqual({ value: "", complete: false });
    expect(extractJsonStringField('{"corrections":[{"reply":"no"', "reply")).toBeNull();
  });

  it("returns null when the field is absent or not a string", () => {
    expect(extractJsonStringField('{"a":"b"}', "reply")).toBeNull();
    expect(extractJsonStringField('{"reply":3}', "reply")).toBeNull();
    expect(extractJsonStringField("", "reply")).toBeNull();
  });
});

describe("SentenceChunker (speak while the reply streams)", () => {
  function feed(text: string, step = 3) {
    const c = new SentenceChunker();
    const out: string[] = [];
    for (let i = step; i < text.length + step; i += step) out.push(...c.update(text.slice(0, i)));
    out.push(...c.flush());
    return out;
  }

  it("releases each sentence once the next one starts", () => {
    const c = new SentenceChunker();
    expect(c.update("Nice! What do")).toEqual(["Nice!"]);
    expect(c.update("Nice! What do you like?")).toEqual([]); // could still be "like?!" or a quote
    expect(c.update("Nice! What do you like? Tell")).toEqual(["What do you like?"]);
    expect(c.flush("Nice! What do you like? Tell me.")).toEqual(["Tell me."]);
  });

  it("speaks the whole text exactly once, whatever the delta size", () => {
    const text = "Hello there. I'm Pip — your tutor! Do you like coffee? «Oui.» Great…  Bye";
    for (const step of [1, 2, 5, 13, 100]) {
      const chunks = feed(text, step);
      expect(chunks.join(" ").replace(/\s+/g, " ")).toBe(text.replace(/\s+/g, " "));
    }
  });

  it("does not split abbreviations, initials or decimals", () => {
    expect(feed("Dr. Smith lives at Mr. Lee's, 3.5 km from St. James. J. K. wrote e.g. this. Then go.")).toEqual([
      "Dr. Smith lives at Mr. Lee's, 3.5 km from St. James.",
      "J. K. wrote e.g. this.",
      "Then go.",
    ]);
  });

  it("handles full-width punctuation, Arabic question marks and new lines", () => {
    expect(feed("你好。你喜欢咖啡吗？我喜欢。")).toEqual(["你好。", "你喜欢咖啡吗？", "我喜欢。"]);
    expect(feed("كيف حالك؟ أنا بخير.")).toEqual(["كيف حالك؟", "أنا بخير."]);
    expect(feed("Line one\nLine two")).toEqual(["Line one", "Line two"]);
  });

  it("keeps every chunk under the TTS limit, even without punctuation", () => {
    const long = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");
    const chunks = feed(`${long}, and then ${long}.`, 17);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
    expect(chunks.join(" ")).toBe(`${long}, and then ${long}.`);
  });

  it("drops chunks with no letters or digits", () => {
    expect(feed("... !? Okay.")).toEqual(["Okay."]);
  });
});
