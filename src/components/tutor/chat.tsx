"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, ChevronDown, Hand, Headphones, Languages, Mic, Send, Square, Target, Volume2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt, cn } from "@/lib/utils";
import { endConversationAction, sendTutorMessageAction } from "@/server/actions/tutor";
import type { LangInfo } from "@/components/lesson/views";
import { useRecognition, useSpeechQueue, useTts } from "@/components/lesson/speech";
import { SentenceChunker } from "@/lib/speech/sentences";
import { streamSpokenTurn } from "./stream-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mascot } from "@/components/ui/mascot";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";

type Correction = { original: string; corrected: string; explanation: string; tag: string; severity: "minor" | "major" };
type Msg = {
  id: number;
  role: "user" | "assistant";
  content: string;
  corrections?: Correction[];
  translation?: string;
  newWords?: { term: string; meaning: string }[];
  createdAt: string;
};
type Evaluation = {
  summary: string;
  cefr: string;
  overall: number;
  scores: { task: number; fluency: number; accuracy: number; vocabulary: number };
  objectives: { index: number; met: boolean; note: string }[];
  strengths: string[];
  improvements: string[];
  usefulPhrases: { phrase: string; meaning: string }[];
};
type ErrorCode = keyof ReturnType<typeof useI18n>["t"]["tutor"]["errors"];
type TurnPayload = { user: Msg; assistant: Msg; xp: number; objectivesMet: number[]; messagesLeft: number };

export type TutorChatProps = {
  conversationId: string;
  initialMessages: Msg[];
  initialObjectivesMet: number[];
  initialEvaluation: Evaluation | null;
  ended: boolean;
  scenario: { icon: string; title: string; brief: string; objectives: string[] } | null;
  twinName: string;
  personaEmoji: string;
  lang: LangInfo;
  tagLabels: Record<string, string>;
  voiceConsent: boolean;
  speechRate: number;
  canSend: boolean;
  messagesLeft: number;
  maxChars: number;
  minTurns: number;
};

