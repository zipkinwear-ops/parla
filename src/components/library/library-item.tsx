"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Eye, EyeOff, Play, Square, Volume2, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn, fmt } from "@/lib/utils";
import { lookup } from "@/i18n";
import { speakSequence, useTts } from "@/components/lesson/speech";
import { submitComprehensionAction, type ComprehensionResult } from "@/server/actions/library";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Question = { q: string; options: string[] };
type Lang = { code: string; tts: string; dir: "ltr" | "rtl" };

export function ComprehensionQuiz({ kind, id, questions, lang }: { kind: "reading" | "listening"; id: string; questions: Question[]; lang: Lang }) {
  const { t } = useI18n();
  const L = t.library;
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [result, setResult] = useState<ComprehensionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const complete = answers.every((a) => a !== null);
  const graded = result?.ok ? result : null;

  function submit() {
    if (!complete || pending) return;
    startTransition(async () => {
      try {
        setResult(await submitComprehensionAction({ kind, id, answers: answers as number[] }));
      } catch {
        setResult({ ok: false, error: "server" });
      }
    });
  }

  function reset() {
    setAnswers(questions.map(() => null));
    setResult(null);
  }

  return (
    <Card className="p-5" data-testid="comprehension">
      <h2 className="mb-4 text-lg font-bold">{L.questions}</h2>
      <ol className="space-y-5">
        {questions.map((q, qi) => (
          <li key={qi}>
            <fieldset disabled={!!graded || pending}>
              <legend className="mb-2 font-semibold" dir={lang.dir} lang={lang.code}>
                {qi + 1}. {q.q}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oi) => {
                  const chosen = answers[qi] === oi;
                  const isRight = graded && graded.results[qi].answer === oi;
                  const isWrongPick = graded && chosen && !graded.results[qi].correct;
                  return (
                    <label
                      key={oi}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-turquoise-300",
                        chosen ? "border-turquoise-500 bg-turquoise-50 dark:bg-turquoise-400/12" : "border-line hover:bg-surface-2",
                        isRight && "border-leaf-500 bg-leaf-50 dark:bg-leaf-400/12",
                        isWrongPick && "border-coral-500 bg-coral-50 dark:bg-coral-400/12",
                      )}
                    >
                      <input
                        type="radio"
                        className="sr-only"
                        name={`q${qi}`}
                        checked={chosen}
                        onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      />
                      <span dir={lang.dir} lang={lang.code} className="flex-1">
                        {opt}
                      </span>
                      {isRight && <Check size={18} className="text-leaf-600" aria-label={t.lesson.correct} />}
                      {isWrongPick && <X size={18} className="text-coral-600" aria-label={t.lesson.incorrect} />}
                    </label>
                  );
                })}
              </div>
              {graded && !graded.results[qi].correct && (
                <p className="mt-2 text-sm text-ink-soft">{fmt(L.correctAnswer, { a: q.options[graded.results[qi].answer] })}</p>
              )}
            </fieldset>
          </li>
        ))}
      </ol>

      <div className="mt-6" aria-live="polite">
        {graded ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3" data-testid="comprehension-result">
            <div>
              <p className="font-extrabold">{fmt(L.result, { c: graded.correct, t: graded.total })}</p>
              <p className="text-sm text-ink-soft">{graded.xp > 0 ? fmt(L.xp, { n: graded.xp }) : L.noXp}</p>
            </div>
            <Button variant="secondary" onClick={reset}>
              {L.tryAgain}
            </Button>
          </div>
        ) : (
          <>
            {result && !result.ok && (
              <p role="alert" className="mb-3 font-semibold text-coral-700 dark:text-coral-300">
                {lookup(t, `library.errors.${result.error}`) ?? L.errors.server}
              </p>
            )}
            <Button onClick={submit} disabled={!complete || pending} data-testid="comprehension-submit">
              {pending ? t.common.saving : L.submit}
            </Button>
            {!complete && <p className="mt-2 text-sm text-ink-soft">{L.answerAll}</p>}
          </>
        )}
      </div>
    </Card>
  );
}

