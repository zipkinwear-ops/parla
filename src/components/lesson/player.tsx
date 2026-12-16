"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { Exercise, SubmittedAnswer } from "@/lib/learning/exercises";
import { checkAnswer, speechMatch } from "@/lib/learning/answer-check";
import type { ReviewPlanItem } from "@/server/services/learning";
import { submitSessionAction, type SessionInput } from "@/server/actions/learning";
import type { SessionSummary } from "@/server/services/learning";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { Mascot } from "@/components/ui/mascot";
import { cn } from "@/lib/utils";
import { useTts } from "./speech";
import { sfx } from "./sfx";
import { BuildView, ChoiceView, GrammarIntroView, IntroView, MatchView, SpeakView, Target, TypeView, type Draft, type GrammarCard, type LangInfo } from "./views";
import { SessionSummaryView } from "./summary";

export type SessionMeta =
  | { kind: "lesson"; lessonId: string; seed: string }
  | { kind: "review"; seed: string; plan: ReviewPlanItem[] }
  | { kind: "practice"; seed: string; tag: string };

type Feedback = { correct: boolean; typo: boolean; expected: string; why?: string; translation?: string };

const UNGRADED = new Set(["intro", "grammar_intro"]);

function expected(ex: Exercise): string {
  switch (ex.type) {
    case "choice":
      return ex.mode === "fill" ? ex.prompt.replace(/_{3,}/, ex.options[ex.answer]?.text ?? "") : (ex.options[ex.answer]?.text ?? "");
    case "build":
    case "type":
      return ex.accepted[0];
    case "speak":
      return ex.text;
    default:
      return "";
  }
}

/** Immediate client-side feedback. The server re-grades everything from the seed. */
function gradeLocal(ex: Exercise, d: Draft, lang: LangInfo): Feedback | null {
  switch (ex.type) {
    case "choice":
      if (typeof d.value !== "number") return null;
      return { correct: d.value === ex.answer, typo: false, expected: expected(ex), why: ex.why, translation: ex.translation };
    case "build":
    case "type": {
      const given = typeof d.value === "string" ? d.value : "";
      if (!given.trim()) return null;
      const r = checkAnswer(given, ex.accepted, lang.code);
      return { correct: r.correct, typo: r.typo, expected: ex.accepted[0] };
    }
    case "match":
      if (!d.done) return null;
      return { correct: (d.mistakes ?? 0) <= 1, typo: false, expected: "" };
    case "speak": {
      if (!d.transcript) return null;
      const r = speechMatch(ex.text, d.transcript, lang.code);
      return { correct: r.score >= 0.7, typo: r.score < 1, expected: ex.text };
    }
    default:
      return null;
  }
}

function toAnswer(ex: Exercise, d: Draft, ms: number): SubmittedAnswer {
  if (ex.type === "match") return { id: ex.id, mistakes: d.mistakes ?? 0, ms };
  if (ex.type === "speak") return { id: ex.id, transcript: d.transcript ?? "", ms };
  return { id: ex.id, value: d.value ?? null, ms };
}

