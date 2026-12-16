/**
 * Speech provider integrations against local test doubles (no real keys):
 * ElevenLabs TTS proxy and Azure pronunciation assessment. Checks the request
 * we send, plan/consent gates, failure handling and that audio is never stored.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { features } from "@/lib/env";
import { ASSESS_SAMPLE_RATE, encodeWav } from "@/lib/speech/wav";
import { createAccount, exportUserData, setConsents } from "@/server/services/accounts";
import { enroll, type LearnerCtx } from "@/server/services/learning";
import { assessPronunciation, SpeakingError } from "@/server/services/speaking";
import { clearTtsCache, premiumVoiceAvailable, synthesizeSpeech, TtsError } from "@/server/services/tts";
import { httpDouble } from "../helpers/http-double";

const ENV_KEYS = ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "ELEVENLABS_VOICE_ID_ZH", "ELEVENLABS_BASE_URL", "AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION", "AZURE_SPEECH_ENDPOINT"];
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  clearTtsCache();
});

describe("premium voice (ElevenLabs)", () => {
  let tts: Awaited<ReturnType<typeof httpDouble>>;
  let fail = false;
  beforeAll(async () => {
    tts = await httpDouble((req, res) => {
      if (fail) {
        res.writeHead(500).end("boom");
        return;
      }
      res.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.from("ID3-fake-mp3-bytes"));
    });
  });
  afterAll(() => tts.close());
  const configure = () => {
    process.env.ELEVENLABS_API_KEY = "test-key";
    process.env.ELEVENLABS_VOICE_ID = "voice-main";
    process.env.ELEVENLABS_BASE_URL = tts.url;
  };

  it("is off without keys and never claims availability", async () => {
    delete process.env.ELEVENLABS_API_KEY;
    expect(features.premiumTts()).toBe(false);
    expect(premiumVoiceAvailable("ultimate")).toBe(false);
    await expect(synthesizeSpeech("ultimate", { text: "Hello", lang: "en" })).rejects.toMatchObject({ code: "not_configured" });
  });

  it("is limited to plans that include it and validates input", async () => {
    configure();
    expect(features.premiumTts()).toBe(true);
    expect(premiumVoiceAvailable("free")).toBe(false);
    expect(premiumVoiceAvailable("plus")).toBe(false);
    expect(premiumVoiceAvailable("ultimate")).toBe(true);
    await expect(synthesizeSpeech("plus", { text: "Hello", lang: "en" })).rejects.toMatchObject({ code: "plan" });
    await expect(synthesizeSpeech("ultimate", { text: "", lang: "en" })).rejects.toMatchObject({ code: "invalid" });
    await expect(synthesizeSpeech("ultimate", { text: "Hi", lang: "xx" })).rejects.toMatchObject({ code: "invalid" });
    expect(tts.seen).toHaveLength(0);
  });

  it("sends the documented request, returns audio and caches repeats", async () => {
    configure();
    process.env.ELEVENLABS_VOICE_ID_ZH = "voice-zh";
    const before = tts.seen.length;
    const out = await synthesizeSpeech("ultimate", { text: "  Good   morning! ", lang: "en" });
    expect(out.contentType).toBe("audio/mpeg");
    expect(Buffer.from(out.audio).toString()).toBe("ID3-fake-mp3-bytes");
    expect(out.cached).toBe(false);
    const req = tts.seen[before];
    expect(req.method).toBe("POST");
    expect(req.url).toBe("/v1/text-to-speech/voice-main?output_format=mp3_44100_128");
    expect(req.headers["xi-api-key"]).toBe("test-key");
    expect(JSON.parse(req.body.toString())).toEqual({ text: "Good morning!", model_id: "eleven_multilingual_v2" });

    const again = await synthesizeSpeech("ultimate", { text: "Good morning!", lang: "en" });
    expect(again.cached).toBe(true);
    expect(tts.seen.length).toBe(before + 1);

    await synthesizeSpeech("ultimate", { text: "你好", lang: "zh" });
    expect(tts.seen.at(-1)!.url).toContain("/v1/text-to-speech/voice-zh?");
  });

  it("maps provider failures to an upstream error", async () => {
    configure();
    fail = true;
    try {
      await expect(synthesizeSpeech("ultimate", { text: "Fails", lang: "en" })).rejects.toBeInstanceOf(TtsError);
      await expect(synthesizeSpeech("ultimate", { text: "Fails", lang: "en" })).rejects.toMatchObject({ code: "upstream" });
    } finally {
      fail = false;
    }
  });
});

describe("pronunciation assessment (Azure AI Speech)", () => {
  let azure: Awaited<ReturnType<typeof httpDouble>>;
  let mode: "ok" | "nomatch" | "error" = "ok";
  let ctx: LearnerCtx & { voiceConsent: boolean; voiceCloudConsent: boolean };
  const wav = encodeWav(new Float32Array(ASSESS_SAMPLE_RATE).map((_, i) => Math.sin(i / 8) * 0.3), ASSESS_SAMPLE_RATE);

  beforeAll(async () => {
    azure = await httpDouble((req, res) => {
      if (mode === "error") return void res.writeHead(500).end();
      if (mode === "nomatch") return void res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ RecognitionStatus: "NoMatch" }));
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          RecognitionStatus: "Success",
          NBest: [
            {
              Display: "I think three of them are thirsty.",
              AccuracyScore: 74,
              FluencyScore: 88,
              CompletenessScore: 100,
              PronScore: 80,
              Words: [
                { Word: "I", AccuracyScore: 100, ErrorType: "None" },
                { Word: "think", AccuracyScore: 38, ErrorType: "Mispronunciation", Phonemes: [{ Phoneme: "θ", AccuracyScore: 9 }, { Phoneme: "ɪ", AccuracyScore: 85 }] },
                { Word: "three", AccuracyScore: 92, ErrorType: "None" },
                { Word: "of", AccuracyScore: 100, ErrorType: "None" },
                { Word: "them", AccuracyScore: 95, ErrorType: "None" },
                { Word: "are", AccuracyScore: 100, ErrorType: "None" },
                { Word: "thirsty", AccuracyScore: 81, ErrorType: "None" },
              ],
            },
          ],
        }),
      );
    });
    const r = await createAccount({ email: "assess@example.com", password: "a long enough sentence", displayName: "Ada", locale: "tr", timezone: "Europe/Istanbul" });
    if (!r.ok) throw new Error(r.error);
    await enroll(await getDb(), r.userId, "en", "uk");
    ctx = { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 30, plan: "ultimate", voiceConsent: true, voiceCloudConsent: true };
  });
  afterAll(() => azure.close());
  const configure = () => {
    process.env.AZURE_SPEECH_KEY = "azure-test-key";
    process.env.AZURE_SPEECH_ENDPOINT = azure.url;
  };
  const target = "I think three of them are thirsty.";

  it("is off without keys and gated by plan and both consents", async () => {
    delete process.env.AZURE_SPEECH_KEY;
    expect(features.pronunciationAssessment()).toBe(false);
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "not_configured" });
    configure();
    expect(features.pronunciationAssessment()).toBe(true);
    await expect(assessPronunciation({ ...ctx, plan: "plus" }, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "plan" });
    await expect(assessPronunciation({ ...ctx, voiceConsent: false }, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "consent" });
    await expect(assessPronunciation({ ...ctx, voiceCloudConsent: false }, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "cloud_consent" });
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target: "not in the set", wav })).rejects.toMatchObject({ code: "invalid" });
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target, wav: encodeWav(new Float32Array(48000), 48000) })).rejects.toMatchObject({ code: "audio" });
    expect(azure.seen).toHaveLength(0);
  });

  it("sends the WAV with the documented headers and stores scores only", async () => {
    configure();
    const r = await assessPronunciation(ctx, { setId: "en.pr.th", target, wav });
    const req = azure.seen.at(-1)!;
    expect(req.url).toBe("/speech/recognition/conversation/cognitiveservices/v1?language=en-GB&format=detailed");
    expect(req.headers["ocp-apim-subscription-key"]).toBe("azure-test-key");
    expect(req.headers["content-type"]).toBe("audio/wav; codecs=audio/pcm; samplerate=16000");
    const params = JSON.parse(Buffer.from(String(req.headers["pronunciation-assessment"]), "base64").toString("utf8"));
    expect(params).toMatchObject({ ReferenceText: target, GradingSystem: "HundredMark", Granularity: "Phoneme", EnableMiscue: true });
    expect(req.body.equals(Buffer.from(wav))).toBe(true);

    expect(r).toMatchObject({ method: "azure-pa", score: 80, detail: { accuracy: 74, fluency: 88, completeness: 100 }, xp: 2 });
    expect(r.words.filter((w) => !w.ok).map((w) => [w.word, w.weakPhoneme?.phoneme])).toEqual([["think", "θ"]]);

    const db = await getDb();
    const rows = await db.select().from(s.pronunciationAttempts).where(eq(s.pronunciationAttempts.userId, ctx.userId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ method: "azure-pa", score: 80, recognizedText: target });
    // No column or detail field carries audio.
    expect(JSON.stringify(rows[0]).length).toBeLessThan(2000);
    const [m] = await db.select().from(s.mistakes).where(eq(s.mistakes.userId, ctx.userId));
    expect(m).toMatchObject({ source: "pronunciation", tag: "th-sound", corrected: "think" });
    expect(m.original).toContain("/θ/");
    const exported = await exportUserData(ctx.userId);
    expect(JSON.stringify(exported)).toContain("azure-pa");
  });

  it("reports silence and provider errors without scoring", async () => {
    configure();
    const db = await getDb();
    const count = async () => (await db.select().from(s.pronunciationAttempts).where(eq(s.pronunciationAttempts.userId, ctx.userId))).length;
    const before = await count();
    mode = "nomatch";
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "nothing_heard" });
    mode = "error";
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target, wav })).rejects.toBeInstanceOf(SpeakingError);
    await expect(assessPronunciation(ctx, { setId: "en.pr.th", target, wav })).rejects.toMatchObject({ code: "upstream" });
    mode = "ok";
    expect(await count()).toBe(before);
  });

  it("records the separate cloud consent as its own audited event", async () => {
    const db = await getDb();
    await setConsents(db, ctx.userId, { voice: true, voice_cloud: true });
    const [st] = await db.select().from(s.userSettings).where(eq(s.userSettings.userId, ctx.userId));
    expect(st.voiceCloudConsent).toBe(true);
    const events = await db.select().from(s.consentEvents).where(eq(s.consentEvents.userId, ctx.userId));
    expect(events.some((e) => e.kind === "voice_cloud" && e.granted)).toBe(true);
  });
});