export function ReadingText({ paragraphs, glossary, lang, rate }: { paragraphs: string[]; glossary: { term: string; tr: string; def?: string }[]; lang: Lang; rate: number }) {
  const { t, locale } = useI18n();
  const L = t.library;
  const tts = useTts(lang.tts, rate);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
      <Card className="p-5">
        <div className="space-y-4 text-lg leading-relaxed" dir={lang.dir} lang={lang.code} data-testid="reading-text">
          {paragraphs.map((p, i) => (
            <p key={i} className="group">
              {p}
              {tts.hasVoice && (
                <button
                  type="button"
                  onClick={() => tts.speak(p)}
                  className="ml-2 inline-grid h-7 w-7 place-items-center rounded-lg align-middle text-ink-faint hover:bg-surface-2 hover:text-ink"
                  aria-label={L.readAloud}
                >
                  <Volume2 size={16} aria-hidden />
                </button>
              )}
            </p>
          ))}
        </div>
      </Card>
      {glossary.length > 0 && (
        <Card className="h-fit p-4">
          <h2 className="mb-2 font-bold">{L.glossary}</h2>
          <dl className="space-y-2 text-sm">
            {glossary.map((g) => (
              <div key={g.term}>
                <dt className="font-semibold" dir={lang.dir} lang={lang.code}>
                  {g.term}
                </dt>
                <dd className="text-ink-soft" lang={locale}>
                  {g.tr}
                  {g.def ? ` — ${g.def}` : ""}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </div>
  );
}

export function ListeningPlayer({ lines, lang, accent, rate }: { lines: { speaker: string; text: string; voice?: "a" | "b" }[]; lang: Lang; accent: string; rate: number }) {
  const { t } = useI18n();
  const L = t.library;
  const tts = useTts(accent, rate);
  const [playing, setPlaying] = useState<number | null>(null);
  const [transcript, setTranscript] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  function play(from = 0, only = false) {
    stopRef.current?.();
    const slice = only ? [lines[from]] : lines.slice(from);
    stopRef.current = speakSequence(accent, slice, {
      rate,
      onLine: (i) => setPlaying(from + i),
      onEnd: () => setPlaying(null),
    });
  }

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(null);
  }

  // Dialogues use the device's voices (two speakers), even when a premium voice is on.
  const noVoice = tts.deviceVoicesKnown && !tts.deviceVoice;
  const showText = transcript || noVoice || !tts.deviceSupported;

  return (
    <Card className="p-5" data-testid="listening-player">
      <div className="flex flex-wrap items-center gap-3">
        {tts.deviceVoice &&
          (playing === null ? (
            <Button onClick={() => play(0)}>
              <Play size={18} aria-hidden /> {L.listenAll}
            </Button>
          ) : (
            <Button variant="secondary" onClick={stop}>
              <Square size={16} aria-hidden /> {L.stop}
            </Button>
          ))}
        {!noVoice && tts.deviceSupported && (
          <Button variant="ghost" onClick={() => setTranscript((v) => !v)} aria-expanded={transcript} data-testid="toggle-transcript">
            {transcript ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            {transcript ? L.hideTranscript : L.showTranscript}
          </Button>
        )}
      </div>
      {(noVoice || !tts.deviceSupported) && <p className="mt-3 text-sm text-ink-soft">{L.noVoice}</p>}
      {!showText && <p className="mt-3 text-sm text-ink-soft">{L.transcriptHint}</p>}
      {showText && (
        <ol className="mt-4 space-y-2" dir={lang.dir} lang={lang.code} data-testid="transcript">
          {lines.map((l, i) => (
            <li key={i} className={cn("flex items-start gap-2 rounded-xl px-3 py-2", playing === i ? "bg-turquoise-50 dark:bg-turquoise-400/12" : "bg-surface-2")}>
              <span className="shrink-0 font-bold">{l.speaker}:</span>
              <span className="flex-1">{l.text}</span>
              {tts.hasVoice && (
                <button type="button" onClick={() => play(i, true)} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-faint hover:bg-surface hover:text-ink" aria-label={L.listenLine}>
                  <Volume2 size={16} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
