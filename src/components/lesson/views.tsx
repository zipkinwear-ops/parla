"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square, Turtle, Volume2 } from "lucide-react";
import type { Exercise } from "@/lib/learning/exercises";
import type { Bilingual, LangCode } from "@/content/types";
import { joinTokens, speechMatch } from "@/lib/learning/answer-check";
import { useI18n } from "@/i18n/client";
import { cn, fmt, seededRandom, shuffle } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VirtualKeyboard } from "./keyboard";
import { useRecognition } from "./speech";

export type LangInfo = { code: LangCode; tts: string; dir: "ltr" | "rtl"; name: string };
export type GrammarCard = {
  id: string;
  title: Bilingual;
  summary: Bilingual;
  explanation: Bilingual;
  table?: [string, string][];
  examples: { text: string; tr: string }[];
  turkishMistakes: { wrong: string; right: string; why: string }[];
};
export type Draft = { value?: string | number; tiles?: number[]; transcript?: string; mistakes?: number; done?: boolean };
export type Speak = (text: string, opts?: { slow?: boolean }) => boolean;

const scriptClass = (code: LangCode) => (code === "ar" ? "script-arabic" : code === "zh" ? "script-cjk" : "");

export function Target({ text, lang, className }: { text: string; lang: LangInfo; className?: string }) {
  return (
    <span lang={lang.code} dir={lang.dir} className={cn(scriptClass(lang.code), className)}>
      {text}
    </span>
  );
}

export function AudioButtons({ text, speak, size = "md", slow = true, autoPlay = false }: { text: string; speak: Speak; size?: "md" | "lg"; slow?: boolean; autoPlay?: boolean }) {
  const { t } = useI18n();
  const played = useRef(false);
  useEffect(() => {
    if (autoPlay && !played.current) {
      played.current = true;
      const id = setTimeout(() => speak(text), 250);
      return () => clearTimeout(id);
    }
  }, [autoPlay, speak, text]);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => speak(text)}
        className={cn(
          "inline-grid place-items-center rounded-2xl bg-sky-500 text-white shadow-[inset_0_-3px_0_rgb(0_0_0/0.18)] transition hover:brightness-110 active:translate-y-px",
          size === "lg" ? "h-20 w-20" : "h-11 w-11",
        )}
        aria-label={t.lesson.listen}
      >
        <Volume2 size={size === "lg" ? 34 : 20} aria-hidden />
      </button>
      {slow && (
        <button
          type="button"
          onClick={() => speak(text, { slow: true })}
          className={cn("inline-grid place-items-center rounded-2xl bg-sky-100 text-sky-700 transition hover:brightness-95 dark:bg-sky-400/15 dark:text-sky-300", size === "lg" ? "h-14 w-14" : "h-11 w-11")}
          aria-label={t.lesson.listenSlow}
        >
          <Turtle size={size === "lg" ? 26 : 18} aria-hidden />
        </button>
      )}
    </span>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xl font-extrabold sm:text-2xl">{children}</h2>;
}

// ── Intro cards ──

