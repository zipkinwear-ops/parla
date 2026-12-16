"use client";

/**
 * Speech, honestly labelled:
 *  - TTS: when the server reports a premium voice for this user (operator
 *    configured ElevenLabs and the plan includes it), audio comes from
 *    /api/speech/tts; on any failure we fall back to the device voice.
 *    Otherwise the Web Speech API voices installed on the device are used. If
 *    no voice exists for the language we say so instead of pretending.
 *  - Speech recognition (Chrome/Edge/Safari) gives a transcript; we compare it
 *    to the target text. This checks intelligibility, not phonemes.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSpeechConfig } from "./speech-config";

// ── Text to speech ──
let voices: SpeechSynthesisVoice[] = [];
const voiceListeners = new Set<() => void>();

function loadVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  voices = window.speechSynthesis.getVoices();
  voiceListeners.forEach((l) => l());
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

function pickVoice(locale: string): SpeechSynthesisVoice | undefined {
  const lc = locale.toLowerCase();
  const base = lc.split("-")[0];
  const exact = voices.filter((v) => v.lang.toLowerCase().replace("_", "-") === lc);
  const sameLang = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = exact.length ? exact : sameLang;
  // Prefer higher-quality network/neural voices when the browser offers them.
  return pool.find((v) => /natural|neural|google|premium|enhanced/i.test(v.name)) ?? pool[0];
}

function subscribeVoices(cb: () => void) {
  voiceListeners.add(cb);
  return () => voiceListeners.delete(cb);
}

// ── Premium voice (server proxy) ──
const audioUrls = new Map<string, Promise<string>>();
const AUDIO_CACHE = 40;
/** After a refusal (plan/config) stop asking for this page load; after a transient failure, pause briefly. */
let premiumBlockedUntil = 0;
let currentAudio: HTMLAudioElement | null = null;
let playToken = 0;

function premiumAudio(text: string, lang: string): Promise<string> {
  const key = `${lang}\u0000${text}`;
  const hit = audioUrls.get(key);
  if (hit) return hit;
  const p = fetch("/api/speech/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang }) }).then(async (res) => {
    if (!res.ok) {
      premiumBlockedUntil = Date.now() + (res.status === 403 || res.status === 404 ? Infinity : 60_000);
      throw new Error(`tts_${res.status}`);
    }
    return URL.createObjectURL(await res.blob());
  });
  p.catch(() => audioUrls.delete(key));
  audioUrls.set(key, p);
  while (audioUrls.size > AUDIO_CACHE) {
    const [oldKey, oldUrl] = audioUrls.entries().next().value as [string, Promise<string>];
    audioUrls.delete(oldKey);
    oldUrl.then((u) => URL.revokeObjectURL(u)).catch(() => {});
  }
  return p;
}

