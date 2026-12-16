"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { LEVEL_LABEL, type Level } from "@/content/types";
import { nextPlacementItem, placementLength, type PlacementStep } from "@/lib/learning/placement";
import { checkPlacementAction, submitPlacementAction } from "@/server/actions/learning";
import { useI18n } from "@/i18n/client";
import { Button, ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { ProgressBar } from "@/components/ui/progress";
import { cn, fmt } from "@/lib/utils";
import { AudioButtons, Target, type LangInfo } from "@/components/lesson/views";
import { useTts } from "@/components/lesson/speech";

type Item = { id: string; level: Level; skill: string; stem: string; passage?: string; audio?: string; options: string[] };

export function Placement({ items, lang, courseMax }: { items: Item[]; lang: LangInfo; courseMax: string }) {
  const { t } = useI18n();
  const P = t.placement;
  const router = useRouter();
  const { speak } = useTts(lang.tts);
  const [phase, setPhase] = useState<"intro" | "test" | "result" | "error">("intro");
  const [history, setHistory] = useState<PlacementStep[]>([]);
  const [answers, setAnswers] = useState<{ id: string; choice: number | null }[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<{ level: Level; capped: boolean } | null>(null);
  const [pending, start] = useTransition();
  const total = placementLength(items);
  const item = phase === "test" ? nextPlacementItem(items, history) : null;

  function finish(final: { id: string; choice: number | null }[]) {
    start(async () => {
      const r = await submitPlacementAction(lang.code, final);
      if (r.ok) {
        setResult({ level: r.level, capped: r.capped });
        setPhase("result");
      } else setPhase("error");
    });
  }

  function answer(choice: number | null) {
    if (!item) return;
    const id = item.id;
    start(async () => {
      const r = await checkPlacementAction(lang.code, id, choice);
      if (!r) return setPhase("error");
      const nextHistory = [...history, { id, correct: r.correct }];
      const nextAnswers = [...answers, { id, choice }];
      setHistory(nextHistory);
      setAnswers(nextAnswers);
      setSelected(null);
      if (!nextPlacementItem(items, nextHistory)) finish(nextAnswers);
    });
  }

  if (phase === "intro") {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <Mascot mood="thinking" size={110} />
        <h1 className="mt-4 text-3xl font-extrabold">{P.title}</h1>
        <p className="mt-3 text-ink-soft">{P.intro}</p>
        <div className="mt-8 flex w-full flex-col gap-2">
          <Button size="lg" onClick={() => setPhase("test")}>
            {P.begin}
          </Button>
          <ButtonLink href="/home" variant="ghost">
            {P.skip}
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (phase === "result" && result) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center animate-pop-in">
        <Mascot mood="celebrate" size={120} />
        <p className="mt-4 text-sm font-bold uppercase tracking-wide text-ink-soft">{P.resultTitle}</p>
        <p className="font-display text-6xl font-extrabold text-brand">{LEVEL_LABEL[result.level]}</p>
        <p className="mt-3">{fmt(P.resultBody, { level: LEVEL_LABEL[result.level] })}</p>
        {result.capped && <p className="mt-2 rounded-xl bg-sun-50 p-3 text-sm text-sun-700 dark:bg-sun-400/10 dark:text-sun-300">{fmt(P.capped, { level: courseMax })}</p>}
        <p className="mt-2 text-sm text-ink-soft">{P.resultLow}</p>
        <Button size="lg" className="mt-8 w-full" onClick={() => router.push("/home")}>
          {P.start}
        </Button>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <Mascot mood="thinking" size={96} className="mx-auto" />
          <p className="mt-3 font-semibold">{t.common.error}</p>
          <ButtonLink href="/home" className="mt-4">
            {t.lesson.backHome}
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col">
      <header className="flex items-center gap-3 px-4 py-4">
        <button type="button" onClick={() => router.push("/home")} className="rounded-xl p-2 text-ink-soft hover:bg-surface-2" aria-label={P.skip}>
          <X size={22} />
        </button>
        <ProgressBar value={history.length / total} size="lg" label={fmt(P.question, { a: history.length + 1 })} />
        <span className="shrink-0 text-sm font-semibold text-ink-soft">
          {Math.min(history.length + 1, total)}/{total}
        </span>
      </header>
      {item ? (
        <main id="main" className="flex-1 space-y-6 px-5 pb-40 pt-4 animate-fade-up" key={item.id}>
          <p className="text-sm font-bold uppercase tracking-wide text-ink-faint">{fmt(P.question, { a: history.length + 1 })}</p>
          {item.passage && (
            <div className="surface-card p-4">
              <p className="mb-1 text-xs text-ink-faint">{P.listenPassage}</p>
              <Target text={item.passage} lang={lang} className="leading-relaxed" />
            </div>
          )}
          {item.audio && (
            <div className="flex justify-center">
              <AudioButtons text={item.audio} speak={speak} size="lg" autoPlay />
            </div>
          )}
          <h1 className="text-xl font-extrabold sm:text-2xl">
            <Target text={item.stem} lang={lang} />
          </h1>
          <div className="grid gap-3" role="radiogroup">
            {item.options.map((o, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={selected === i}
                onClick={() => setSelected(i)}
                className={cn(
                  "min-h-14 rounded-2xl border-2 bg-surface px-4 py-3 text-left font-semibold shadow-[inset_0_-3px_0_var(--line)] transition hover:bg-surface-2",
                  selected === i ? "border-sky-400 bg-sky-50 dark:bg-sky-400/10" : "border-line",
                )}
              >
                <Target text={o} lang={lang} />
              </button>
            ))}
          </div>
        </main>
      ) : (
        <div className="grid flex-1 place-items-center">
          <Mascot mood="listening" size={90} className="animate-float" />
        </div>
      )}
      {item && (
        <footer className="fixed inset-x-0 bottom-0 border-t-2 border-line bg-surface px-5 py-4">
          <div className="mx-auto flex max-w-2xl gap-2">
            <Button variant="secondary" size="lg" onClick={() => answer(null)} disabled={pending} className="flex-1">
              {P.dontKnow}
            </Button>
            <Button size="lg" onClick={() => answer(selected)} disabled={selected === null || pending} className="flex-1">
              {t.lesson.continue}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}
