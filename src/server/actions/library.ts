"use server";

import { z } from "zod";
import { getCurrentUser, learnerCtx } from "@/server/current-user";
import { accountLimit } from "@/lib/rate-limit";
import { errorInfo, logger } from "@/lib/logger";
import { LearningError } from "@/server/services/learning";
import { submitComprehension, type ComprehensionOutcome } from "@/server/services/library";

const Input = z.object({
  kind: z.enum(["reading", "listening"]),
  id: z.string().max(100),
  answers: z.array(z.number().int().min(0).max(10)).min(1).max(20),
});

export type ComprehensionResult = ({ ok: true } & ComprehensionOutcome) | { ok: false; error: string };

export async function submitComprehensionAction(raw: z.infer<typeof Input>): Promise<ComprehensionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await accountLimit(user, `library:${user.id}`, 30, 60_000)).ok) return { ok: false, error: "rate" };
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    return { ok: true, ...(await submitComprehension(learnerCtx(user), parsed.data)) };
  } catch (err) {
    if (err instanceof LearningError) return { ok: false, error: err.code };
    logger.error("library.submit_failed", { userId: user.id, ...errorInfo(err) });
    return { ok: false, error: "server" };
  }
}
