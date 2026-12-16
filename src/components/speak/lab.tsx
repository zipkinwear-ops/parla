"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, AudioLines, Ear, Lightbulb, Loader2, Mic, Square, Turtle, Volume2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn, fmt } from "@/lib/utils";
import type { LangInfo } from "@/components/lesson/views";
import { useRecognition, useTts } from "@/components/lesson/speech";
import { grantVoiceCloudConsentAction, grantVoiceConsentAction, submitPronunciationAction } from "@/server/actions/speaking";
import type { SpeakingResult } from "@/server/services/speaking";
import { useWavRecorder } from "./recorder";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Result = Pick<SpeakingResult, "score" | "words" | "confusedWith" | "detail"> & { heard: string };

/** Server-side phoneme assessment for this user: off (not configured), plan (needs Ultimate AI), consent (needs opt-in), on. */
export type AssessmentMode = "off" | "plan" | "consent" | "on";

export function PronunciationLab({
  set,
  lang,
  voiceConsent,
  speechRate,
  assessment = "off",
}: {
  set: { id: string; title: string; focus: string; tip: string; pairs: [string, string][]; sentences: string[] };
  lang: LangInfo;
  voiceConsent: boolean;
  speechRate: number;
  assessment?: AssessmentMode;
}) {
  const { t } = useI18n();
  const S = t.speak;
  const tts = useTts(lang.tts, speechRate);
  const rec = useRecognition(lang.tts);
  const recorder = useWavRecorder();
  const [active, setActive] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [note, setNote] = useState<string | null>(null);
  // Falls back to browser recognition for the rest of the visit if the assessment service fails.
  const [cloudFailed, setCloudFailed] = useState(false);
  const [, startSave] = useTransition();
  const cloud = assessment === "on" && voiceConsent && recorder.supported && !cloudFailed;
  const canSpeak = voiceConsent && (cloud || rec.supported);
  const listeningNow = cloud ? recorder.state === "recording" : rec.state === "listening";

  async function assess(target: string, wav: Uint8Array) {
    setBusy(target);
    try {
      const res = await fetch(`/api/speech/assess?set=${encodeURIComponent(set.id)}&target=${encodeURIComponent(target)}`, {
        method: "POST",
        headers: { "content-type": "audio/wav" },
        body: new Blob([wav.buffer as ArrayBuffer], { type: "audio/wav" }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: SpeakingResult; error?: string } | null;
      if (res.ok && data?.ok && data.result) {
        const r = data.result;
        setResults((cur) => ({ ...cur, [target]: { score: r.score, words: r.words, confusedWith: r.confusedWith, detail: r.detail, heard: r.heard ?? "" } }));
      } else if (data?.error === "nothing_heard" || data?.error === "audio") {
        setNote(S.nothingHeard);
      } else if (data?.error === "rate_limited") {
        setNote(t.tutor.errors.rate_limited);
      } else {
        setCloudFailed(true);
        setNote(S.assessFallback);
      }
    } catch {
      setCloudFailed(true);
      setNote(S.assessFallback);
    } finally {
      setBusy(null);
    }
  }

  function say(target: string) {
    if (busy) return;
    if (cloud) {
      if (recorder.state === "recording") {
        recorder.stop();
        return;
      }
      setNote(null);
      setActive(target);
      void recorder.start((wav) => void assess(target, wav));
      return;
    }
    if (rec.state === "listening") {
      rec.stop();
      return;
    }
    setNote(null);
    setActive(target);
    rec.start((heard) => {
      startSave(async () => {
        const r = await submitPronunciationAction({ setId: set.id, target, transcript: heard });
        if (r.ok) setResults((cur) => ({ ...cur, [target]: { ...r.result, heard } }));
        else setNote(t.tutor.errors[r.error === "rate_limited" ? "rate_limited" : "invalid_output"]);
      });
    });
  }

  const recNote = cloud
    ? recorder.state === "denied"
      ? S.micDenied
      : recorder.state === "error"
        ? S.recordError
        : null
    : rec.state === "denied"
      ? S.micDenied
      : rec.state === "error"
        ? S.nothingHeard
        : null;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <header className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-2 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur">
        <Link href="/speak" className="inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-surface-2" aria-label={S.back}>
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold">{set.title}</h1>
          <p className="text-xs text-ink-soft">
            {lang.name} · <span className="font-mono">{set.focus}</span>
          </p>
        </div>
      </header>

      <Card className="mb-5 flex gap-3 p-4">
        <Lightbulb className="mt-0.5 shrink-0 text-sun-600 dark:text-sun-300" size={20} aria-hidden />
        <div>
          <p className="font-semibold">{S.tip}</p>
          <p className="mt-1 text-sm text-ink-soft">{set.tip}</p>
        </div>
      </Card>

      {tts.voicesKnown && !tts.hasVoice && <p className="mb-4 rounded-xl bg-sun-100 px-4 py-3 text-sm dark:bg-sun-500/15">{S.noVoice}</p>}
      {!voiceConsent && (
        <Card className="mb-5 p-4">
          <p className="font-semibold">{S.consentTitle}</p>
          <p className="mt-1 text-sm text-ink-soft">{S.consentBody}</p>
          <form action={grantVoiceConsentAction} className="mt-3">
            <input type="hidden" name="back" value={`/speak/${encodeURIComponent(set.id)}`} />
            <Button type="submit" size="sm">
              {S.consentCta}
            </Button>
          </form>
        </Card>
      )}
      {assessment === "consent" && voiceConsent && (
        <Card className="mb-5 p-4" data-testid="assess-consent">
          <p className="flex items-center gap-2 font-semibold">
            <AudioLines size={18} aria-hidden /> {S.assessConsentTitle}
          </p>
          <p className="mt-1 text-sm text-ink-soft">{S.assessConsentBody}</p>
          <form action={grantVoiceCloudConsentAction} className="mt-3">
            <input type="hidden" name="back" value={`/speak/${encodeURIComponent(set.id)}`} />
            <Button type="submit" size="sm" variant="secondary">
              {S.assessConsentCta}
            </Button>
          </form>
        </Card>
      )}
      {assessment === "plan" && (
        <p className="mb-4 rounded-xl bg-lavender-100 px-4 py-3 text-sm dark:bg-lavender-500/15">
          {S.assessPlan}{" "}
          <Link href="/plans" className="font-semibold underline">
            {S.assessPlanCta}
          </Link>
        </p>
      )}
      {cloud && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-turquoise-100 px-4 py-3 text-sm dark:bg-turquoise-500/15" data-testid="assess-on">
          <AudioLines size={16} aria-hidden /> {S.assessOn}
        </p>
      )}
      {voiceConsent && !cloud && !rec.supported && <p className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-sm">{S.noRecognition}</p>}
      {(note || recNote) && (
        <p role="alert" className="mb-4 rounded-xl bg-coral-100 px-4 py-3 text-sm font-semibold text-coral-700 dark:bg-coral-500/15 dark:text-coral-200">
          {note ?? recNote}
        </p>
      )}

      {tts.hasVoice && set.pairs.length > 0 && <EarTraining pairs={set.pairs} speak={tts.speak} dir={lang.dir} />}

      {set.pairs.length > 0 && (
        <section className="mb-6">
          <h2 className="text-lg font-bold">{S.pairs}</h2>
          <p className="mb-3 text-sm text-ink-soft">{S.pairsHint}</p>
          <ul className="space-y-2">
            {set.pairs.map(([a, b]) => (
              <li key={`${a}-${b}`} className="grid grid-cols-2 gap-2">
                {[a, b].map((w) => (
                  <Target
                    key={w}
                    text={w}
                    dir={lang.dir}
                    speak={tts.hasVoice ? tts.speak : null}
                    canSpeak={canSpeak}
                    listening={listeningNow && active === w}
                    busy={busy === w}
                    transcript={active === w && !cloud ? rec.transcript : ""}
                    onSay={() => say(w)}
                    result={results[w]}
                    compact
                  />
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {set.sentences.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{S.sentences}</h2>
          <ul className="space-y-2">
            {set.sentences.map((s) => (
              <li key={s}>
                <Target
                  text={s}
                  dir={lang.dir}
                  speak={tts.hasVoice ? tts.speak : null}
                  canSpeak={canSpeak}
                  listening={listeningNow && active === s}
                  busy={busy === s}
                  transcript={active === s && !cloud ? rec.transcript : ""}
                  onSay={() => say(s)}
                  result={results[s]}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-8 text-xs text-ink-faint">{cloud ? S.howAssess : S.how}</p>
    </div>
  );
}

function Target({
  text,
  dir,
  speak,
  canSpeak,
  listening,
  busy,
  transcript,
  onSay,
  result,
  compact,
}: {
  text: string;
  dir: "ltr" | "rtl";
  speak: ((s: string, o?: { slow?: boolean }) => boolean) | null;
  canSpeak: boolean;
  listening: boolean;
  busy?: boolean;
  transcript: string;
  onSay: () => void;
  result?: Result;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const S = t.speak;
  const tone = !result ? "" : result.score >= 80 ? "border-leaf-400" : result.score >= 50 ? "border-sun-400" : "border-coral-400";
  return (
    <div className={cn("surface-card p-3", tone)} data-testid="speak-target">
      <div className="flex items-center gap-2">
        <p dir={dir} className={cn("flex-1 font-semibold", compact ? "text-lg" : "")}>
          {result
            ? result.words.map((w, i) => (
                <span
                  key={i}
                  className={w.ok ? "" : "text-coral-600 underline decoration-wavy dark:text-coral-300"}
                  title={w.accuracy !== undefined ? `${w.accuracy}/100${w.weakPhoneme ? ` · /${w.weakPhoneme.phoneme}/ ${w.weakPhoneme.accuracy}` : ""}` : undefined}
                >
                  {w.word}{" "}
                </span>
              ))
            : text}
        </p>
        {speak && (
          <>
            <button type="button" onClick={() => speak(text)} className="rounded-lg p-2 text-ink-soft hover:bg-surface-2" aria-label={`${t.tutor.listen}: ${text}`}>
              <Volume2 size={18} aria-hidden />
            </button>
            {!compact && (
              <button type="button" onClick={() => speak(text, { slow: true })} className="rounded-lg p-2 text-ink-soft hover:bg-surface-2" aria-label={t.lesson.listenSlow}>
                <Turtle size={18} aria-hidden />
              </button>
            )}
          </>
        )}
        {canSpeak && (
          <button
            type="button"
            onClick={onSay}
            disabled={busy}
            aria-pressed={listening}
            aria-busy={busy}
            aria-label={`${busy ? S.assessing : S.say}: ${text}`}
            className={cn("inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-60", listening ? "bg-coral-500 text-white" : "bg-brand-soft text-brand hover:opacity-90")}
          >
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : listening ? <Square size={16} aria-hidden /> : <Mic size={16} aria-hidden />}
            {!compact && (busy ? S.assessing : listening ? S.listening : S.say)}
          </button>
        )}
      </div>
      {listening && transcript && <p className="mt-1 text-sm text-ink-soft">{fmt(S.heard, { t: transcript })}</p>}
      {result && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold">{result.score}/100</span>
          <span className="text-ink-soft">{fmt(S.heard, { t: result.heard })}</span>
          {result.detail && (
            <span className="text-ink-soft" data-testid="assess-detail">
              {fmt(S.subScores, { a: result.detail.accuracy, f: result.detail.fluency, c: result.detail.completeness })}
            </span>
          )}
          {result.confusedWith && <span className="w-full font-semibold text-coral-600 dark:text-coral-300">{fmt(S.confused, { w: result.confusedWith })}</span>}
          {result.detail && result.words.some((w) => !w.ok && w.weakPhoneme) && (
            <span className="w-full text-coral-700 dark:text-coral-200">
              {S.weakSounds}{" "}
              {result.words
                .filter((w) => !w.ok && w.weakPhoneme)
                .map((w) => `${w.word} /${w.weakPhoneme!.phoneme}/ (${w.weakPhoneme!.accuracy})`)
                .join(" · ")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function EarTraining({ pairs, speak, dir }: { pairs: [string, string][]; speak: (s: string) => boolean; dir: "ltr" | "rtl" }) {
  const { t } = useI18n();
  const S = t.speak;
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState<{ pair: [string, string]; answer: string } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ c: 0, n: 0 });
  // Order of the two options is fixed per round so the answer isn't always first.
  const options = useMemo(() => (current ? (round % 2 ? [...current.pair].reverse() : current.pair) : []), [current, round]);

  function play() {
    const pair = pairs[Math.floor(Math.random() * pairs.length)];
    const answer = pair[Math.random() < 0.5 ? 0 : 1];
    setCurrent({ pair, answer });
    setPicked(null);
    setRound((r) => r + 1);
    speak(answer);
  }
  function pick(w: string) {
    if (!current || picked) return;
    setPicked(w);
    setScore((s) => ({ c: s.c + (w === current.answer ? 1 : 0), n: s.n + 1 }));
  }
  return (
    <Card className="mb-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Ear size={20} aria-hidden /> {S.quiz}
          </h2>
          <p className="text-sm text-ink-soft">{S.quizHint}</p>
        </div>
        {score.n > 0 && <span className="text-sm font-semibold">{fmt(S.quizScore, score)}</span>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" onClick={current && !picked ? () => speak(current.answer) : play}>
          <Volume2 size={18} aria-hidden /> {current && !picked ? t.tutor.listen : S.quizPlay}
        </Button>
        {options.map((w) => (
          <button
            key={w}
            type="button"
            dir={dir}
            onClick={() => pick(w)}
            disabled={!!picked}
            className={cn(
              "rounded-xl border-2 px-4 py-2 font-semibold transition",
              !picked && "border-line hover:border-brand",
              picked && w === current?.answer && "border-leaf-500 bg-leaf-100 dark:bg-leaf-500/15",
              picked === w && w !== current?.answer && "border-coral-500 bg-coral-100 dark:bg-coral-500/15",
            )}
          >
            {w}
          </button>
        ))}
        {picked && current && (
          <span role="status" className="text-sm font-semibold">
            {picked === current.answer ? S.quizRight : fmt(S.quizWrong, { w: current.answer })}
          </span>
        )}
      </div>
    </Card>
  );
}
