"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { isLang } from "@/content/types";
import { accountLimit } from "@/lib/rate-limit";
import { logger, errorInfo } from "@/lib/logger";
import { AiError, type AiErrorCode } from "@/lib/ai/client";
import { requireLearner, learnerCtx, type CurrentUser } from "@/server/current-user";
import { setConsents } from "@/server/services/accounts";
import { endConversation, sendTutorMessage, startConversation, type EndResult, type TurnResult, type TutorUser } from "@/server/services/tutor";

function tutorUser(user: CurrentUser): TutorUser {
  return { ctx: learnerCtx(user), displayName: user.displayName, settings: user.settings };
}

function codeOf(err: unknown): AiErrorCode {
  if (err instanceof AiError) return err.code;
  logger.error("tutor.action_failed", errorInfo(err));
  return "upstream";
}

export async function grantAiConsentAction() {
  const user = await requireLearner();
  await setConsents(await getDb(), user.id, { ai: true });
  revalidatePath("/", "layout");
  redirect("/tutor");
}

export async function startTutorAction(form: FormData) {
  const user = await requireLearner();
  const lang = isLang(user.language) ? user.language : "en";
  const scenario = form.get("scenario");
  if (!(await accountLimit(user, `tutor-start:${user.id}`, 10, 60_000)).ok) redirect("/tutor?error=rate_limited");
  let id: string;
  try {
    id = await startConversation(tutorUser(user), lang, typeof scenario === "string" && scenario ? scenario : null);
  } catch (err) {
    redirect(`/tutor?error=${codeOf(err)}`);
  }
  redirect(`/tutor/${id}`);
}

const SendInput = z.object({ conversationId: z.uuid(), text: z.string().min(1).max(2000) });

export async function sendTutorMessageAction(input: z.infer<typeof SendInput>): Promise<{ ok: true; turn: TurnResult } | { ok: false; error: AiErrorCode }> {
  const user = await requireLearner();
  const parsed = SendInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_output" };
  if (!(await accountLimit(user, `tutor-msg:${user.id}`, 20, 60_000)).ok) return { ok: false, error: "rate_limited" };
  try {
    return { ok: true, turn: await sendTutorMessage(tutorUser(user), parsed.data.conversationId, parsed.data.text) };
  } catch (err) {
    return { ok: false, error: codeOf(err) };
  }
}

export async function endConversationAction(conversationId: string): Promise<{ ok: true; result: EndResult } | { ok: false; error: AiErrorCode }> {
  const user = await requireLearner();
  if (!z.uuid().safeParse(conversationId).success) return { ok: false, error: "invalid_output" };
  if (!(await accountLimit(user, `tutor-end:${user.id}`, 10, 60_000)).ok) return { ok: false, error: "rate_limited" };
  try {
    return { ok: true, result: await endConversation(tutorUser(user), conversationId) };
  } catch (err) {
    return { ok: false, error: codeOf(err) };
  }
}
