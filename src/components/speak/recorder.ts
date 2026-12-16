"use client";

/**
 * Records one short clip from the microphone as 16 kHz mono PCM WAV, for
 * server-side pronunciation assessment. The clip lives only in memory: it is
 * sent once and dropped. Stops automatically after ASSESS_MAX_SECONDS.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ASSESS_MAX_SECONDS, ASSESS_SAMPLE_RATE, downsample, encodeWav } from "@/lib/speech/wav";

export type RecorderState = "idle" | "recording" | "denied" | "error";

type Session = { stop: (deliver: boolean) => void };

function canRecord() {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof window.AudioContext === "function";
}

export function useWavRecorder() {
  const [state, setState] = useState<RecorderState>("idle");
  const session = useRef<Session | null>(null);
  const supported = useSyncExternalStore(
    () => () => {},
    canRecord,
    () => true,
  );

  const start = useCallback(async (onClip: (wav: Uint8Array) => void) => {
    session.current?.stop(false);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      setState(err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError") ? "denied" : "error");
      return;
    }
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    // ScriptProcessorNode is deprecated but universally available and needs no extra module (CSP-friendly).
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    source.connect(proc);
    proc.connect(ctx.destination);
    let stopped = false;
    const timer = window.setTimeout(() => s.stop(true), ASSESS_MAX_SECONDS * 1000 - 250);
    const s: Session = {
      stop(deliver) {
        if (stopped) return;
        stopped = true;
        window.clearTimeout(timer);
        proc.onaudioprocess = null;
        source.disconnect();
        proc.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        const rate = ctx.sampleRate;
        void ctx.close();
        if (session.current === s) session.current = null;
        setState("idle");
        if (!deliver) return;
        const total = chunks.reduce((n, c) => n + c.length, 0);
        const all = new Float32Array(total);
        let o = 0;
        for (const c of chunks) {
          all.set(c, o);
          o += c.length;
        }
        if (rate < ASSESS_SAMPLE_RATE) {
          setState("error");
          return;
        }
        onClip(encodeWav(downsample(all, rate, ASSESS_SAMPLE_RATE), ASSESS_SAMPLE_RATE));
      },
    };
    session.current = s;
    setState("recording");
  }, []);

  const stop = useCallback(() => session.current?.stop(true), []);
  useEffect(() => () => session.current?.stop(false), []);
  return { supported, state, start, stop };
}
