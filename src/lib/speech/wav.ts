/**
 * Minimal PCM WAV helpers shared by the browser recorder (encode) and the
 * server route (validate). Pronunciation assessment expects 16 kHz, 16-bit,
 * mono PCM.
 */

export const ASSESS_SAMPLE_RATE = 16_000;
export const ASSESS_MAX_SECONDS = 15;
export const ASSESS_MIN_SECONDS = 0.3;
/** Header + the longest clip we accept. */
export const ASSESS_MAX_BYTES = 44 + ASSESS_SAMPLE_RATE * 2 * ASSESS_MAX_SECONDS;

/** Averaging downsampler (input rate ≥ output rate). */
export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  if (fromRate < toRate) throw new Error("upsampling_not_supported");
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

/** 16-bit mono PCM WAV. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return bytes;
}

export type WavInfo = { sampleRate: number; channels: number; bitsPerSample: number; dataBytes: number; seconds: number };

/** Reads a canonical PCM WAV header; null when the bytes are not one. */
export function readWavHeader(bytes: Uint8Array): WavInfo | null {
  if (bytes.length < 44) return null;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  // Walk chunks: fmt must precede data.
  let o = 12;
  let fmt: { format: number; channels: number; sampleRate: number; bits: number } | null = null;
  while (o + 8 <= bytes.length) {
    const id = tag(o);
    const size = v.getUint32(o + 4, true);
    if (id === "fmt ") {
      if (size < 16 || o + 8 + 16 > bytes.length) return null;
      fmt = { format: v.getUint16(o + 8, true), channels: v.getUint16(o + 10, true), sampleRate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
    } else if (id === "data") {
      if (!fmt || fmt.format !== 1) return null;
      const dataBytes = Math.min(size, bytes.length - (o + 8));
      const bytesPerSec = fmt.sampleRate * fmt.channels * (fmt.bits / 8);
      return { sampleRate: fmt.sampleRate, channels: fmt.channels, bitsPerSample: fmt.bits, dataBytes, seconds: bytesPerSec ? dataBytes / bytesPerSec : 0 };
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

/** True when the clip is what the assessment endpoint accepts. */
export function isAssessableWav(info: WavInfo | null): info is WavInfo {
  return !!info && info.sampleRate === ASSESS_SAMPLE_RATE && info.channels === 1 && info.bitsPerSample === 16 && info.seconds >= ASSESS_MIN_SECONDS && info.seconds <= ASSESS_MAX_SECONDS + 0.5;
}
