/** Pure speech helpers: WAV encoding/validation and parsing of the assessment service's JSON. */
import { describe, expect, it } from "vitest";
import { ASSESS_SAMPLE_RATE, downsample, encodeWav, isAssessableWav, readWavHeader } from "@/lib/speech/wav";
import { parseAssessment } from "@/lib/speech/azure";
import { assessmentWords } from "@/server/services/speaking";
import { cleanTtsText, TTS_MAX_CHARS } from "@/server/services/tts";

describe("wav", () => {
  it("encodes 16-bit mono PCM that reads back", () => {
    const samples = new Float32Array(ASSESS_SAMPLE_RATE).map((_, i) => Math.sin(i / 10));
    const wav = encodeWav(samples, ASSESS_SAMPLE_RATE);
    expect(wav.length).toBe(44 + samples.length * 2);
    const info = readWavHeader(wav);
    expect(info).toMatchObject({ sampleRate: 16000, channels: 1, bitsPerSample: 16, dataBytes: samples.length * 2 });
    expect(info!.seconds).toBeCloseTo(1, 5);
    expect(isAssessableWav(info)).toBe(true);
  });

  it("rejects non-WAV, wrong rate, too short and too long clips", () => {
    expect(readWavHeader(new TextEncoder().encode("not a wav file at all, just some text bytes here"))).toBeNull();
    expect(isAssessableWav(readWavHeader(encodeWav(new Float32Array(48000), 48000)))).toBe(false);
    expect(isAssessableWav(readWavHeader(encodeWav(new Float32Array(1000), ASSESS_SAMPLE_RATE)))).toBe(false);
    expect(isAssessableWav(readWavHeader(encodeWav(new Float32Array(ASSESS_SAMPLE_RATE * 20), ASSESS_SAMPLE_RATE)))).toBe(false);
  });

  it("downsamples by averaging", () => {
    const out = downsample(new Float32Array([1, 1, 1, 0, 0, 0]), 48000, 16000);
    expect(Array.from(out)).toEqual([1, 0]);
    expect(() => downsample(new Float32Array(3), 8000, 16000)).toThrow();
  });
});

const word = (Word: string, AccuracyScore: number, ErrorType = "None", Phonemes: { Phoneme: string; AccuracyScore: number }[] = []) => ({ Word, AccuracyScore, ErrorType, Phonemes });

describe("assessment parsing", () => {
  it("reads scores placed flat on the NBest entry", () => {
    const a = parseAssessment({
      RecognitionStatus: "Success",
      NBest: [{ Display: "I think so.", AccuracyScore: 81, FluencyScore: 90, CompletenessScore: 100, PronScore: 86.4, Words: [word("I", 100), word("think", 42, "Mispronunciation", [{ Phoneme: "θ", AccuracyScore: 12 }, { Phoneme: "ɪ", AccuracyScore: 90 }]), word("so", 99)] }],
    });
    expect(a).toMatchObject({ recognized: "I think so.", accuracy: 81, fluency: 90, completeness: 100, pron: 86 });
    expect(a.words[1]).toEqual({ word: "think", accuracy: 42, errorType: "Mispronunciation", phonemes: [{ phoneme: "θ", accuracy: 12 }, { phoneme: "ɪ", accuracy: 90 }] });
    const words = assessmentWords(a);
    expect(words.map((w) => w.ok)).toEqual([true, false, true]);
    expect(words[1].weakPhoneme).toEqual({ phoneme: "θ", accuracy: 12 });
  });

  it("reads scores nested under PronunciationAssessment and drops insertions", () => {
    const pa = (o: Record<string, unknown>) => ({ PronunciationAssessment: o });
    const a = parseAssessment({
      RecognitionStatus: "Success",
      DisplayText: "Three trees.",
      NBest: [
        {
          ...pa({ AccuracyScore: 70, FluencyScore: 60, CompletenessScore: 50, PronScore: 63 }),
          Words: [
            { Word: "three", ...pa({ AccuracyScore: 55, ErrorType: "Mispronunciation" }), Phonemes: [{ Phoneme: "θ", ...pa({ AccuracyScore: 30 }) }] },
            { Word: "uh", ...pa({ AccuracyScore: 0, ErrorType: "Insertion" }) },
            { Word: "trees", ...pa({ AccuracyScore: 0, ErrorType: "Omission" }) },
          ],
        },
      ],
    });
    expect(a).toMatchObject({ recognized: "Three trees.", accuracy: 70, fluency: 60, completeness: 50, pron: 63 });
    const words = assessmentWords(a);
    expect(words.map((w) => [w.word, w.ok, w.errorType])).toEqual([
      ["three", false, "Mispronunciation"],
      ["trees", false, "Omission"],
    ]);
  });

  it("treats no-match and malformed answers as failures, not scores", () => {
    expect(() => parseAssessment({ RecognitionStatus: "NoMatch" })).toThrowError(/422/);
    expect(() => parseAssessment({ RecognitionStatus: "Success", NBest: [] })).toThrow();
    expect(() => parseAssessment({ RecognitionStatus: "Success", NBest: [{ Display: "x" }] })).toThrow();
    expect(() => parseAssessment("oops")).toThrow();
  });
});

describe("tts input", () => {
  it("normalises whitespace and enforces the length cap", () => {
    expect(cleanTtsText("  Hello \n  world ")).toBe("Hello world");
    expect(cleanTtsText("")).toBeNull();
    expect(cleanTtsText(42)).toBeNull();
    expect(cleanTtsText("a".repeat(TTS_MAX_CHARS + 1))).toBeNull();
  });
});
