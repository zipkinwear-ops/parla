"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { accountLimit } from "@/lib/rate-limit";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { setConsents } from "@/server/services/accounts";
import { recordPronunciation, SpeakingError, type SpeakingResult } from "@/server/services/speaking";

export async function grantVoiceConsentAction(form: FormData) {
  const user = await requireLearner();
  await setConsents(await getDb(), user.id, { voice: true });
  revalidatePath("/", "layout");
  const back = String(form.get("back") ?? "/speak");
  redirect(back.startsWith("/speak") ? back : "/speak");
}

/** Separate opt-in for sending lab recordings to the cloud assessment provider (implies microphone consent). */
export async function grantVoiceCloudConsentAction(form: FormData) {
  const user = await requireLearner();
  await setConsents(await getDb(), user.id, { voice: true, voice_cloud: true });
  revalidatePath("/", "layout");
  const back = String(form.get("back") ?? "/speak");
  redirect(back.startsWith("/speak") ? back : "/speak");
}

const Input = z.object({ setId: z.string().max(80), target: z.string().max(300), transcript: z.string().max(600) });

export async function submitPronunciationAction(input: z.infer<typeof Input>): Promise<{ ok: true; result: SpeakingResult } | { ok: false; error: SpeakingError["code"] | "rate_limited" }> {
  const user = await requireLearner();
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (!(await accountLimit(user, `speak:${user.id}`, 40, 60_000)).ok) return { ok: false, error: "rate_limited" };
  try {
    return { ok: true, result: await recordPronunciation({ ...learnerCtx(user), voiceConsent: user.settings.voiceConsent }, parsed.data) };
  } catch (err) {
    if (err instanceof SpeakingError) return { ok: false, error: err.code };
    throw err;
  }
}
