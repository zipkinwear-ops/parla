import "server-only";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { getDb, schema as s, type DB } from "@/db";
import { planForPrice, type BillingInterval, type PaidPlan } from "@/lib/billing/stripe";
import { logger as log } from "@/lib/logger";
import { isLang, type LangCode } from "@/content/types";
import type { NotificationData, NotificationKind } from "@/lib/notifications";
import { notify } from "@/server/services/notifications";

/* ───────────────────────── subscription state ───────────────────────── */

export type SubscriptionRow = typeof s.subscriptions.$inferSelect;

export async function getSubscription(q: DB, userId: string): Promise<SubscriptionRow | null> {
  const [row] = await q.select().from(s.subscriptions).where(eq(s.subscriptions.userId, userId)).limit(1);
  return row ?? null;
}

/** Statuses in which Stripe may still charge the customer. */
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "incomplete", "paused"]);
export function isLiveSubscription(sub: Pick<SubscriptionRow, "status" | "providerSubscriptionId"> | null): boolean {
  return !!sub?.providerSubscriptionId && LIVE_STATUSES.has(sub.status);
}

export type SubscriptionSnapshot = {
  id: string;
  customerId: string;
  status: string;
  plan: PaidPlan | null;
  interval: BillingInterval | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  metadataUserId: string | null;
};

function mapStatus(status: Stripe.Subscription.Status): string {
  switch (status) {
    case "active":
    case "trialing":
    case "past_due":
    case "incomplete":
    case "paused":
      return status;
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return "incomplete";
  }
}

/** Reduces a Stripe Subscription to the fields we persist. */
export function snapshotFromStripe(sub: Stripe.Subscription): SubscriptionSnapshot {
  const item = sub.items.data[0];
  const status = mapStatus(sub.status);
  const metaPlan = sub.metadata?.plan;
  const plan = planForPrice(item?.price?.id) ?? (metaPlan === "plus" || metaPlan === "ultimate" ? metaPlan : null);
  const recurring: string | undefined = item?.price?.recurring?.interval;
  // An immediately-cancelled subscription ends at `ended_at`, not at the end of
  // the period it was cancelled in.
  const endSeconds = status === "canceled" ? (sub.ended_at ?? item?.current_period_end) : item?.current_period_end;
  return {
    id: sub.id,
    customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    status,
    plan,
    interval: recurring === "month" ? "month" : recurring === "year" ? "year" : null,
    currentPeriodEnd: endSeconds ? new Date(endSeconds * 1000) : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    metadataUserId: sub.metadata?.userId || null,
  };
}

async function resolveUserId(q: DB, snap: SubscriptionSnapshot, hint: string | null): Promise<string | null> {
  for (const candidate of [hint, snap.metadataUserId]) {
    if (!candidate) continue;
    const [u] = await q.select({ id: s.users.id }).from(s.users).where(eq(s.users.id, candidate)).limit(1);
    if (u) return u.id;
  }
  const [bySub] = await q.select({ id: s.subscriptions.userId }).from(s.subscriptions).where(eq(s.subscriptions.providerSubscriptionId, snap.id)).limit(1);
  if (bySub) return bySub.id;
  const [byCustomer] = await q.select({ id: s.subscriptions.userId }).from(s.subscriptions).where(eq(s.subscriptions.providerCustomerId, snap.customerId)).limit(1);
  return byCustomer?.id ?? null;
}

export type SyncResult = { status: "applied"; userId: string } | { status: "ignored"; reason: string };

/** Writes a Stripe subscription snapshot onto the learner's subscription row. Idempotent. */
export async function applySubscriptionSnapshot(q: DB, snap: SubscriptionSnapshot, userHint: string | null, now = new Date()): Promise<SyncResult> {
  const userId = await resolveUserId(q, snap, userHint);
  if (!userId) return { status: "ignored", reason: "unknown_user" };
  if (!snap.plan) return { status: "ignored", reason: "unknown_price" };
  const existing = await getSubscription(q, userId);
  // A late event about an old, ended subscription must not overwrite a newer live one.
  if (existing && existing.providerSubscriptionId && existing.providerSubscriptionId !== snap.id && isLiveSubscription(existing) && !LIVE_STATUSES.has(snap.status)) {
    return { status: "ignored", reason: "stale_subscription" };
  }
  const values = {
    plan: snap.plan,
    status: snap.status,
    interval: snap.interval,
    provider: "stripe",
    providerCustomerId: snap.customerId,
    providerSubscriptionId: snap.id,
    currentPeriodEnd: snap.currentPeriodEnd,
    cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
    updatedAt: now,
  };
  await q
    .insert(s.subscriptions)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: s.subscriptions.userId, set: values });
  const change = billingNotification(existing, values);
  if (change) await notify(q, userId, change, now);
  return { status: "applied", userId };
}

