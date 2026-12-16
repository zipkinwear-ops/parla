"use client";

import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { cn, fmt } from "@/lib/utils";
import type { LangInfo } from "@/components/lesson/views";
import { submitWritingAction } from "@/server/actions/writing";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";

type Feedback = {
  summary: string;
  cefr: string;
  overall: number;
  scores: { task: number; coherence: number; grammar: number; vocabulary: number };
  checklist: { index: number; met: boolean; note: string }[];
  corrections: { original: string; corrected: string; explanation: string; tag: string }[];
  improved: string;
  nextSteps: string[];
};
type ErrorCode = keyof ReturnType<typeof useI18n>["t"]["tutor"]["errors"];

function wordCount(text: string, lang: string) {
  if (lang === "zh") return [...text.replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, "")].length;
  return text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function WritingEditor({
  promptId,
  lang,
  window: win,
  checklist,
  canSubmit,
  quota,
  tagLabels,
  history,
}: {
  promptId: string;
  lang: LangInfo;
  window: { min: number; max: number };
  checklist: string[];
  canSubmit: boolean;
  quota: { left: number; limit: number };
  tagLabels: Record<string, string>;
  history: { id: number; text: string; score: number | null; feedback: Feedback | null; createdAt: string }[];
}) {
  const { t, locale } = useI18n();
  const W = t.write;
  const [text, setText] = useState("");
  const [left, setLeft] = useState(quota.left);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [pending, start] = useTransition();
  const words = wordCount(text, lang.code);
  const lengthProblem = words < win.min ? fmt(W.tooShort, { n: win.min }) : words > win.max ? fmt(W.tooLong, { n: win.max }) : null;

  function submit() {
    if (lengthProblem || !canSubmit || left <= 0) return;
    setError(null);
    start(async () => {
      const r = await submitWritingAction({ promptId, text });
      if (!r.ok) return setError(r.error);
      setFeedback(r.feedback as Feedback);
      setLeft((n) => n - 1);
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          dir={lang.dir}
          lang={lang.code}
          placeholder={W.placeholder}
          aria-label={W.placeholder}
          className={cn("min-h-64 w-full resize-y rounded-xl border border-line-strong bg-surface p-4 leading-relaxed focus:border-brand focus:outline-none focus:ring-4 focus:ring-turquoise-200/60", lang.code === "ar" && "script-arabic text-lg")}
          data-testid="writing-input"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className={cn("text-sm font-semibold", lengthProblem && words > 0 ? "text-coral-600 dark:text-coral-300" : "text-ink-soft")}>
            {fmt(W.words, { n: words })} · {fmt(W.quota, { n: left, t: quota.limit })}
          </span>
          <Button onClick={submit} disabled={!canSubmit || pending || !!lengthProblem || left <= 0} data-testid="writing-submit">
            {pending ? W.submitting : W.submit}
          </Button>
        </div>
        {words > 0 && lengthProblem && <p className="mt-1 text-sm text-ink-soft">{lengthProblem}</p>}
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-coral-600 dark:text-coral-300">
            {t.tutor.errors[error] ?? t.tutor.errors.invalid_output}
          </p>
        )}
      </Card>
      {feedback && <FeedbackView f={feedback} checklist={checklist} tagLabels={tagLabels} dir={lang.dir} />}
      {history.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">{W.history}</h2>
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.id}>
                <details className="surface-card p-4">
                  <summary className="flex cursor-pointer items-center justify-between gap-2 font-semibold">
                    <span>{new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(h.createdAt))}</span>
                    {h.score !== null && <Badge tone="turquoise">{Math.round(h.score)}</Badge>}
                  </summary>
                  <p dir={lang.dir} className="mt-3 whitespace-pre-wrap text-sm">
                    {h.text}
                  </p>
                  {h.feedback && <FeedbackView f={h.feedback} checklist={checklist} tagLabels={tagLabels} dir={lang.dir} />}
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function FeedbackView({ f, checklist, tagLabels, dir }: { f: Feedback; checklist: string[]; tagLabels: Record<string, string>; dir: "ltr" | "rtl" }) {
  const { t } = useI18n();
  const W = t.write;
  return (
    <Card className="mt-3 space-y-4 p-5" data-testid="writing-feedback">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-extrabold">{W.feedback}</h2>
        <Badge tone="turquoise">{f.overall}/100</Badge>
        <Badge tone="sky">{f.cefr.toUpperCase()}</Badge>
      </div>
      <p>{f.summary}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(W.scores) as (keyof typeof W.scores)[]).map((k) => (
          <div key={k}>
            <div className="mb-1 flex justify-between text-sm font-semibold">
              <span>{W.scores[k]}</span>
              <span>{f.scores[k]}</span>
            </div>
            <ProgressBar value={f.scores[k] / 100} />
          </div>
        ))}
      </div>
      {f.checklist.length > 0 && (
        <ul className="space-y-1 text-sm">
          {f.checklist.map((c) => (
            <li key={c.index}>
              {c.met ? "✅" : "⬜"} <strong>{checklist[c.index]}</strong> — {c.note}
            </li>
          ))}
        </ul>
      )}
      {f.corrections.length > 0 && (
        <ul className="space-y-2.5 rounded-2xl border border-coral-200 bg-coral-50 p-3 text-sm dark:border-coral-500/30 dark:bg-coral-500/10">
          {f.corrections.map((c, i) => (
            <li key={i}>
              <p dir={dir}>
                <del className="text-coral-700 dark:text-coral-300">{c.original}</del> → <ins className="font-semibold text-leaf-700 no-underline dark:text-leaf-300">{c.corrected}</ins>
              </p>
              <p className="text-ink-soft">{c.explanation}</p>
              {tagLabels[c.tag] && <span className="mt-0.5 inline-block rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">{tagLabels[c.tag]}</span>}
            </li>
          ))}
        </ul>
      )}
      <div>
        <h3 className="mb-1 font-bold">{W.improved}</h3>
        <p dir={dir} className="whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-sm">
          {f.improved}
        </p>
      </div>
      {f.nextSteps.length > 0 && (
        <div>
          <h3 className="mb-1 font-bold">{W.nextSteps}</h3>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {f.nextSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-ink-faint">{W.note}</p>
    </Card>
  );
}
