"use server";

import { z } from "zod";
import { LANGS } from "@/content/types";
import { getCourse } from "@/content/registry";
import { getCurrentUser, learnerCtx } from "@/server/current-user";
import { accountLimit } from "@/lib/rate-limit";
import { logger, errorInfo } from "@/lib/logger";
import {
  completeLesson,
  completePractice,
  completeReview,
  LearningError,
  savePlacement,
  type SessionSummary,
} from "@/server/services/learning";

const answer = z.object({
  id: z.string().max(200),
  value: z.union([z.string().max(500), z.number().int().min(0).max(20), z.null()]).optional(),
  ms: z.number().min(0).max(3_600_000).optional(),
  mistakes: z.number().int().min(0).max(100).optional(),
  transcript: z.string().max(500).optional(),
  skipped: z.boolean().optional(),
});

const session = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("lesson"), lessonId: z.string().max(80), seed: z.string().max(64), answers: z.array(answer).max(120), durationMs: z.number().min(0) }),
  z.object({
    kind: z.literal("review"),
    lang: z.enum(LANGS),
    seed: z.string().max(64),
    plan: z.array(z.object({ cardId: z.uuid(), variant: z.string().max(20) })).max(60),
    answers: z.array(answer).max(120),
    durationMs: z.number().min(0),
  }),
  z.object({ kind: z.literal("practice"), lang: z.enum(LANGS), tag: z.string().max(60), seed: z.string().max(64), answers: z.array(answer).max(120), durationMs: z.number().min(0) }),
]);

export type SessionInput = z.infer<typeof session>;
export type SessionResult = { ok: true; summary: SessionSummary } | { ok: false; error: string };

export async function submitSessionAction(raw: SessionInput): Promise<SessionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await accountLimit(user, `session:${user.id}`, 60, 60_000)).ok) return { ok: false, error: "rate" };
  const parsed = session.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const ctx = learnerCtx(user);
  try {
    const v = parsed.data;
    const summary =
      v.kind === "lesson"
        ? await completeLesson(ctx, v)
        : v.kind === "review"
          ? await completeReview(ctx, v)
          : await completePractice(ctx, v);
    return { ok: true, summary };
  } catch (err) {
    if (err instanceof LearningError) return { ok: false, error: err.code };
    logger.error("session.submit_failed", { userId: user.id, ...errorInfo(err) });
    return { ok: false, error: "server" };
  }
}

// ── Placement ──

/** Reveals only whether one answer was right, so the adaptive test can pick the next item. */
export async function checkPlacementAction(lang: string, itemId: string, choice: number | null): Promise<{ correct: boolean } | null> {
  const user = await getCurrentUser();
  if (!user || !(LANGS as readonly string[]).includes(lang)) return null;
  if (!(await accountLimit(user, `placement:${user.id}`, 200, 10 * 60_000)).ok) return null;
  const item = getCourse(lang as (typeof LANGS)[number]).placement.find((i) => i.id === itemId);
  if (!item) return null;
  return { correct: choice !== null && choice === item.answer };
}

export async function submitPlacementAction(lang: string, answers: { id: string; choice: number | null }[]) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "auth" };
  const parsedLang = z.enum(LANGS).safeParse(lang);
  const parsed = z.array(z.object({ id: z.string().max(60), choice: z.number().int().min(0).max(10).nullable() })).max(40).safeParse(answers);
  if (!parsedLang.success || !parsed.success) return { ok: false as const, error: "invalid" };
  try {
    const r = await savePlacement(learnerCtx(user), parsedLang.data, parsed.data);
    return { ok: true as const, level: r.level, capped: r.capped, courseMax: r.courseMax, achievements: r.achievements };
  } catch (err) {
    if (err instanceof LearningError) return { ok: false as const, error: err.code };
    logger.error("placement.submit_failed", { userId: user.id, ...errorInfo(err) });
    return { ok: false as const, error: "server" };
  }
}