export function TutorChat(p: TutorChatProps) {
  const { t } = useI18n();
  const T = t.tutor;
  const [messages, setMessages] = useState<Msg[]>(p.initialMessages);
  const [objectivesMet, setObjectivesMet] = useState<number[]>(p.initialObjectivesMet);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(p.initialEvaluation);
  const [ended, setEnded] = useState(p.ended);
  const [endNote, setEndNote] = useState<string | null>(null);
  const [left, setLeft] = useState(p.messagesLeft);
  const [xp, setXp] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sending, startSend] = useTransition();
  const [ending, startEnd] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);
  const tts = useTts(p.lang.tts, p.speechRate);
  const rec = useRecognition(p.lang.tts);
  const micAvailable = p.voiceConsent && rec.supported;
  // Hands-free mode: browser recognition → streamed reply, spoken sentence by sentence while it
  // is generated (premium voice when available, else a device voice) → listen again.
  const voiceAvailable = micAvailable && tts.hasVoice;
  const [voice, setVoice] = useState<"off" | "listening" | "thinking" | "speaking" | "paused">("off");
  const voiceOn = useRef(false);
  const queue = useSpeechQueue(p.lang.tts, p.speechRate);
  const [streaming, setStreaming] = useState(false);
  const streamingRef = useRef(false);
  /** Something the learner said while the previous reply was still arriving. */
  const pending = useRef<string | null>(null);
  const latest = useRef<{ sendSpoken: (text: string) => void; listen: () => void }>({ sendSpoken: () => {}, listen: () => {} });

  // Also follows a reply while it streams in.
  const lastLength = messages.at(-1)?.content.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, lastLength, sending, evaluation]);

  const userTurns = messages.filter((m) => m.role === "user").length;
  const disabled = !p.canSend || ended || sending || streaming || ending || left <= 0;
  const errorCode = (code: string): ErrorCode => (code in T.errors ? (code as ErrorCode) : "invalid_output");

  function send(raw?: string) {
    const body = (raw ?? text).trim();
    if (!body || disabled) {
      if (voiceOn.current) setVoice("paused");
      return;
    }
    setError(null);
    const temp: Msg = { id: -Date.now(), role: "user", content: body, createdAt: new Date().toISOString() };
    setMessages((m) => [...m, temp]);
    setText("");
    startSend(async () => {
      const r = await sendTutorMessageAction({ conversationId: p.conversationId, text: body });
      if (!r.ok) {
        setMessages((m) => m.filter((x) => x.id !== temp.id));
        setText(body);
        setError(r.error);
        if (voiceOn.current) setVoice("paused");
        return;
      }
      const u = r.turn.user as unknown as Msg;
      const a = r.turn.assistant as unknown as Msg;
      setMessages((m) => [...m.filter((x) => x.id !== temp.id), u, a]);
      setObjectivesMet(r.turn.objectivesMet);
      setLeft(r.turn.messagesLeft);
      setXp((x) => x + r.turn.xp);
      if (voiceOn.current) {
        if (r.turn.messagesLeft <= 0) stopVoice();
        else speakReply(a.content);
      }
    });
  }

  /**
   * A spoken turn, streamed: the reply appears and is spoken sentence by sentence
   * while it is generated. If the turn fails, the partial reply is removed.
   */
  function sendSpoken(raw: string) {
    const body = raw.trim().slice(0, p.maxChars);
    if (streamingRef.current) {
      pending.current = body;
      return;
    }
    if (!body || !p.canSend || ended || ending || left <= 0) {
      if (voiceOn.current) setVoice("paused");
      return;
    }
    setError(null);
    const stamp = new Date().toISOString();
    const userTemp: Msg = { id: -Date.now(), role: "user", content: body, createdAt: stamp };
    const replyTemp: Msg = { id: userTemp.id - 1, role: "assistant", content: "", createdAt: stamp };
    setMessages((m) => [...m, userTemp, replyTemp]);
    streamingRef.current = true;
    setStreaming(true);
    setVoice("thinking");
    const chunker = new SentenceChunker();
    queue.begin(() => {
      if (voiceOn.current) setVoice("speaking");
    });
    let reply = "";
    void streamSpokenTurn<TurnPayload>(p.conversationId, body, (delta) => {
      reply += delta;
      const shown = reply.trimStart();
      setMessages((m) => m.map((x) => (x.id === replyTemp.id ? { ...x, content: shown } : x)));
      if (voiceOn.current) for (const c of chunker.update(reply)) queue.push(c);
    }).then((r) => {
      streamingRef.current = false;
      setStreaming(false);
      const next = pending.current;
      pending.current = null;
      if (!r.ok) {
        queue.stop();
        setMessages((m) => m.filter((x) => x.id !== userTemp.id && x.id !== replyTemp.id));
        setError(errorCode(r.error));
        if (voiceOn.current) setVoice("paused");
        return;
      }
      const { user: u, assistant: a } = r.turn;
      setMessages((m) => [...m.filter((x) => x.id !== userTemp.id && x.id !== replyTemp.id), u, a]);
      setObjectivesMet(r.turn.objectivesMet);
      setLeft(r.turn.messagesLeft);
      setXp((x) => x + r.turn.xp);
      if (!voiceOn.current) return;
      if (next) {
        // The learner already spoke again (after interrupting): answer that next.
        queue.stop();
        latest.current.sendSpoken(next);
        return;
      }
      for (const c of reply.trim() ? chunker.flush() : new SentenceChunker().flush(a.content)) queue.push(c);
      queue.end(() => (r.turn.messagesLeft <= 0 ? stopVoice() : latest.current.listen()));
    });
  }

  /** Stop the tutor mid-sentence and start listening. */
  function interrupt() {
    queue.stop();
    listen();
  }

  function listen() {
    if (!voiceOn.current) return;
    setVoice("listening");
    rec.start(
      (heard) => {
        if (!voiceOn.current) return;
        setVoice("thinking");
        latest.current.sendSpoken(heard);
      },
      () => {
        if (voiceOn.current) setVoice("paused");
      },
    );
  }

  function speakReply(reply: string) {
    setVoice("speaking");
    if (!tts.speak(reply, { onEnd: () => latest.current.listen() })) latest.current.listen();
  }

  function startVoice() {
    voiceOn.current = true;
    listen();
  }

  function stopVoice() {
    voiceOn.current = false;
    pending.current = null;
    rec.abort();
    queue.stop();
    setVoice("off");
  }

  // Callbacks fired later (recognition, speech end, stream end) must call the newest functions, not a stale render's.
  useEffect(() => {
    latest.current = { sendSpoken, listen };
  });

  function end() {
    if (voiceOn.current) stopVoice();
    setConfirmEnd(false);
    setError(null);
    startEnd(async () => {
      const r = await endConversationAction(p.conversationId);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setEnded(true);
      setXp((x) => x + r.result.xp);
      if (r.result.evaluation) setEvaluation(r.result.evaluation as Evaluation);
      else setEndNote(fmt(T.tooShort, { n: p.minTurns }));
    });
  }

  function toggleMic() {
    if (rec.state === "listening") return rec.stop();
    rec.start((heard) => setText((cur) => (cur ? `${cur} ${heard}` : heard).slice(0, p.maxChars)));
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-bg/90 px-3 py-2.5 backdrop-blur sm:px-4">
        <Link href="/tutor" className="inline-grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-surface-2" aria-label={T.backToTutor}>
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <span className="text-2xl" aria-hidden>
          {p.scenario?.icon ?? p.personaEmoji}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold leading-tight">{p.scenario?.title ?? `${T.freeTitle} · ${p.twinName}`}</h1>
          <p className="truncate text-xs text-ink-soft">{p.lang.name}</p>
        </div>
        {xp > 0 && <Badge tone="sun">{fmt(T.xpEarned, { n: xp })}</Badge>}
        {!ended &&
          userTurns > 0 &&
          (confirmEnd ? (
            <span className="flex items-center gap-1">
              <span className="hidden text-sm sm:inline">{T.endConfirm}</span>
              <Button size="sm" onClick={end} data-testid="confirm-end">
                {t.common.yes}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(false)}>
                {t.common.no}
              </Button>
            </span>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setConfirmEnd(true)} disabled={ending || sending} data-testid="end-conversation">
              {p.scenario ? T.end : T.endFree}
            </Button>
          ))}
      </header>

      {p.scenario && (
        <details className="mx-3 mt-3 rounded-2xl border border-line bg-surface p-3 sm:mx-4" open={!ended}>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <Target size={16} className="text-brand" aria-hidden /> {T.objectives} · {objectivesMet.length}/{p.scenario.objectives.length}
            <ChevronDown size={16} className="ml-auto text-ink-faint" aria-hidden />
          </summary>
          <p className="mt-2 text-sm text-ink-soft">{p.scenario.brief}</p>
          <ul className="mt-2 space-y-1">
            {p.scenario.objectives.map((o, i) => (
              <li key={o} className={cn("flex items-center gap-2 text-sm", objectivesMet.includes(i) ? "text-leaf-700 dark:text-leaf-300" : "text-ink-soft")}>
                <span className={cn("grid h-5 w-5 place-items-center rounded-full border", objectivesMet.includes(i) ? "border-leaf-500 bg-leaf-500 text-white" : "border-line-strong")}>
                  {objectivesMet.includes(i) && <Check size={12} aria-hidden />}
                </span>
                {o}
              </li>
            ))}
          </ul>
        </details>
      )}

      <main id="main" className="flex-1 space-y-4 px-3 py-4 sm:px-4" aria-live="polite">
        {messages.length === 0 && !p.scenario && (
          <div className="flex flex-col items-center py-8 text-center">
            <Mascot mood="cheer" size={88} />
            <p className="mt-3 max-w-sm text-ink-soft">{fmt(T.emptyFree, { name: p.twinName })}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {T.topics.map((topic) => (
                <button key={topic} type="button" onClick={() => setText(topic)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-semibold hover:border-brand">
                  {topic}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <UserBubble key={m.id} m={m} dir={p.lang.dir} tagLabels={p.tagLabels} />
          ) : m.content ? (
            <AssistantBubble key={m.id} m={m} dir={p.lang.dir} emoji={p.personaEmoji} speak={tts.hasVoice ? tts.speak : null} streaming={m.id < 0} />
          ) : null,
        )}
        {(sending || (streaming && !messages.at(-1)?.content)) && (
          <p className="flex items-center gap-2 text-sm text-ink-soft" data-testid="tutor-typing">
            <span className="flex gap-1" aria-hidden>
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand [animation-delay:120ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-brand [animation-delay:240ms]" />
            </span>
            {fmt(T.typing, { name: p.twinName })}
          </p>
        )}
        {ending && <p className="text-center text-sm font-semibold text-ink-soft">{T.evaluating}</p>}
        {endNote && <p className="rounded-xl bg-surface-2 px-4 py-3 text-center text-sm">{endNote}</p>}
        {evaluation && <EvaluationPanel e={evaluation} objectives={p.scenario?.objectives ?? []} speak={tts.hasVoice ? tts.speak : null} dir={p.lang.dir} />}
        <div ref={bottom} />
      </main>

      {!ended ? (
        <footer className="sticky bottom-0 border-t border-line bg-bg/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-4">
          {error && (
            <p role="alert" className="mb-2 text-sm font-semibold text-coral-600 dark:text-coral-300">
              {T.errors[error] ?? T.errors.invalid_output}
            </p>
          )}
          {voice !== "off" && (
            <div className="mb-2 flex flex-wrap items-center gap-3 rounded-2xl bg-brand-soft px-3 py-2" data-testid="voice-mode" data-phase={voice} role="status">
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white" aria-hidden>
                {voice === "speaking" ? <Volume2 size={18} /> : <Mic size={18} />}
                {voice === "listening" && <span className="absolute inset-0 animate-ping rounded-full bg-brand/40" />}
              </span>
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {voice === "listening" ? T.voiceListening : voice === "thinking" ? fmt(T.voiceThinking, { name: p.twinName }) : voice === "speaking" ? fmt(T.voiceSpeaking, { name: p.twinName }) : T.voicePaused}
              </span>
              {voice === "paused" && (
                <Button type="button" size="sm" onClick={listen} disabled={disabled}>
                  {T.voiceResume}
                </Button>
              )}
              {voice === "speaking" && (
                <Button type="button" size="sm" onClick={interrupt} data-testid="voice-interrupt">
                  <Hand size={16} aria-hidden /> {T.voiceInterrupt}
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={stopVoice} data-testid="voice-stop">
                {T.voiceStop}
              </Button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2"
          >
            {voiceAvailable && voice === "off" && (
              <Button type="button" size="icon" variant="secondary" onClick={startVoice} disabled={disabled} aria-label={T.voiceStart} title={T.voiceStart} data-testid="voice-start">
                <Headphones size={18} aria-hidden />
              </Button>
            )}
            {micAvailable && voice === "off" && (
              <Button
                type="button"
                size="icon"
                variant={rec.state === "listening" ? "danger" : "secondary"}
                onClick={toggleMic}
                disabled={disabled}
                aria-label={rec.state === "listening" ? T.micStop : T.micStart}
                aria-pressed={rec.state === "listening"}
              >
                {rec.state === "listening" ? <Square size={18} aria-hidden /> : <Mic size={18} aria-hidden />}
              </Button>
            )}
            <div className="relative flex-1">
              <textarea
                value={rec.state === "listening" && rec.transcript ? rec.transcript : text}
                onChange={(e) => setText(e.target.value.slice(0, p.maxChars))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                dir={p.lang.dir}
                lang={p.lang.code}
                rows={1}
                maxLength={p.maxChars}
                placeholder={fmt(T.placeholder, { lang: p.lang.name })}
                aria-label={fmt(T.placeholder, { lang: p.lang.name })}
                disabled={!p.canSend || ended || left <= 0}
                className={cn(
                  "max-h-40 min-h-12 w-full resize-none rounded-2xl border border-line-strong bg-surface px-4 py-3 pr-14 text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-turquoise-200/60 dark:focus:ring-turquoise-400/20",
                  p.lang.code === "ar" && "script-arabic text-lg",
                  p.lang.code === "zh" && "script-cjk",
                )}
                data-testid="tutor-input"
              />
              <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-ink-faint">
                {text.length}/{p.maxChars}
              </span>
            </div>
            <Button type="submit" size="icon" disabled={disabled || !text.trim()} aria-label={T.send} data-testid="tutor-send">
              <Send size={18} aria-hidden />
            </Button>
          </form>
          <p className="mt-1.5 text-[11px] text-ink-faint">
            {fmt(T.messagesLeft, { n: left })}
            {micAvailable && <> · {T.micHint}</>}
            {voice !== "off" && <> · {tts.premium ? T.voiceHintPremium : T.voiceHint}</>}
            {micAvailable && tts.voicesKnown && !tts.hasVoice && <> · {T.voiceNoTts}</>}
          </p>
        </footer>
      ) : (
        <footer className="sticky bottom-0 flex gap-2 border-t border-line bg-bg/95 px-3 py-3 backdrop-blur sm:px-4">
          <Link href="/tutor" className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-brand font-semibold text-white hover:opacity-90">
            {T.backToTutor}
          </Link>
        </footer>
      )}
    </div>
  );
}

function UserBubble({ m, dir, tagLabels }: { m: Msg; dir: "ltr" | "rtl"; tagLabels: Record<string, string> }) {
  const { t } = useI18n();
  const T = t.tutor;
  const corrections = m.corrections;
  return (
    <div className="flex flex-col items-end" data-testid="user-message">
      <p dir={dir} className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-white">
        {m.content}
      </p>
      {corrections && corrections.length === 0 && (
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-leaf-600 dark:text-leaf-300">
          <Check size={13} aria-hidden /> {T.noErrors}
        </span>
      )}
      {corrections && corrections.length > 0 && (
        <details className="mt-1.5 w-full max-w-[85%] rounded-2xl border border-coral-200 bg-coral-50 p-3 text-sm dark:border-coral-500/30 dark:bg-coral-500/10" open data-testid="corrections">
          <summary className="cursor-pointer font-semibold text-coral-700 dark:text-coral-200">
            {corrections.length === 1 ? T.correction : fmt(T.corrections, { n: corrections.length })}
          </summary>
          <ul className="mt-2 space-y-2.5">
            {corrections.map((c, i) => (
              <li key={i}>
                <p dir={dir}>
                  <del className="text-coral-700 decoration-2 dark:text-coral-300">{c.original}</del> <span aria-hidden>→</span>{" "}
                  <ins className="font-semibold text-leaf-700 no-underline dark:text-leaf-300">{c.corrected}</ins>
                </p>
                <p className="mt-0.5 text-ink-soft">{c.explanation}</p>
                {tagLabels[c.tag] && <span className="mt-1 inline-block rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">{tagLabels[c.tag]}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function AssistantBubble({ m, dir, emoji, speak, streaming }: { m: Msg; dir: "ltr" | "rtl"; emoji: string; speak: ((s: string) => boolean) | null; streaming: boolean }) {
  const { t } = useI18n();
  const T = t.tutor;
  // Hidden by default: reading first, translation on demand.
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex items-start gap-2" data-testid="assistant-message" data-streaming={streaming || undefined}>
      <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-lg" aria-hidden>
        {emoji}
      </span>
      <div className="max-w-[85%]">
        <div className="rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-2.5">
          <p dir={dir} className="whitespace-pre-wrap">
            {m.content}
          </p>
          {visible && m.translation && <p className="mt-1.5 border-t border-line pt-1.5 text-sm text-ink-soft">{m.translation}</p>}
        </div>
        <div className={cn("mt-1 flex flex-wrap items-center gap-1", streaming && "invisible")}>
          {speak && (
            <button type="button" onClick={() => speak(m.content)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-ink-soft hover:bg-surface-2" aria-label={T.listen}>
              <Volume2 size={14} aria-hidden /> {T.listen}
            </button>
          )}
          {m.translation && (
            <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-ink-soft hover:bg-surface-2">
              <Languages size={14} aria-hidden /> {T.translate}
            </button>
          )}
        </div>
        {m.newWords && m.newWords.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5" aria-label={T.newWords}>
            {m.newWords.map((w) => (
              <span key={w.term} className="rounded-full bg-lavender-100 px-2.5 py-1 text-xs dark:bg-lavender-500/15">
                <strong dir={dir}>{w.term}</strong> · {w.meaning}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function EvaluationPanel({ e, objectives, speak, dir }: { e: Evaluation; objectives: string[]; speak: ((s: string) => boolean) | null; dir: "ltr" | "rtl" }) {
  const { t } = useI18n();
  const T = t.tutor;
  const rows: { key: keyof Evaluation["scores"]; label: string }[] = [
    { key: "task", label: T.scores.task },
    { key: "fluency", label: T.scores.fluency },
    { key: "accuracy", label: T.scores.accuracy },
    { key: "vocabulary", label: T.scores.vocabulary },
  ];
  return (
    <section className="surface-card space-y-5 p-5 animate-fade-up" data-testid="evaluation">
      <h2 className="text-xl font-extrabold">{T.evaluation}</h2>
      <div className="flex flex-wrap items-center gap-5">
        <ProgressRing value={e.overall / 100} size={104} stroke={10} label={`${T.overall}: ${e.overall}`}>
          <span className="text-center leading-tight">
            <span className="block text-2xl font-extrabold">{e.overall}</span>
            <span className="block text-[11px] text-ink-soft">{T.overall}</span>
          </span>
        </ProgressRing>
        <div>
          <p className="text-sm text-ink-soft">{T.cefrEstimate}</p>
          <p className="text-3xl font-extrabold uppercase text-brand">{e.cefr}</p>
        </div>
      </div>
      <p>{e.summary}</p>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.key}>
            <div className="mb-1 flex justify-between text-sm font-semibold">
              <span>{r.label}</span>
              <span>{e.scores[r.key]}</span>
            </div>
            <ProgressBar value={e.scores[r.key] / 100} />
          </div>
        ))}
      </div>
      {e.objectives.length > 0 && (
        <div>
          <h3 className="mb-2 font-bold">{T.objectives}</h3>
          <ul className="space-y-1.5 text-sm">
            {e.objectives.map((o) => (
              <li key={o.index} className="flex gap-2">
                <span aria-hidden>{o.met ? "✅" : "⬜"}</span>
                <span>
                  <strong>{objectives[o.index]}</strong> — {o.note}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-1.5 font-bold text-leaf-700 dark:text-leaf-300">{T.strengths}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {e.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-1.5 font-bold text-coral-700 dark:text-coral-300">{T.improvements}</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {e.improvements.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      {e.usefulPhrases.length > 0 && (
        <div>
          <h3 className="mb-1.5 font-bold">{T.usefulPhrases}</h3>
          <ul className="space-y-1.5">
            {e.usefulPhrases.map((ph) => (
              <li key={ph.phrase} className="flex items-center gap-2 text-sm">
                {speak && (
                  <button type="button" onClick={() => speak(ph.phrase)} className="rounded-lg p-1 text-ink-soft hover:bg-surface-2" aria-label={T.listen}>
                    <Volume2 size={16} aria-hidden />
                  </button>
                )}
                <strong dir={dir}>{ph.phrase}</strong> — {ph.meaning}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-ink-faint">{T.evaluationNote}</p>
    </section>
  );
}
