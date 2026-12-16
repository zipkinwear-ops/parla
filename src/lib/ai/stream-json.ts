/**
 * Reads one string field out of a JSON object that is still arriving.
 *
 * Structured outputs stream as JSON text. To speak the tutor's reply before
 * the whole object is complete we need the `reply` string as it grows. This
 * scanner looks only at keys of the top-level object (a nested `reply` inside
 * another field never matches), decodes JSON escapes, and never returns half
 * an escape sequence: if the text ends inside `\u00e`, the value stops before
 * the backslash and continues on the next call.
 *
 * Pure and dependency-free so it is unit-tested directly.
 */
export type PartialField = { value: string; complete: boolean };

const SIMPLE_ESCAPES: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

/** Decodes a JSON string body starting at `i` (just after the opening quote). */
function readString(s: string, i: number): { value: string; end: number; complete: boolean } {
  let out = "";
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"') return { value: out, end: i + 1, complete: true };
    if (ch !== "\\") {
      out += ch;
      i++;
      continue;
    }
    const next = s[i + 1];
    if (next === undefined) break; // the escape is not complete yet
    if (next === "u") {
      const hex = s.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return { value: out, end: i, complete: false };
      const code = parseInt(hex, 16);
      // A high surrogate needs its low half before it can be emitted.
      if (code >= 0xd800 && code <= 0xdbff) {
        const lowEsc = s.slice(i + 6, i + 12);
        if (lowEsc.length < 6) break;
        const m = /^\\u([0-9a-fA-F]{4})$/.exec(lowEsc);
        if (m) {
          out += String.fromCharCode(code, parseInt(m[1], 16));
          i += 12;
          continue;
        }
      }
      out += String.fromCharCode(code);
      i += 6;
      continue;
    }
    const simple = SIMPLE_ESCAPES[next];
    if (simple === undefined) return { value: out, end: i, complete: false };
    out += simple;
    i += 2;
  }
  return { value: out, end: s.length, complete: false };
}

/** Skips a JSON string without decoding it; returns the index after the closing quote, or -1 if unfinished. */
function skipString(s: string, i: number): number {
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === '"') return i + 1;
    i++;
  }
  return -1;
}

const isSpace = (ch: string) => ch === " " || ch === "\n" || ch === "\r" || ch === "\t";

export function extractJsonStringField(json: string, key: string): PartialField | null {
  let depth = 0;
  // At depth 1 a string is a key when it follows `{` or `,`.
  let expectKey = false;
  let i = 0;
  while (i < json.length) {
    const ch = json[i];
    if (ch === '"') {
      if (depth === 1 && expectKey) {
        const k = readString(json, i + 1);
        if (!k.complete) return null;
        let j = k.end;
        while (j < json.length && isSpace(json[j])) j++;
        if (j >= json.length) return null;
        if (json[j] !== ":") return null; // not valid JSON
        j++;
        while (j < json.length && isSpace(json[j])) j++;
        if (j >= json.length) return k.value === key ? { value: "", complete: false } : null;
        if (k.value === key) {
          if (json[j] !== '"') return null; // the field is not a string
          const v = readString(json, j + 1);
          return { value: v.value, complete: v.complete };
        }
        expectKey = false;
        i = j;
        continue;
      }
      const end = skipString(json, i + 1);
      if (end === -1) return null;
      i = end;
      continue;
    }
    if (ch === "{" || ch === "[") {
      depth++;
      expectKey = ch === "{" && depth === 1;
    } else if (ch === "}" || ch === "]") {
      depth--;
    } else if (ch === "," && depth === 1) {
      expectKey = true;
    }
    i++;
  }
  return null;
}
