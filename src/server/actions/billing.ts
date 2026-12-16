"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { rateLimit } from "@/lib/rate-limit";
import { errorInfo, logger } from "@/lib/logger";
import { createCheckoutSession, createPortalSession, getStripe } from "@/lib/billing/stripe";
import { requireUser } from "@/server/current-user";
import { getSubscription, isLiveSubscription, joinTutorWaitlist, leaveTutorWaitlist } from "@/server/services/billing";

const CheckoutForm = z.object({ plan: z.enum(["plus", "ultimate"]), interval: z.enum(["month", "year"]) });

export async function startCheckoutAction(form: FormData) {
  const user = await requireUser();
  const parsed = CheckoutForm.safeParse({ plan: form.get("plan"), interval: form.get("interval") });
  if (!parsed.success) redirect("/plans?error=invalid");
  if (!getStripe()) redirect("/plans?error=not_configured");
  if (!(await rateLimit(`checkout:${user.id}`, 10, 10 * 60_000)).ok) redirect("/plans?error=rate_limited");
  const sub = await getSubscription(await getDb(), user.id);
  // Changing an existing plan happens in the billing portal, never via a second subscription.
  if (isLiveSubscription(sub)) redirect("/plans?error=already_subscribed");
  let url: string | null = null;
  try {
    url = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      plan: parsed.data.plan,
      interval: parsed.data.interval,
      customerId: sub?.providerCustomerId ?? null,
      locale: user.settings.uiLocale === "en" ? "en" : "tr",
    });
  } catch (err) {
    logger.error("billing.checkout_failed", errorInfo(err));
    redirect("/plans?error=provider");
  }
  if (!url) redirect("/plans?error=price_missing");
  redirect(url);
}

export async function openBillingPortalAction() {
  const user = await requireUser();
  const sub = await getSubscription(await getDb(), user.id);
  if (!getStripe()) redirect("/plans?error=not_configured");
  if (!sub?.providerCustomerId) redirect("/plans?error=no_customer");
  if (!(await rateLimit(`portal:${user.id}`, 10, 10 * 60_000)).ok) redirect("/plans?error=rate_limited");
  let url: string | null = null;
  try {
    url = await createPortalSession(sub.providerCustomerId);
  } catch (err) {
    logger.error("billing.portal_failed", errorInfo(err));
    redirect("/plans?error=provider");
  }
  if (!url) redirect("/plans?error=provider");
  redirect(url);
}

const WaitlistForm = z.object({ language: z.string().max(8), goal: z.string().max(300).optional() });

export async function joinTutorWaitlistAction(form: FormData) {
  const user = await requireUser();
  const parsed = WaitlistForm.safeParse({ language: form.get("language"), goal: form.get("goal") ?? undefined });
  if (!parsed.success) redirect("/plans?error=invalid#tutors");
  const ok = await joinTutorWaitlist(await getDb(), user.id, parsed.data.language, parsed.data.goal ?? null);
  if (!ok) redirect("/plans?error=invalid#tutors");
  revalidatePath("/plans");
  redirect("/plans?waitlist=joined#tutors");
}

export async function leaveTutorWaitlistAction() {
  const user = await requireUser();
  await leaveTutorWaitlist(await getDb(), user.id);
  revalidatePath("/plans");
  redirect("/plans?waitlist=left#tutors");
}
