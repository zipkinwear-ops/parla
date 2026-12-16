"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isLang } from "@/content/types";
import { requireUser } from "@/server/current-user";
import { getEnrollment } from "@/server/services/learning";

export async function switchLanguageAction(form: FormData) {
  const user = await requireUser();
  const lang = form.get("lang");
  if (!isLang(lang)) return;
  const db = await getDb();
  if (!(await getEnrollment(db, user.id, lang))) redirect("/onboarding?add=1");
  await db.update(schema.userSettings).set({ activeLanguage: lang }).where(eq(schema.userSettings.userId, user.id));
  redirect("/home");
}
