import "server-only";

/**
 * Azure AI Speech pronunciation assessment (short-audio REST), server-side only.
 *
 * Request shape follows Microsoft's documentation: POST WAV (PCM 16 kHz mono)
 * to `…/speech/recognition/conversation/cognitiveservices/v1?language=…&format=detailed`
 * with `Ocp-Apim-Subscription-Key` and a base64 JSON `Pronunciation-Assessment`
 * header. The response has been documented in two shapes (scores flat on the
 * NBest entry, or nested under `PronunciationAssessment`); the parser accepts
 * both. Not yet exercised against a live Azure resource from this codebase:
 * tests run against a local test double (AZURE_SPEECH_ENDPOINT).
 *
 * Audio is forwarded once and never stored.
 */

export type AzureSpeechConfig = { key: string; endpoint: string };

export function azureSpeechConfig(): AzureSpeechConfig | null {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  const override = process.env.AZURE_SPEECH_ENDPOINT;
  if (!key || (!region && !override)) return null;
  if (region && !/^[a-z0-9-]+$/.test(region)) return null;
  return { key, endpoint: (override || `https://${region}.stt.speech.microsoft.com`).replace(/\/+$/, "") };
}

export type AssessedPhoneme = { phoneme: string; accuracy: number };
export type AssessedWord = { word: string; accuracy: number; errorType: string; phonemes: AssessedPhoneme[] };
export type Assessment = {
  recognized: string;
  pron: number;
  accuracy: number;
  fluency: number;
  completeness: number;
  words: AssessedWord[];
};

export class AssessmentUpstreamError extends Error {
  constructor(public status: number, public reason?: string) {
    super(`assessment_upstream_${status}${reason ? `_${reason}` : ""}`);
  }
}

export async function azureAssess(cfg: AzureSpeechConfig, wav: Uint8Array, referenceText: string, locale: string, signal?: AbortSignal): Promise<Assessment> {
  const params = { ReferenceText: referenceText, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: true };
  const url = `${cfg.endpoint}/speech/recognition/conversation/cognitiveservices/v1?language=${encodeURIComponent(locale)}&format=detailed`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": cfg.key,
      "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
      Accept: "application/json",
      "Pronunciation-Assessment": Buffer.from(JSON.stringify(params), "utf8").toString("base64"),
    },
    body: Buffer.from(wav),
    signal: signal ?? AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new AssessmentUpstreamError(res.status);
  const json: unknown = await res.json().catch(() => null);
  return parseAssessment(json);
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : null);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** Scores may sit on the object itself or under `PronunciationAssessment`. */
function scores(o: Record<string, unknown>) {
  const pa = obj(o.PronunciationAssessment) ?? o;
  return {
    accuracy: num(pa.AccuracyScore),
    fluency: num(pa.FluencyScore),
    completeness: num(pa.CompletenessScore),
    pron: num(pa.PronScore),
    errorType: typeof pa.ErrorType === "string" ? pa.ErrorType : typeof o.ErrorType === "string" ? o.ErrorType : "None",
  };
}

/** Pure: turns the service's JSON into our shape, or throws when it is not a usable result. */
export function parseAssessment(json: unknown): Assessment {
  const root = obj(json);
  if (!root) throw new AssessmentUpstreamError(502, "malformed");
  const status = root.RecognitionStatus;
  if (status !== "Success") throw new AssessmentUpstreamError(422, typeof status === "string" ? status.toLowerCase() : "unknown");
  const best = obj(Array.isArray(root.NBest) ? root.NBest[0] : null);
  if (!best) throw new AssessmentUpstreamError(502, "malformed");
  const s = scores(best);
  if (s.accuracy === null) throw new AssessmentUpstreamError(502, "no_scores");
  const words: AssessedWord[] = [];
  for (const raw of Array.isArray(best.Words) ? best.Words : []) {
    const w = obj(raw);
    if (!w || typeof w.Word !== "string") continue;
    const ws = scores(w);
    const phonemes: AssessedPhoneme[] = [];
    for (const p of Array.isArray(w.Phonemes) ? w.Phonemes : []) {
      const po = obj(p);
      if (!po || typeof po.Phoneme !== "string") continue;
      const a = scores(po).accuracy;
      if (a !== null) phonemes.push({ phoneme: po.Phoneme, accuracy: Math.round(a) });
    }
    words.push({ word: w.Word, accuracy: Math.round(ws.accuracy ?? 0), errorType: ws.errorType, phonemes });
  }
  const accuracy = Math.round(s.accuracy);
  const fluency = Math.round(s.fluency ?? accuracy);
  const completeness = Math.round(s.completeness ?? accuracy);
  return {
    recognized: typeof best.Display === "string" ? best.Display : typeof root.DisplayText === "string" ? root.DisplayText : "",
    accuracy,
    fluency,
    completeness,
    pron: Math.round(s.pron ?? (accuracy * 0.6 + fluency * 0.2 + completeness * 0.2)),
    words,
  };
}
