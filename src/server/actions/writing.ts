"use server";

import { z } from "zod";
import { accountLimit } from "@/lib/rate-limit";
import { logger, errorInfo } from "@/lib/logger";
import { AiError, type AiErrorCode } from "@/lib/ai/client";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { submitWriting, type StoredFeedback } from "@/server/services/writing";

const Input = z.object({ promptId: z.string().max(80), text: z.string().min(1).max(12_000) });

export async function submitWritingAction(input: z.infer<typeof Input>): Promise<{ ok: true; feedback: StoredFeedback; xp: number } | { ok: false; error: AiErrorCode }> {
  const user = await requireLearner();
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_output" };
  if (!(await accountLimit(user, `write:${user.id}`, 6, 60_000)).ok) return { ok: false, error: "rate_limited" };
  try {
    const r = await submitWriting({ ctx: learnerCtx(user), displayName: user.displayName, settings: user.settings }, parsed.data.promptId, parsed.data.text);
    return { ok: true, feedback: r.feedback, xp: r.xp };
  } catch (err) {
    if (err instanceof AiError) return { ok: false, error: err.code };
    logger.error("writing.action_failed", errorInfo(err));
    return { ok: false, error: "upstream" };
  }
}