export function LessonPlayer({
  title,
  exercises,
  meta,
  lang,
  grammar,
  voiceConsent,
  soundEffects,
  speechRate,
  exitHref,
}: {
  title: string;
  exercises: Exercise[];
  meta: SessionMeta;
  lang: LangInfo;
  grammar: Record<string, GrammarCard>;
  voiceConsent: boolean;
  soundEffects: boolean;
  speechRate: number;
  exitHref: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const tts = useTts(lang.tts, speechRate);
  const speak = tts.speak;
  const [queue, setQueue] = useState<number[]>(() => exercises.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [draft, setDraft] = useState<Draft>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [phase, setPhase] = useState<"play" | "saving" | "done" | "error">("play");
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const answers = useRef(new Map<string, SubmittedAnswer>());
  const retried = useRef(new Set<number>());
  const startedAt = useRef(0);
  const exStart = useRef(0);
  const [praise, setPraise] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  useEffect(() => {
    const now = Date.now();
    startedAt.current = now;
    exStart.current = now;
  }, []);

  const idx = queue[pos];
  const ex = exercises[idx];
  const gradedTotal = useMemo(() => exercises.filter((e) => !UNGRADED.has(e.type)).length, [exercises]);
  const progress = queue.length ? pos / queue.length : 1;

  const sfxOn = soundEffects;

  const submit = useCallback(async () => {
    setPhase("saving");
    setErrorCode(null);
    const list = [...answers.current.values()];
    const durationMs = Date.now() - startedAt.current;
    const input: SessionInput =
      meta.kind === "lesson"
        ? { kind: "lesson", lessonId: meta.lessonId, seed: meta.seed, answers: list, durationMs }
        : meta.kind === "review"
          ? { kind: "review", lang: lang.code, seed: meta.seed, plan: meta.plan, answers: list, durationMs }
          : { kind: "practice", lang: lang.code, tag: meta.tag, seed: meta.seed, answers: list, durationMs };
    try {
      const r = await submitSessionAction(input);
      if (r.ok) {
        setSummary(r.summary);
        setPhase("done");
        if (sfxOn) sfx.done();
      } else {
        setErrorCode(r.error);
        setPhase("error");
      }
    } catch {
      setErrorCode("network");
      setPhase("error");
    }
  }, [lang.code, meta, sfxOn]);

  const advance = useCallback(() => {
    setFeedback(null);
    setDraft({});
    exStart.current = Date.now();
    if (pos + 1 >= queue.length) {
      setPos(queue.length);
      void submit();
    } else setPos((p) => p + 1);
  }, [pos, queue.length, submit]);

  const gradeDraft = useCallback((d: Draft) => {
    if (!ex || feedback) return;
    if (UNGRADED.has(ex.type)) return advance();
    const fb = gradeLocal(ex, d, lang);
    if (!fb) return;
    if (!answers.current.has(ex.id)) {
      answers.current.set(ex.id, toAnswer(ex, d, Date.now() - exStart.current));
      setAnsweredCount(answers.current.size);
    }
    if (!fb.correct && !retried.current.has(idx) && ex.type !== "speak") {
      // Wrong answers come back once at the end of the session (practice only; the first attempt is what counts).
      retried.current.add(idx);
      setQueue((q) => [...q, idx]);
    }
    if (fb.correct) setPraise((n) => n + 1);
    if (sfxOn) (fb.correct ? sfx.correct : sfx.wrong)();
    setFeedback(fb);
  }, [advance, ex, feedback, idx, lang, sfxOn]);

  const check = useCallback(() => gradeDraft(draft), [draft, gradeDraft]);

  // Match and speech exercises check themselves as soon as they are complete.
  const setDraftAndAutoCheck = useCallback(
    (d: Draft) => {
      setDraft(d);
      if (d.done) gradeDraft(d);
    },
    [gradeDraft],
  );

  const skip = useCallback(() => {
    if (!ex) return;
    if (!answers.current.has(ex.id)) {
      answers.current.set(ex.id, { id: ex.id, skipped: true, ms: Date.now() - exStart.current });
      setAnsweredCount(answers.current.size);
    }
    advance();
  }, [advance, ex]);

  useEffect(() => {
    if (phase !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || confirmQuit) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON") return;
      e.preventDefault();
      if (feedback) advance();
      else check();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, check, confirmQuit, feedback, phase]);

  if (phase === "done" && summary) {
    return <SessionSummaryView summary={summary} lang={lang} exitHref={exitHref} onAgain={() => router.refresh()} />;
  }

  if (phase === "saving" || phase === "error") {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div className="flex flex-col items-center gap-4">
          <Mascot mood={phase === "error" ? "thinking" : "listening"} size={96} className={phase === "saving" ? "animate-float" : ""} />
          <p className="text-lg font-semibold" role="status">
            {phase === "saving" ? t.lesson.saving : t.lesson.saveFailed}
          </p>
          {phase === "error" && (
            <>
              {errorCode && <p className="text-xs text-ink-faint">({errorCode})</p>}
              <div className="flex gap-2">
                <Button onClick={() => void submit()}>{t.common.retry}</Button>
                <Button variant="secondary" onClick={() => router.push(exitHref)}>
                  {t.lesson.backHome}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!ex) return null;
  const graded = !UNGRADED.has(ex.type);
  const ready = graded ? !!gradeLocal(ex, draft, lang) : true;
  const praiseText = t.lesson.great[praise % t.lesson.great.length];

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-bg/90 px-4 py-4 backdrop-blur">
        <button type="button" onClick={() => setConfirmQuit(true)} className="rounded-xl p-2 text-ink-soft hover:bg-surface-2" aria-label={t.lesson.quit}>
          <X size={22} />
        </button>
        <ProgressBar value={progress} size="lg" label={`${title}: ${Math.round(progress * 100)}%`} />
        <span className="shrink-0 text-sm font-semibold text-ink-soft" aria-hidden>
          {Math.min(answeredCount, gradedTotal)}/{gradedTotal}
        </span>
      </header>

      <main id="main" className="flex-1 px-5 pb-48 pt-4" key={`${idx}-${pos}`}>
        <div className="animate-fade-up" data-testid="exercise" data-type={ex.type}>
          {ex.type === "intro" && <IntroView ex={ex} lang={lang} speak={speak} />}
          {ex.type === "grammar_intro" && <GrammarIntroView card={grammar[ex.grammarId]} lang={lang} speak={speak} />}
          {ex.type === "choice" && <ChoiceView ex={ex} lang={lang} speak={speak} draft={draft} setDraft={setDraft} locked={!!feedback} />}
          {ex.type === "build" && <BuildView ex={ex} lang={lang} draft={draft} setDraft={setDraft} locked={!!feedback} />}
          {ex.type === "type" && <TypeView ex={ex} lang={lang} speak={speak} draft={draft} setDraft={setDraft} locked={!!feedback} />}
          {ex.type === "match" && <MatchView ex={ex} lang={lang} speak={speak} setDraft={setDraftAndAutoCheck} locked={!!feedback} />}
          {ex.type === "speak" && <SpeakView ex={ex} lang={lang} speak={speak} draft={draft} setDraft={setDraftAndAutoCheck} locked={!!feedback} voiceConsent={voiceConsent} />}
          {tts.voicesKnown && !tts.hasVoice && (ex.type === "intro" || ex.type === "speak" || (ex.type === "choice" && ex.mode === "listen") || (ex.type === "type" && ex.mode === "dictation")) && (
            <p className="mt-4 rounded-xl bg-sun-50 p-3 text-sm text-sun-700 dark:bg-sun-400/10 dark:text-sun-300">{t.lesson.ttsUnavailable}</p>
          )}
        </div>
      </main>

      <footer
        className={cn(
          "fixed inset-x-0 bottom-0 border-t-2 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 transition-colors",
          !feedback && "border-line bg-surface",
          feedback?.correct && "border-leaf-200 bg-leaf-50 dark:border-leaf-700 dark:bg-[#0f2a1d]",
          feedback && !feedback.correct && "border-coral-200 bg-coral-50 dark:border-coral-700 dark:bg-[#2d1512]",
        )}
      >
        <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div aria-live="assertive" className="min-h-6">
            {feedback && (
              <div className={feedback.correct ? "text-leaf-700 dark:text-leaf-300" : "text-coral-700 dark:text-coral-300"}>
                <p className="text-xl font-extrabold">{feedback.correct ? (feedback.typo && ex.type !== "speak" ? t.lesson.correct : praiseText) : t.lesson.incorrect}</p>
                {feedback.correct && feedback.typo && ex.type !== "speak" && ex.type !== "match" && (
                  <p className="text-sm">
                    {t.lesson.typo} <Target text={feedback.expected} lang={lang} className="font-semibold" />
                  </p>
                )}
                {!feedback.correct && feedback.expected && (
                  <p className="text-sm">
                    {t.lesson.correctAnswer} <Target text={feedback.expected} lang={lang} className="font-bold" />
                  </p>
                )}
                {!feedback.correct && feedback.why && (
                  <p className="mt-1 text-sm text-ink">
                    <span className="font-semibold">{t.lesson.why}</span> {feedback.why}
                  </p>
                )}
                {feedback.translation && <p className="mt-1 text-sm text-ink-soft">{feedback.translation}</p>}
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            {!feedback && ex.type === "speak" && (
              <Button variant="ghost" onClick={skip} data-testid="lesson-skip">
                {t.lesson.cantSpeak}
              </Button>
            )}
            {feedback ? (
              <Button size="lg" variant={feedback.correct ? "primary" : "danger"} onClick={advance} className="w-full sm:w-44" autoFocus data-testid="lesson-continue">
                {t.lesson.continue}
              </Button>
            ) : (
              <Button size="lg" onClick={check} disabled={!ready || ex.type === "match"} className={cn("w-full sm:w-44", ex.type === "match" && "invisible")} data-testid="lesson-check">
                {graded ? t.lesson.check : ex.type === "grammar_intro" ? t.lesson.gotIt : t.lesson.continue}
              </Button>
            )}
          </div>
        </div>
      </footer>

      {confirmQuit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-5" role="dialog" aria-modal="true" aria-labelledby="quit-title">
          <div className="surface-card w-full max-w-sm p-6 text-center">
            <Mascot mood="thinking" size={72} className="mx-auto" />
            <p id="quit-title" className="mt-3 font-semibold">
              {t.lesson.quitConfirm}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button onClick={() => setConfirmQuit(false)} autoFocus>
                {t.common.continue}
              </Button>
              <Button variant="ghost" onClick={() => router.push(exitHref)}>
                {t.lesson.quit}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
