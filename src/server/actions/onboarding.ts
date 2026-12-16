"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema, type DB } from "@/db";
import { LANGS } from "@/content/types";
import { LANGUAGES } from "@/content/languages";
import { requireUser } from "@/server/current-user";
import { setConsents } from "@/server/services/accounts";
import { enroll } from "@/server/services/learning";

const REASONS = ["travel", "work", "study", "culture", "family", "relocation", "brain", "other"] as const;

const input = z.object({
  mode: z.enum(["full", "add"]),
  lang: z.enum(LANGS),
  variant: z.string().max(20).nullable(),
  level: z.enum(["none", "some"]),
  reason: z.enum(REASONS).nullable(),
  dailyGoalXp: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]),
  twinName: z.string().trim().min(1).max(24),
  consents: z.object({ ai: z.boolean(), voice: z.boolean(), analytics: z.boolean() }),
});

export type OnboardingInput = z.infer<typeof input>;

export async function completeOnboardingAction(raw: OnboardingInput): Promise<{ error: string } | void> {
  const user = await requireUser();
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { error: "invalid" };
  const v = parsed.data;
  const cfg = LANGUAGES[v.lang];
  const variant = cfg.variants.some((x) => x.id === v.variant) ? v.variant : cfg.defaultVariant;
  const db = await getDb();
  await db.transaction(async (tx) => {
    const q = tx as unknown as DB;
    await enroll(q, user.id, v.lang, variant);
    if (v.mode === "full" || !user.settings.onboardedAt) {
      await q
        .update(schema.userSettings)
        .set({ activeLanguage: v.lang, learningReason: v.reason, dailyGoalXp: v.dailyGoalXp, twinName: v.twinName, onboardedAt: new Date() })
        .where(eq(schema.userSettings.userId, user.id));
      await setConsents(q, user.id, v.consents);
    } else {
      await q.update(schema.userSettings).set({ activeLanguage: v.lang }).where(eq(schema.userSettings.userId, user.id));
    }
  });
  redirect(v.level === "some" ? `/placement?lang=${v.lang}` : "/home");
}