export function IntroView({ ex, lang, speak }: { ex: Extract<Exercise, { type: "intro" }>; lang: LangInfo; speak: Speak }) {
  const { t } = useI18n();
  const v = ex.vocab;
  const letter = v.pos === "letter";
  return (
    <div className="space-y-5">
      <Badge tone="lavender">{letter ? t.lesson.newLetter : t.lesson.newWord}</Badge>
      <div className="surface-card flex flex-col items-center gap-3 p-6 text-center">
        <Target text={v.term} lang={lang} className={cn("font-display font-extrabold", letter ? "text-7xl" : "text-4xl")} />
        {v.romanization && <span className="text-lg text-ink-soft">{v.romanization}</span>}
        {v.ipa && <span className="font-mono text-sm text-ink-faint">{v.ipa}</span>}
        <AudioButtons text={v.term} speak={speak} autoPlay />
        <p className="text-xl font-bold">{v.tr}</p>
        {v.gender && <Badge tone="peach">{v.gender === "m" ? "♂ m." : v.gender === "f" ? "♀ f." : "n."}</Badge>}
        {v.def && <p className="text-sm text-ink-soft">{v.def}</p>}
      </div>
      <div className="surface-card p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">{t.lesson.example}</p>
        <div className="mt-1 flex items-start gap-3">
          <button type="button" onClick={() => speak(v.example)} className="mt-0.5 text-sky-600 hover:text-sky-700" aria-label={t.lesson.listen}>
            <Volume2 size={18} />
          </button>
          <div>
            <Target text={v.example} lang={lang} className="font-semibold" />
            <p className="text-sm text-ink-soft">{v.exampleTr}</p>
          </div>
        </div>
        {v.collocations && v.collocations.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {v.collocations.map((c) => (
              <Badge key={c} tone="sky">
                {c}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GrammarIntroView({ card, lang, speak }: { card: GrammarCard | undefined; lang: LangInfo; speak: Speak }) {
  const { t, locale } = useI18n();
  if (!card) return null;
  return (
    <div className="space-y-4">
      <Badge tone="lavender">{t.lesson.grammarIntro}</Badge>
      <Heading>{card.title[locale]}</Heading>
      <p className="text-ink-soft">{card.summary[locale]}</p>
      <div className="surface-card space-y-3 p-5 leading-relaxed">
        {card.explanation[locale].split("\n\n").map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {card.table && (
        <div className="surface-card overflow-hidden">
          <table className="w-full text-sm">
            <tbody>
              {card.table.map(([a, b], i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="p-3 font-semibold" lang={lang.code} dir={lang.dir}>
                    {a}
                  </td>
                  <td className="p-3 text-ink-soft" lang={lang.code} dir={lang.dir}>
                    {b}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="space-y-2">
        {card.examples.map((e) => (
          <li key={e.text} className="surface-card flex items-start gap-3 p-3">
            <button type="button" onClick={() => speak(e.text)} className="mt-0.5 text-sky-600" aria-label={t.lesson.listen}>
              <Volume2 size={18} />
            </button>
            <div>
              <Target text={e.text} lang={lang} className="font-semibold" />
              <p className="text-sm text-ink-soft">{e.tr}</p>
            </div>
          </li>
        ))}
      </ul>
      {card.turkishMistakes.length > 0 && (
        <div className="rounded-2xl bg-coral-50 p-4 dark:bg-coral-400/10">
          <p className="mb-2 text-sm font-bold text-coral-700 dark:text-coral-300">⚠️ {locale === "tr" ? "Türk öğrencilerin sık hataları" : "Common mistakes for Turkish speakers"}</p>
          <ul className="space-y-2 text-sm">
            {card.turkishMistakes.map((m) => (
              <li key={m.wrong}>
                <span className="text-coral-700 line-through dark:text-coral-300" lang={lang.code}>
                  {m.wrong}
                </span>{" "}
                →{" "}
                <span className="font-semibold text-leaf-700 dark:text-leaf-300" lang={lang.code}>
                  {m.right}
                </span>
                <span className="block text-ink-soft">{m.why}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Multiple choice ──

export function ChoiceView({
  ex,
  lang,
  speak,
  draft,
  setDraft,
  locked,
}: {
  ex: Extract<Exercise, { type: "choice" }>;
  lang: LangInfo;
  speak: Speak;
  draft: Draft;
  setDraft: (d: Draft) => void;
  locked: boolean;
}) {
  const { t } = useI18n();
  const selected = typeof draft.value === "number" ? draft.value : null;
  const title =
    ex.mode === "meaning" ? t.lesson.chooseMeaning : ex.mode === "letter" ? t.lesson.letterSound : ex.mode === "reverse" ? t.lesson.chooseWord : ex.mode === "listen" ? t.lesson.listenChoose : t.lesson.fillBlank;
  const parts = ex.mode === "fill" ? ex.prompt.split(/_{3,}/) : null;

  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= ex.options.length) setDraft({ value: n - 1 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ex.options.length, locked, setDraft]);

  return (
    <div className="space-y-6">
      <Heading>{title}</Heading>
      <div className="flex min-h-24 flex-col items-center justify-center gap-3 text-center">
        {(ex.mode === "meaning" || ex.mode === "letter") && (
          <>
            <div className="flex items-center gap-4">
              {ex.audio && <AudioButtons text={ex.audio} speak={speak} slow={false} autoPlay />}
              <Target text={ex.prompt} lang={lang} className={cn("font-display font-extrabold", ex.mode === "letter" ? "text-6xl" : "text-3xl sm:text-4xl")} />
            </div>
            {ex.promptRom && <span className="text-ink-soft">{ex.promptRom}</span>}
          </>
        )}
        {ex.mode === "reverse" && <p className="font-display text-3xl font-extrabold">{ex.prompt}</p>}
        {ex.mode === "listen" && ex.audio && <AudioButtons text={ex.audio} speak={speak} size="lg" autoPlay />}
        {parts && (
          <>
            <p className="font-display text-2xl font-bold leading-snug sm:text-3xl" lang={lang.code} dir={lang.dir}>
              {parts[0]}
              <span className={cn("mx-1 inline-block min-w-16 border-b-4 px-1", selected !== null ? "border-brand text-brand" : "border-line-strong text-transparent")}>
                {selected !== null ? ex.options[selected].text : "___"}
              </span>
              {parts.slice(1).join("___")}
            </p>
            {ex.translation && <p className="text-ink-soft">{ex.translation}</p>}
          </>
        )}
      </div>
      <div className={cn("grid gap-3", ex.options.length > 3 ? "sm:grid-cols-2" : "")} role="radiogroup" aria-label={title}>
        {ex.options.map((o, i) => {
          const isSel = selected === i;
          const showCorrect = locked && i === ex.answer;
          const showWrong = locked && isSel && i !== ex.answer;
          const target = o.lang !== "tr";
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={isSel}
              disabled={locked}
              onClick={() => {
                setDraft({ value: i });
                if (target && ex.mode !== "listen") speak(o.text);
              }}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-2xl border-2 bg-surface px-4 py-3 text-left font-semibold shadow-[inset_0_-3px_0_var(--line)] transition",
                !locked && "hover:bg-surface-2",
                isSel && !locked && "border-sky-400 bg-sky-50 text-sky-700 shadow-[inset_0_-3px_0_var(--color-sky-200)] dark:bg-sky-400/10 dark:text-sky-200",
                !isSel && !showCorrect && "border-line",
                showCorrect && "border-leaf-400 bg-leaf-50 text-leaf-700 dark:bg-leaf-400/12 dark:text-leaf-300",
                showWrong && "animate-shake border-coral-400 bg-coral-50 text-coral-700 dark:bg-coral-400/12 dark:text-coral-300",
              )}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line text-xs text-ink-faint">{i + 1}</span>
              <span className="min-w-0">
                {target ? <Target text={o.text} lang={lang} className="text-lg" /> : <span>{o.text}</span>}
                {o.rom && <span className="block text-sm font-normal text-ink-soft">{o.rom}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Sentence builder ──

export function BuildView({ ex, lang, draft, setDraft, locked }: { ex: Extract<Exercise, { type: "build" }>; lang: LangInfo; draft: Draft; setDraft: (d: Draft) => void; locked: boolean }) {
  const { t } = useI18n();
  const chosen = draft.tiles ?? [];
  const join = (idx: number[]) => joinTokens(idx.map((i) => ex.tiles[i]), lang.code);
  const toggle = (i: number) => {
    if (locked) return;
    const next = chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i];
    setDraft({ tiles: next, value: join(next) });
  };
  return (
    <div className="space-y-6">
      <Heading>{t.lesson.build}</Heading>
      <p className="text-xl font-bold">{ex.promptTr}</p>
      <div className="flex min-h-16 flex-wrap content-start gap-2 border-b-2 border-line pb-3" dir={lang.dir} aria-live="polite">
        {chosen.map((i) => (
          <button key={i} type="button" onClick={() => toggle(i)} disabled={locked} className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-lg font-semibold shadow-[inset_0_-3px_0_var(--line)]">
            <Target text={ex.tiles[i]} lang={lang} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2" dir={lang.dir}>
        {ex.tiles.map((tile, i) => {
          const used = chosen.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              disabled={locked || used}
              aria-hidden={used}
              className={cn(
                "rounded-xl border-2 px-3 py-2 text-lg font-semibold transition",
                used ? "border-transparent bg-surface-3 text-transparent" : "border-line bg-surface shadow-[inset_0_-3px_0_var(--line)] hover:bg-surface-2",
              )}
            >
              <Target text={tile} lang={lang} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Typing ──

export function TypeView({ ex, lang, speak, draft, setDraft, locked }: { ex: Extract<Exercise, { type: "type" }>; lang: LangInfo; speak: Speak; draft: Draft; setDraft: (d: Draft) => void; locked: boolean }) {
  const { t } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = typeof draft.value === "string" ? draft.value : "";
  const title = ex.mode === "dictation" ? t.lesson.dictation : ex.mode === "recall" ? t.lesson.recall : fmt(t.lesson.translate, { lang: lang.name });
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const insert = (k: string) => {
    const el = ref.current;
    if (!el) return setDraft({ value: value + k });
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + k + value.slice(end);
    setDraft({ value: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + k.length, start + k.length);
    });
  };
  return (
    <div className="space-y-5">
      <Heading>{title}</Heading>
      {ex.mode === "dictation" && ex.audio ? (
        <div className="flex justify-center">
          <AudioButtons text={ex.audio} speak={speak} size="lg" autoPlay />
        </div>
      ) : (
        <p className="text-2xl font-bold">{ex.promptTr}</p>
      )}
      {ex.hint && ex.mode === "recall" && (
        <p className="text-sm text-ink-soft">
          {t.lesson.hint}: <span lang={lang.code}>{ex.hint}</span>
        </p>
      )}
      <textarea
        ref={ref}
        value={value}
        disabled={locked}
        onChange={(e) => setDraft({ value: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) e.preventDefault();
        }}
        placeholder={fmt(t.lesson.typeInLang, { lang: lang.name })}
        lang={lang.code}
        dir={lang.dir}
        rows={3}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label={t.lesson.typeHere}
        className={cn(
          "w-full resize-none rounded-2xl border-2 border-line-strong bg-surface p-4 text-lg focus:border-brand focus:outline-none focus:ring-4 focus:ring-turquoise-200/60 dark:focus:ring-turquoise-400/20",
          scriptClass(lang.code),
        )}
      />
      {!locked && <VirtualKeyboard lang={lang.code} onKey={insert} onBackspace={() => setDraft({ value: value.slice(0, -1) })} />}
    </div>
  );
}

// ── Matching pairs ──

export function MatchView({ ex, lang, speak, setDraft, locked }: { ex: Extract<Exercise, { type: "match" }>; lang: LangInfo; speak: Speak; setDraft: (d: Draft) => void; locked: boolean }) {
  const { t } = useI18n();
  const rights = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ text: p.right, i })), seededRandom(ex.id)), [ex]);
  const [left, setLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  function pickRight(i: number) {
    if (locked || left === null || matched.has(i)) return;
    if (left === i) {
      const next = new Set(matched).add(i);
      setMatched(next);
      setLeft(null);
      if (next.size === ex.pairs.length) setDraft({ mistakes, done: true });
    } else {
      setMistakes((m) => m + 1);
      setWrongFlash(i);
      setTimeout(() => setWrongFlash(null), 450);
      setLeft(null);
    }
  }

  const tile = "min-h-14 rounded-2xl border-2 px-3 py-2 font-semibold transition shadow-[inset_0_-3px_0_var(--line)]";
  return (
    <div className="space-y-5">
      <Heading>{t.lesson.match}</Heading>
      <p className="text-sm text-ink-soft" aria-live="polite">
        {fmt(t.lesson.pairsLeft, { n: ex.pairs.length - matched.size })}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3" data-testid="match-left">
          {ex.pairs.map((p, i) => (
            <button
              key={i}
              type="button"
              disabled={locked || matched.has(i)}
              onClick={() => {
                setLeft(i);
                speak(p.left);
              }}
              className={cn(
                tile,
                "w-full",
                matched.has(i) ? "border-transparent bg-leaf-50 text-leaf-700 opacity-60 dark:bg-leaf-400/10 dark:text-leaf-300" : left === i ? "border-sky-400 bg-sky-50 dark:bg-sky-400/10" : "border-line bg-surface hover:bg-surface-2",
              )}
            >
              <Target text={p.left} lang={lang} />
            </button>
          ))}
        </div>
        <div className="space-y-3" data-testid="match-right">
          {rights.map((r) => (
            <button
              key={r.i}
              type="button"
              disabled={locked || matched.has(r.i)}
              onClick={() => pickRight(r.i)}
              className={cn(
                tile,
                "w-full",
                matched.has(r.i)
                  ? "border-transparent bg-leaf-50 text-leaf-700 opacity-60 dark:bg-leaf-400/10 dark:text-leaf-300"
                  : wrongFlash === r.i
                    ? "animate-shake border-coral-400 bg-coral-50 dark:bg-coral-400/10"
                    : "border-line bg-surface hover:bg-surface-2",
              )}
            >
              {r.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Speaking ──

export function SpeakView({
  ex,
  lang,
  speak,
  draft,
  setDraft,
  locked,
  voiceConsent,
}: {
  ex: Extract<Exercise, { type: "speak" }>;
  lang: LangInfo;
  speak: Speak;
  draft: Draft;
  setDraft: (d: Draft) => void;
  locked: boolean;
  voiceConsent: boolean;
}) {
  const { t } = useI18n();
  const rec = useRecognition(lang.tts);
  const transcript = draft.transcript ?? rec.transcript;
  const match = transcript ? speechMatch(ex.text, transcript, lang.code) : null;
  const blocked = !voiceConsent ? t.lesson.micNoConsent : !rec.supported || rec.state === "unsupported" ? t.lesson.micUnsupported : rec.state === "denied" ? t.lesson.micDenied : null;
  return (
    <div className="space-y-6">
      <Heading>{t.lesson.speak}</Heading>
      <div className="surface-card flex flex-col items-center gap-3 p-6 text-center">
        <AudioButtons text={ex.text} speak={speak} autoPlay />
        <p className="font-display text-2xl font-bold" lang={lang.code} dir={lang.dir}>
          {match
            ? match.words.map((w, i) => (
                <span key={i} className={cn(w.ok ? "text-leaf-600 dark:text-leaf-300" : "text-coral-600 underline decoration-wavy dark:text-coral-300", scriptClass(lang.code))}>
                  {w.word}
                  {lang.code === "zh" ? "" : " "}
                </span>
              ))
            : <Target text={ex.text} lang={lang} />}
        </p>
        <p className="text-ink-soft">{ex.tr}</p>
      </div>
      {blocked ? (
        <p role="status" className="rounded-2xl bg-sun-50 p-4 text-sm text-sun-700 dark:bg-sun-400/10 dark:text-sun-300">
          {blocked}
        </p>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={locked}
            onClick={() => (rec.state === "listening" ? rec.stop() : rec.start((text) => setDraft({ transcript: text, done: true })))}
            className={cn(
              "grid h-24 w-24 place-items-center rounded-full text-white shadow-lift transition active:scale-95",
              rec.state === "listening" ? "animate-pulse-ring bg-coral-500" : "bg-coral-500 hover:brightness-110",
            )}
            aria-label={rec.state === "listening" ? t.lesson.micStop : t.lesson.micStart}
          >
            {rec.state === "listening" ? <Square size={34} /> : <Mic size={38} />}
          </button>
          <p className="text-sm font-semibold text-ink-soft">{rec.state === "listening" ? t.lesson.micListening : t.lesson.micStart}</p>
          {transcript && (
            <p className="text-sm">
              <span className="text-ink-soft">{t.lesson.youSaid}</span>{" "}
              <span className="font-semibold" lang={lang.code}>
                “{transcript}”
              </span>
            </p>
          )}
          {rec.state === "error" && (
            <Button variant="ghost" size="sm" onClick={() => rec.start((text) => setDraft({ transcript: text, done: true }))}>
              {t.common.retry}
            </Button>
          )}
        </div>
      )}
      <p className="text-center text-xs text-ink-faint">{t.lesson.speechNote}</p>
    </div>
  );
}
