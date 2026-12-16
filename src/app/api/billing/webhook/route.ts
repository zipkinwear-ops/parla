import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe, retrieveSubscription, verifyWebhook } from "@/lib/billing/stripe";
import { handleStripeEvent } from "@/server/services/billing";
import { errorInfo, logger } from "@/lib/logger";

/**
 * Stripe webhook endpoint. Point a Stripe webhook at /api/billing/webhook with
 * the events checkout.session.completed and customer.subscription.* and put its
 * signing secret in STRIPE_WEBHOOK_SECRET. Unsigned or tampered requests are
 * rejected before any processing.
 */
export async function POST(req: Request) {
  if (!getStripe() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "billing_not_configured" }, { status: 503 });
  }
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = verifyWebhook(body, req.headers.get("stripe-signature"));
  } catch (err) {
    logger.warn("billing.webhook_rejected", errorInfo(err));
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  try {
    const result = await handleStripeEvent(event, { retrieveSubscription });
    return NextResponse.json({ received: true, result: result.status });
  } catch (err) {
    // A 5xx makes Stripe retry the delivery with backoff.
    logger.error("billing.webhook_failed", { type: event.type, ...errorInfo(err) });
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
