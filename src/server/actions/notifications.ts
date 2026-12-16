"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { getCurrentUser } from "@/server/current-user";
import { markAllRead, markRead } from "@/server/services/notifications";

export async function openNotificationAction(form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = Number(form.get("id"));
  const href = Number.isSafeInteger(id) && id > 0 ? await markRead(await getDb(), user.id, id) : null;
  revalidatePath("/", "layout");
  redirect(href ?? "/notifications");
}

export async function markAllReadAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await markAllRead(await getDb(), user.id);
  revalidatePath("/", "layout");
  redirect("/notifications");
}
