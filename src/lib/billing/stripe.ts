import "server-only";
import Stripe from "stripe";
import type { PlanId } from "./plans";
import { publicOrigin } from "@/lib/env";

/**
 * Stripe integration. The secret key and webhook secret are read on the server
 * only; when they are absent every entry point here returns null and the UI
 * shows upgrades as "payments not connected" instead of pretending to charge.
 */
export type PaidPlan = Exclude<PlanId, "free">;
export type BillingInterval = "month" | "year";

let client: Stripe | null | undefined;

export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  client = key ? new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000, typescript: true }) : null;
  return client;
}

const PRICE_ENV: Record<PaidPlan, Record<BillingInterval, string>> = {
  plus: { month: "STRIPE_PRICE_PLUS_MONTHLY", year: "STRIPE_PRICE_PLUS_YEARLY" },
  ultimate: { month: "STRIPE_PRICE_ULTIMATE_MONTHLY", year: "STRIPE_PRICE_ULTIMATE_YEARLY" },
};

export function priceIdFor(plan: PaidPlan, interval: BillingInterval): string | null {
  return process.env[PRICE_ENV[plan][interval]] || null;
}

/** Reverse lookup used by the webhook: which plan does a Stripe Price belong to? */
export function planForPrice(priceId: string | null | undefined): PaidPlan | null {
  if (!priceId) return null;
  for (const plan of Object.keys(PRICE_ENV) as PaidPlan[]) {
    for (const interval of ["month", "year"] as const) {
      if (priceIdFor(plan, interval) === priceId) return plan;
    }
  }
  return null;
}

/** Which plan/interval combinations can actually be bought right now. */
export function purchasable(): Record<PaidPlan, Record<BillingInterval, boolean>> {
  const on = !!getStripe();
  return {
    plus: { month: on && !!priceIdFor("plus", "month"), year: on && !!priceIdFor("plus", "year") },
    ultimate: { month: on && !!priceIdFor("ultimate", "month"), year: on && !!priceIdFor("ultimate", "year") },
  };
}

function appUrl(path: string): string {
  const base = publicOrigin();
  return `${base}${path}`;
}

export async function createCheckoutSession(input: {
  userId: string;
  email: string;
  plan: PaidPlan;
  interval: BillingInterval;
  customerId: string | null;
  locale: "tr" | "en";
}): Promise<string | null> {
  const stripe = getStripe();
  const price = priceIdFor(input.plan, input.interval);
  if (!stripe || !price) return null;
  const metadata = { userId: input.userId, plan: input.plan };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: input.userId,
    // Reuse the Stripe customer when we have one, otherwise prefill the email
    // so the receipt goes to the account holder.
    ...(input.customerId ? { customer: input.customerId } : { customer_email: input.email }),
    metadata,
    subscription_data: { metadata },
    allow_promotion_codes: true,
    locale: input.locale,
    success_url: appUrl("/plans?checkout=success"),
    cancel_url: appUrl("/plans?checkout=cancel"),
  });
  return session.url;
}

export async function createPortalSession(customerId: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const session = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: appUrl("/plans") });
  return session.url;
}

/** Verifies the Stripe-Signature header against the raw body. Throws on mismatch. */
export function verifyWebhook(rawBody: string, signature: string | null): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripe = getStripe();
  if (!secret || !stripe) throw new Error("webhook_not_configured");
  if (!signature) throw new Error("missing_signature");
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}

export async function retrieveSubscription(id: string): Promise<Stripe.Subscription> {
  const stripe = getStripe();
  if (!stripe) throw new Error("billing_not_configured");
  return stripe.subscriptions.retrieve(id);
}

export async function cancelSubscriptionNow(id: string): Promise<void> {
  const stripe = getStripe();
  if (!stripe) throw new Error("billing_not_configured");
  await stripe.subscriptions.cancel(id);
}

/** For tests only: forget the memoised client after env changes. */
export function resetStripeClientForTests() {
  client = undefined;
}
