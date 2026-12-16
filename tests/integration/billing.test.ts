/**
 * Billing against a real embedded PostgreSQL. Stripe itself is not called:
 * events are built locally and the "retrieve subscription" dependency is a
 * scripted function, which is exactly the seam the webhook route injects.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { effectivePlan } from "@/lib/billing/plans";
import { getStripe, planForPrice, purchasable, resetStripeClientForTests, verifyWebhook } from "@/lib/billing/stripe";
import { createAccount, deleteAccount } from "@/server/services/accounts";
import {
  getSubscription,
  handleStripeEvent,
  joinTutorWaitlist,
  leaveTutorWaitlist,
  snapshotFromStripe,
  waitlistEntry,
} from "@/server/services/billing";

const ENV = {
  STRIPE_SECRET_KEY: "sk_test_local_only",
  STRIPE_WEBHOOK_SECRET: "whsec_local_only",
  STRIPE_PRICE_PLUS_MONTHLY: "price_plus_m",
  STRIPE_PRICE_PLUS_YEARLY: "price_plus_y",
  STRIPE_PRICE_ULTIMATE_MONTHLY: "price_ult_m",
};
const saved: Record<string, string | undefined> = {};

beforeAll(() => {
  for (const [k, v] of Object.entries(ENV)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  delete process.env.STRIPE_PRICE_ULTIMATE_YEARLY;
  resetStripeClientForTests();
});
afterAll(() => {
  for (const k of Object.keys(ENV)) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  resetStripeClientForTests();
});

const NOW = new Date("2026-12-01T12:00:00Z");
const sec = (d: Date) => Math.floor(d.getTime() / 1000);

function fakeSub(over: { id: string; status?: Stripe.Subscription.Status; price?: string; interval?: "month" | "year"; periodEnd?: Date; cancelAtPeriodEnd?: boolean; endedAt?: Date | null; userId?: string; customer?: string }): Stripe.Subscription {
  return {
    id: over.id,
    object: "subscription",
    customer: over.customer ?? "cus_1",
    status: over.status ?? "active",
    cancel_at_period_end: over.cancelAtPeriodEnd ?? false,
    ended_at: over.endedAt ? sec(over.endedAt) : null,
    metadata: over.userId ? { userId: over.userId, plan: "plus" } : {},
    items: {
      object: "list",
      data: [
        {
          id: `si_${over.id}`,
          current_period_end: sec(over.periodEnd ?? new Date("2027-01-01T12:00:00Z")),
          price: { id: over.price ?? "price_plus_m", recurring: { interval: over.interval ?? "month" } },
        },
      ],
    },
  } as unknown as Stripe.Subscription;
}

function event(type: string, object: unknown): Stripe.Event {
  return { id: `evt_${Math.random().toString(36).slice(2)}`, object: "event", type, created: sec(NOW), data: { object } } as unknown as Stripe.Event;
}

async function user(email: string) {
  const r = await createAccount({ email, password: "correct horse battery staple", displayName: "Payer", locale: "tr" });
  if (!r.ok) throw new Error(r.error);
  return r.userId;
}

describe("stripe configuration helpers", () => {
  it("maps prices to plans and reports what can be bought", () => {
    expect(getStripe()).not.toBeNull();
    expect(planForPrice("price_plus_y")).toBe("plus");
    expect(planForPrice("price_ult_m")).toBe("ultimate");
    expect(planForPrice("price_unknown")).toBeNull();
    expect(purchasable()).toEqual({ plus: { month: true, year: true }, ultimate: { month: true, year: false } });
  });

  it("verifies webhook signatures and rejects tampering", () => {
    const stripe = getStripe()!;
    const payload = JSON.stringify({ id: "evt_sig", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_x" } } });
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: ENV.STRIPE_WEBHOOK_SECRET });
    expect(verifyWebhook(payload, header).id).toBe("evt_sig");
    expect(() => verifyWebhook(payload.replace("sub_x", "sub_y"), header)).toThrow();
    expect(() => verifyWebhook(payload, null)).toThrow();
    const forged = stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_attacker" });
    expect(() => verifyWebhook(payload, forged)).toThrow();
  });

  it("snapshots map Stripe statuses conservatively", () => {
    expect(snapshotFromStripe(fakeSub({ id: "sub_a", status: "unpaid" })).status).toBe("past_due");
    expect(snapshotFromStripe(fakeSub({ id: "sub_b", status: "incomplete_expired" })).status).toBe("canceled");
    const ended = new Date("2026-12-02T00:00:00Z");
    const snap = snapshotFromStripe(fakeSub({ id: "sub_c", status: "canceled", endedAt: ended }));
    // Immediate cancellation ends access at ended_at, not at the original period end.
    expect(snap.currentPeriodEnd?.toISOString()).toBe(ended.toISOString());
  });
});

describe("webhook event handling", () => {
  it("activates a plan after checkout and follows later subscription changes", async () => {
    const userId = await user("payer@example.com");
    const db = await getDb();
    let current = fakeSub({ id: "sub_1", userId });
    const deps = { retrieveSubscription: async (id: string) => (id === current.id ? current : Promise.reject(new Error("not found"))), now: NOW };

    const session = { id: "cs_1", object: "checkout.session", mode: "subscription", subscription: "sub_1", client_reference_id: userId, metadata: { userId } };
    expect(await handleStripeEvent(event("checkout.session.completed", session), deps)).toEqual({ status: "applied", userId });
    let row = await getSubscription(db, userId);
    expect(row).toMatchObject({ plan: "plus", status: "active", interval: "month", provider: "stripe", providerCustomerId: "cus_1", providerSubscriptionId: "sub_1", cancelAtPeriodEnd: false });
    expect(effectivePlan(row, NOW)).toBe("plus");

    // Re-delivery of the same event is harmless.
    await handleStripeEvent(event("checkout.session.completed", session), deps);
    expect(await db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, userId))).toHaveLength(1);

    // Upgrade to Ultimate yearly, scheduled to cancel at period end: the payload is stale on purpose;
    // the handler must use the re-fetched subscription.
    current = fakeSub({ id: "sub_1", userId, price: "price_ult_m", cancelAtPeriodEnd: true, periodEnd: new Date("2027-02-01T00:00:00Z") });
    await handleStripeEvent(event("customer.subscription.updated", fakeSub({ id: "sub_1" })), deps);
    row = await getSubscription(db, userId);
    expect(row).toMatchObject({ plan: "ultimate", cancelAtPeriodEnd: true });
    expect(effectivePlan(row, NOW)).toBe("ultimate");

    // Subscription ends.
    current = fakeSub({ id: "sub_1", userId, price: "price_ult_m", status: "canceled", endedAt: new Date("2026-11-30T00:00:00Z") });
    await handleStripeEvent(event("customer.subscription.deleted", current), deps);
    row = await getSubscription(db, userId);
    expect(row?.status).toBe("canceled");
    expect(effectivePlan(row, NOW)).toBe("free");
  });

  it("finds the learner by customer id when metadata is missing, and ignores what it cannot place", async () => {
    const userId = await user("customer-lookup@example.com");
    const db = await getDb();
    const first = fakeSub({ id: "sub_2", userId, customer: "cus_2" });
    await handleStripeEvent(event("customer.subscription.created", first), { retrieveSubscription: async () => first, now: NOW });

    const noMeta = fakeSub({ id: "sub_2", customer: "cus_2", status: "past_due" });
    expect(await handleStripeEvent(event("customer.subscription.updated", noMeta), { retrieveSubscription: async () => noMeta, now: NOW })).toEqual({ status: "applied", userId });
    expect((await getSubscription(db, userId))?.status).toBe("past_due");

    const stranger = fakeSub({ id: "sub_unknown", customer: "cus_unknown" });
    expect(await handleStripeEvent(event("customer.subscription.updated", stranger), { retrieveSubscription: async () => stranger })).toEqual({ status: "ignored", reason: "unknown_user" });

    const oddPrice = fakeSub({ id: "sub_odd", userId, price: "price_not_ours" });
    oddPrice.metadata = { userId };
    expect(await handleStripeEvent(event("customer.subscription.updated", oddPrice), { retrieveSubscription: async () => oddPrice })).toEqual({ status: "ignored", reason: "unknown_price" });

    expect(await handleStripeEvent(event("invoice.paid", {}), { retrieveSubscription: async () => first })).toEqual({ status: "ignored", reason: "unhandled_type" });
  });

  it("does not let a late event about an old subscription override a newer live one", async () => {
    const userId = await user("resubscriber@example.com");
    const db = await getDb();
    const fresh = fakeSub({ id: "sub_new", userId, customer: "cus_3" });
    await handleStripeEvent(event("customer.subscription.created", fresh), { retrieveSubscription: async () => fresh, now: NOW });
    const old = fakeSub({ id: "sub_old", userId, customer: "cus_3", status: "canceled", endedAt: NOW });
    expect(await handleStripeEvent(event("customer.subscription.deleted", old), { retrieveSubscription: async () => old })).toEqual({ status: "ignored", reason: "stale_subscription" });
    expect((await getSubscription(db, userId))?.providerSubscriptionId).toBe("sub_new");
  });
});

describe("account deletion with a paid subscription", () => {
  it("cancels at the provider first and refuses to delete if that fails", async () => {
    const userId = await user("leaver@example.com");
    const db = await getDb();
    const sub = fakeSub({ id: "sub_del", userId, customer: "cus_del" });
    await handleStripeEvent(event("customer.subscription.created", sub), { retrieveSubscription: async () => sub, now: NOW });
    const pw = "correct horse battery staple";

    expect(await deleteAccount(userId, pw)).toEqual({ ok: false, error: "billing" });
    expect(await deleteAccount(userId, pw, { cancelSubscription: async () => Promise.reject(new Error("network")) })).toEqual({ ok: false, error: "billing" });
    expect(await db.select().from(s.users).where(eq(s.users.id, userId))).toHaveLength(1);

    const cancelled: string[] = [];
    expect(await deleteAccount(userId, pw, { cancelSubscription: async (id) => void cancelled.push(id) })).toEqual({ ok: true });
    expect(cancelled).toEqual(["sub_del"]);
    expect(await db.select().from(s.users).where(eq(s.users.id, userId))).toHaveLength(0);
    expect(await db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, userId))).toHaveLength(0);
  });
});

describe("human tutor waitlist", () => {
  it("joins, updates, rejects unknown languages and leaves", async () => {
    const userId = await user("waitlist@example.com");
    const db = await getDb();
    expect(await joinTutorWaitlist(db, userId, "klingon", null)).toBe(false);
    expect(await joinTutorWaitlist(db, userId, "de", "  Business German for meetings  ")).toBe(true);
    expect(await waitlistEntry(db, userId)).toMatchObject({ language: "de", goal: "Business German for meetings" });
    expect(await joinTutorWaitlist(db, userId, "fr", "x".repeat(500))).toBe(true);
    const entry = await waitlistEntry(db, userId);
    expect(entry?.language).toBe("fr");
    expect(entry?.goal).toHaveLength(300);
    await leaveTutorWaitlist(db, userId);
    expect(await waitlistEntry(db, userId)).toBeNull();
  });
});
