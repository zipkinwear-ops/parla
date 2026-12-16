import "server-only";

/**
 * ElevenLabs text-to-speech, server-side only. The API key never leaves the
 * server: the browser calls /api/speech/tts, which calls this module.
 *
 * API shape (POST /v1/text-to-speech/{voice_id}, header `xi-api-key`, JSON
 * body `{ text, model_id }`, audio bytes back) follows ElevenLabs' public API
 * reference. It has not been exercised against a live account from this
 * codebase: tests run against a local test double (ELEVENLABS_BASE_URL).
 */

export type ElevenLabsConfig = { apiKey: string; voiceId: string; modelId: string; baseUrl: string; voiceFor: (lang: string) => string };

export function elevenLabsConfig(): ElevenLabsConfig | null {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!apiKey || !voiceId) return null;
  return {
    apiKey,
    voiceId,
    modelId: process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2",
    baseUrl: (process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io").replace(/\/+$/, ""),
    // Optional per-language voice, e.g. ELEVENLABS_VOICE_ID_ZH for Mandarin.
    voiceFor: (lang) => process.env[`ELEVENLABS_VOICE_ID_${lang.toUpperCase()}`] || voiceId,
  };
}

export class TtsUpstreamError extends Error {
  constructor(public status: number) {
    super(`tts_upstream_${status}`);
  }
}

/** Returns encoded audio (mp3 by default) for `text`. Throws TtsUpstreamError on a non-2xx answer. */
export async function elevenLabsSpeech(cfg: ElevenLabsConfig, text: string, lang: string, signal?: AbortSignal): Promise<{ audio: Uint8Array; contentType: string }> {
  const url = `${cfg.baseUrl}/v1/text-to-speech/${encodeURIComponent(cfg.voiceFor(lang))}?output_format=mp3_44100_128`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "xi-api-key": cfg.apiKey, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: cfg.modelId }),
    signal: signal ?? AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new TtsUpstreamError(res.status);
  const type = res.headers.get("content-type") ?? "";
  const audio = new Uint8Array(await res.arrayBuffer());
  if (!audio.length) throw new TtsUpstreamError(502);
  return { audio, contentType: type.startsWith("audio/") ? type.split(";")[0] : "audio/mpeg" };
}