type SubState = { plan: string; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: Date | null };

/**
 * The notification (if any) for a subscription state change. Webhooks are
 * replayed and re-fetched, so this compares old and new state and stays
 * silent when nothing a learner would care about changed.
 */
export function billingNotification(prev: SubState | null, next: SubState): { kind: NotificationKind; data?: NotificationData } | null {
  const wasLive = !!prev && LIVE_STATUSES.has(prev.status) && prev.status !== "past_due";
  const isActive = next.status === "active" || next.status === "trialing";
  if (isActive && (!wasLive || prev?.plan !== next.plan)) return { kind: "billing_active", data: { plan: next.plan } };
  if (next.status === "past_due" && prev?.status !== "past_due") return { kind: "billing_past_due" };
  if (next.status === "canceled" && prev && prev.status !== "canceled" && prev.status !== "none") return { kind: "billing_canceled" };
  if (isActive && next.cancelAtPeriodEnd && !prev?.cancelAtPeriodEnd && next.currentPeriodEnd) {
    return { kind: "billing_cancel_scheduled", data: { until: next.currentPeriodEnd.toISOString() } };
  }
  return null;
}

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

/**
 * Handles a verified Stripe webhook event. Instead of trusting the event
 * payload (events can arrive late or out of order), the current subscription
 * is re-fetched from Stripe, so processing any event twice or in any order
 * converges on Stripe's present state.
 */
export async function handleStripeEvent(
  event: Stripe.Event,
  deps: { retrieveSubscription: (id: string) => Promise<Stripe.Subscription>; now?: Date },
): Promise<SyncResult> {
  const db = await getDb();
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.mode !== "subscription" || !session.subscription) return { status: "ignored", reason: "not_subscription" };
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const snap = snapshotFromStripe(await deps.retrieveSubscription(subId));
    const result = await applySubscriptionSnapshot(db, snap, session.client_reference_id ?? session.metadata?.userId ?? null, deps.now);
    log.info("billing.checkout_completed", { result: result.status });
    return result;
  }
  if (SUBSCRIPTION_EVENTS.has(event.type)) {
    const obj = event.data.object as Stripe.Subscription;
    const snap = snapshotFromStripe(await deps.retrieveSubscription(obj.id));
    const result = await applySubscriptionSnapshot(db, snap, null, deps.now);
    log.info("billing.subscription_synced", { type: event.type, result: result.status, ...(result.status === "ignored" ? { reason: result.reason } : {}) });
    return result;
  }
  return { status: "ignored", reason: "unhandled_type" };
}

/* ───────────────────────── human tutor add-on waitlist ───────────────────────── */

export async function waitlistEntry(q: DB, userId: string) {
  const [row] = await q.select().from(s.tutorWaitlist).where(eq(s.tutorWaitlist.userId, userId)).limit(1);
  return row ?? null;
}

export async function joinTutorWaitlist(q: DB, userId: string, language: string, goal: string | null): Promise<boolean> {
  if (!isLang(language)) return false;
  const lang: LangCode = language;
  const cleanGoal = goal?.trim().slice(0, 300) || null;
  await q
    .insert(s.tutorWaitlist)
    .values({ userId, language: lang, goal: cleanGoal })
    .onConflictDoUpdate({ target: s.tutorWaitlist.userId, set: { language: lang, goal: cleanGoal } });
  return true;
}

export async function leaveTutorWaitlist(q: DB, userId: string) {
  await q.delete(s.tutorWaitlist).where(eq(s.tutorWaitlist.userId, userId));
}
