/**
 * Splits text that is still arriving into speakable chunks.
 *
 * The streaming tutor speaks its reply sentence by sentence: the first
 * sentence starts playing while the rest is still being generated. A chunk is
 * released only once it is followed by more text, so "Dr." at the very end of
 * the stream is never mistaken for a full stop too early. Chunks stay under
 * the TTS request limit by breaking very long sentences at a comma or space.
 *
 * Pure and dependency-free: used in the browser and unit-tested directly.
 */
export const MAX_CHUNK_CHARS = 280;

// Abbreviations that end with a dot but rarely end a sentence (lower-cased, without the final dot).
const ABBREVIATIONS = new Set([
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc", "e.g", "i.e", "approx",
  "sra", "srta", "dra", "ud", "uds", "av", // Spanish
  "z.b", "bzw", "usw", "ca", "nr", "str", // German
  "mme", "mlle", // French
  "т.е", "т.д", "г", // Russian
]);

const CLOSERS = new Set(['"', "'", "”", "’", "»", ")", "]", "」", "』"]);
const TERMINAL = new Set([".", "!", "?", "…", "。", "！", "？", "؟"]);
// Full-width punctuation ends a sentence without a following space.
const NO_SPACE_TERMINAL = new Set(["。", "！", "？"]);

function isBoundary(text: string, i: number): number {
  // Returns the index just after the boundary (including closers), or -1.
  const ch = text[i];
  if (ch === "\n") return i + 1;
  if (!TERMINAL.has(ch)) return -1;
  let j = i + 1;
  while (j < text.length && (TERMINAL.has(text[j]) || CLOSERS.has(text[j]))) j++;
  if (j >= text.length) return -1; // nothing after it yet: wait for more text
  if (NO_SPACE_TERMINAL.has(ch)) return j;
  if (!/\s/.test(text[j])) return -1; // "3.5", "e.g.x", "www.example"
  if (ch === ".") {
    const word = /([\p{L}.]+)$/u.exec(text.slice(0, i))?.[1]?.toLowerCase() ?? "";
    if (ABBREVIATIONS.has(word)) return -1;
    if (/^\p{Lu}$/u.test(text.slice(Math.max(0, i - 1), i)) && (i < 2 || /\s/.test(text[i - 2]))) return -1; // initials: "J. Smith"
  }
  return j;
}

/** Where to break a window that is too long: after the last comma, else at the last space, else hard. */
function cutPoint(window: string, max: number): number {
  const comma = Math.max(window.lastIndexOf(", "), window.lastIndexOf("، "), window.lastIndexOf("，"));
  if (comma > max / 3) return comma + 1;
  const space = window.lastIndexOf(" ");
  return space > max / 3 ? space : max;
}

/** Breaks an over-long piece into parts of at most `max` characters. */
function capLength(piece: string, max = MAX_CHUNK_CHARS): string[] {
  const out: string[] = [];
  let rest = piece.trim();
  while (rest.length > max) {
    const cut = cutPoint(rest.slice(0, max), max);
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

const hasLetters = (s: string) => /[\p{L}\p{N}]/u.test(s);

export class SentenceChunker {
  private text = "";
  private consumed = 0;

  /** Feed the full text so far (not a delta); returns chunks that became complete. */
  update(fullText: string): string[] {
    if (!fullText.startsWith(this.text)) {
      // The text was replaced (not appended to): keep what was already released.
      this.consumed = Math.min(this.consumed, fullText.length);
    }
    this.text = fullText;
    const out: string[] = [];
    let start = this.consumed;
    for (let i = this.consumed; i < this.text.length; i++) {
      const end = isBoundary(this.text, i);
      if (end === -1) continue;
      const piece = this.text.slice(start, end);
      if (hasLetters(piece)) out.push(...capLength(piece));
      start = end;
      i = end - 1;
    }
    // A very long run without punctuation is still released in pieces.
    while (this.text.length - start > MAX_CHUNK_CHARS * 1.5) {
      while (/\s/.test(this.text[start] ?? "")) start++;
      const cut = cutPoint(this.text.slice(start, start + MAX_CHUNK_CHARS), MAX_CHUNK_CHARS);
      const piece = this.text.slice(start, start + cut).trim();
      if (hasLetters(piece)) out.push(piece);
      start += cut;
    }
    this.consumed = start;
    return out;
  }

  /** The stream ended: returns whatever is left. */
  flush(finalText?: string): string[] {
    const out = finalText !== undefined ? this.update(finalText) : [];
    const rest = this.text.slice(this.consumed);
    this.consumed = this.text.length;
    return hasLetters(rest) ? [...out, ...capLength(rest)] : out;
  }
}