function stopAll() {
  playToken++;
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

function deviceSpeak(locale: string, rate: number, text: string, opts?: { slow?: boolean; onEnd?: () => void }) {
  const voice = pickVoice(locale);
  if (!voice) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = Math.max(0.5, Math.min(1.5, rate * (opts?.slow ? 0.65 : 1)));
  if (opts?.onEnd) {
    let fired = false;
    const done = () => {
      if (!fired) {
        fired = true;
        opts.onEnd?.();
      }
    };
    u.onend = done;
    u.onerror = done;
  }
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export function useTts(locale: string, rate = 1) {
  const { premiumVoice } = useSpeechConfig();
  const count = useSyncExternalStore(
    subscribeVoices,
    () => voices.length,
    () => -1,
  );
  const supported = count !== -1 && typeof window !== "undefined" && "speechSynthesis" in window;
  const deviceVoice = supported && !!pickVoice(locale);
  const premium = premiumVoice && count !== -1;
  const hasVoice = premium || deviceVoice;
  const speak = useCallback(
    (text: string, opts?: { slow?: boolean; onEnd?: () => void }) => {
      if (!text) return false;
      stopAll();
      if (premium && Date.now() >= premiumBlockedUntil) {
        const token = playToken;
        let finished = false;
        const end = () => {
          if (!finished) {
            finished = true;
            opts?.onEnd?.();
          }
        };
        const fallback = () => {
          if (token !== playToken || finished) return;
          if (!(supported && deviceSpeak(locale, rate, text, opts))) end();
        };
        premiumAudio(text, locale.split("-")[0])
          .then((url) => {
            if (token !== playToken) return;
            const a = new Audio(url);
            a.playbackRate = Math.max(0.5, Math.min(1.5, rate * (opts?.slow ? 0.7 : 1)));
            a.onended = end;
            a.onerror = fallback;
            currentAudio = a;
            a.play().catch(fallback);
          })
          .catch(fallback);
        return true;
      }
      if (!supported) return false;
      return deviceSpeak(locale, rate, text, opts);
    },
    [locale, rate, supported, premium],
  );
  useEffect(() => () => stopAll(), []);
  // count === 0 can be transient while voices load; only report "no voice" once voices are known.
  // `device*` describe the installed voices only (used by multi-voice dialogues, which stay on the device).
  return { speak, supported: supported || premium, hasVoice, premium, voicesKnown: count > 0 || premium, deviceSupported: supported, deviceVoice, deviceVoicesKnown: count > 0 };
}

/**
 * Speaks a reply that is still streaming, chunk by chunk, in order. With the
 * premium voice, audio for later chunks is fetched while the current one
 * plays; any failure falls back to the device voice for that chunk. Anything
 * else that starts speaking (stopAll) silences the queue.
 */
export class SpeechQueue {
  private locale = "en-US";
  private rate = 1;
  private premium = false;
  private device = false;
  private onStart: (() => void) | null = null;
  private items: { text: string; audio: Promise<string> | null }[] = [];
  private playing = false;
  private ended = false;
  private onDone: (() => void) | null = null;
  private token = -1;

  configure(cfg: { locale: string; rate: number; premium: boolean; device: boolean }) {
    this.locale = cfg.locale;
    this.rate = cfg.rate;
    this.premium = cfg.premium;
    this.device = cfg.device;
  }

  /** Starts a new reply: stops whatever is playing. `onStart` runs each time a chunk starts playing. */
  begin(onStart?: () => void) {
    stopAll();
    this.onStart = onStart ?? null;
    this.token = playToken;
    this.items = [];
    this.playing = false;
    this.ended = false;
    this.onDone = null;
  }

  push(text: string) {
    if (this.token !== playToken || !text.trim()) return;
    const audio = this.premium && Date.now() >= premiumBlockedUntil ? premiumAudio(text, this.locale.split("-")[0]) : null;
    audio?.catch(() => {}); // handled when the chunk is played
    this.items.push({ text, audio });
    if (!this.playing) this.next();
  }

  /** No more chunks will come; `onDone` runs once everything queued has been spoken (not if stopped). */
  end(onDone: () => void) {
    this.ended = true;
    this.onDone = onDone;
    if (!this.playing && !this.items.length) this.finish();
  }

  stop() {
    this.items = [];
    this.playing = false;
    this.ended = false;
    this.onDone = null;
    stopAll();
  }

  private finish() {
    if (this.token !== playToken) return;
    const cb = this.onDone;
    this.onDone = null;
    this.ended = false;
    cb?.();
  }

  private next() {
    if (this.token !== playToken) {
      this.playing = false;
      return;
    }
    const item = this.items.shift();
    if (!item) {
      this.playing = false;
      if (this.ended) this.finish();
      return;
    }
    this.playing = true;
    this.onStart?.();
    const token = this.token;
    let advanced = false;
    const advance = () => {
      if (advanced || token !== playToken) return;
      advanced = true;
      this.next();
    };
    const onDevice = () => {
      if (advanced || token !== playToken) return;
      if (!(this.device && deviceSpeak(this.locale, this.rate, item.text, { onEnd: advance }))) advance();
    };
    if (!item.audio) return onDevice();
    item.audio
      .then((url) => {
        if (token !== playToken) return;
        const a = new Audio(url);
        a.playbackRate = Math.max(0.5, Math.min(1.5, this.rate));
        a.onended = advance;
        a.onerror = onDevice;
        currentAudio = a;
        a.play().catch(onDevice);
      })
      .catch(onDevice);
  }
}

export function useSpeechQueue(locale: string, rate = 1) {
  const { premiumVoice } = useSpeechConfig();
  const count = useSyncExternalStore(
    subscribeVoices,
    () => voices.length,
    () => -1,
  );
  const supported = count !== -1 && typeof window !== "undefined" && "speechSynthesis" in window;
  const device = supported && !!pickVoice(locale);
  const premium = premiumVoice && count !== -1;
  const [queue] = useState(() => new SpeechQueue());
  useEffect(() => queue.configure({ locale, rate, premium, device }), [queue, locale, rate, premium, device]);
  useEffect(() => () => queue.stop(), [queue]);
  return queue;
}

/**
 * Speaks several lines one after another (a dialogue). Speaker "b" gets a
 * slightly different pitch so two voices can be told apart even when the
 * device has only one voice for the language. Returns a stop function, or
 * null when no voice is available.
 */
export function speakSequence(
  locale: string,
  lines: { text: string; voice?: "a" | "b" }[],
  opts: { rate?: number; onLine?: (index: number) => void; onEnd?: () => void } = {},
): (() => void) | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voice = pickVoice(locale);
  if (!voice || !lines.length) return null;
  const synth = window.speechSynthesis;
  let stopped = false;
  synth.cancel();
  const play = (i: number) => {
    if (stopped) return;
    if (i >= lines.length) return opts.onEnd?.();
    const u = new SpeechSynthesisUtterance(lines[i].text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = Math.max(0.5, Math.min(1.5, opts.rate ?? 1));
    u.pitch = lines[i].voice === "b" ? 0.8 : 1.1;
    u.onstart = () => opts.onLine?.(i);
    u.onend = () => play(i + 1);
    u.onerror = () => play(i + 1);
    synth.speak(u);
  };
  play(0);
  return () => {
    stopped = true;
    synth.cancel();
    opts.onEnd?.();
  };
}

// ── Speech recognition ──
type RecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type RecognitionState = "idle" | "listening" | "denied" | "error" | "unsupported";

export function useRecognition(locale: string) {
  const [state, setState] = useState<RecognitionState>("idle");
  const [transcript, setTranscript] = useState("");
  const ref = useRef<InstanceType<RecognitionCtor> | null>(null);
  const supported = useSyncExternalStore(
    () => () => {},
    () => !!getRecognition(),
    () => true,
  );

  /** Listens once. `onFinal` gets the recognised text; `onNothing` runs when recognition ends without any. */
  const start = useCallback(
    (onFinal: (text: string) => void, onNothing?: () => void) => {
      const Ctor = getRecognition();
      if (!Ctor) {
        setState("unsupported");
        return;
      }
      ref.current?.abort();
      const r = new Ctor();
      r.lang = locale;
      r.interimResults = true;
      r.maxAlternatives = 3;
      r.continuous = false;
      let finalText = "";
      r.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
        setTranscript(text);
        const lastResult = e.results[e.results.length - 1];
        if (lastResult.isFinal) finalText = text;
      };
      r.onerror = (e) => setState(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "idle" : "error");
      r.onend = () => {
        setState((s) => (s === "listening" ? "idle" : s));
        if (finalText) onFinal(finalText);
        else onNothing?.();
      };
      setTranscript("");
      setState("listening");
      ref.current = r;
      try {
        r.start();
      } catch {
        setState("error");
      }
    },
    [locale],
  );

  const stop = useCallback(() => ref.current?.stop(), []);
  /** Stops without delivering a result (used when leaving hands-free mode). */
  const abort = useCallback(() => {
    const r = ref.current;
    if (!r) return;
    r.onend = null;
    r.abort();
    setState("idle");
  }, []);
  useEffect(() => () => ref.current?.abort(), []);
  return { supported, state, transcript, start, stop, abort };
}
