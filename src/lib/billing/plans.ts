/**
 * Plan packaging. Prices are list prices shown in the UI; the source of truth
 * for charging is the Stripe Price configured per plan (env STRIPE_PRICE_*).
 *
 * Positioning (approximate, unverified competitor price ranges — see
 * docs/COMPETITIVE_ANALYSIS.md and re-check before launch): Plus sits at the
 * structured-course tier, Ultimate AI below the premium AI-conversation apps.
 * All list prices here are placeholders for the operator to confirm.
 */
export type PlanId = "free" | "plus" | "ultimate";

export type PlanLimits = {
  aiMessagesPerDay: number;
  simulationsPerDay: number;
  writingFeedbackPerDay: number;
  maxCefrLevel: "a1" | "c2";
  premiumTts: boolean;
  advancedPronunciation: boolean;
  advancedAnalytics: boolean;
  personalizedDrills: boolean;
};

export const PLANS: Record<PlanId, { id: PlanId; priceMonthly: { try: number; usd: number }; priceYearly: { try: number; usd: number }; limits: PlanLimits }> = {
  free: {
    id: "free",
    priceMonthly: { try: 0, usd: 0 },
    priceYearly: { try: 0, usd: 0 },
    limits: {
      aiMessagesPerDay: Number(process.env.AI_FREE_DAILY_MESSAGES ?? 15),
      simulationsPerDay: 1,
      writingFeedbackPerDay: 1,
      // The full A1 path stays free: a free tier must teach real, complete skills.
      maxCefrLevel: "a1",
      premiumTts: false,
      advancedPronunciation: false,
      advancedAnalytics: false,
      personalizedDrills: true,
    },
  },
  plus: {
    id: "plus",
    priceMonthly: { try: 249, usd: 9.99 },
    priceYearly: { try: 1790, usd: 69.99 },
    limits: {
      aiMessagesPerDay: 60,
      simulationsPerDay: 3,
      writingFeedbackPerDay: 5,
      maxCefrLevel: "c2",
      premiumTts: false,
      advancedPronunciation: false,
      advancedAnalytics: true,
      personalizedDrills: true,
    },
  },
  ultimate: {
    id: "ultimate",
    priceMonthly: { try: 449, usd: 17.99 },
    priceYearly: { try: 3290, usd: 129.99 },
    limits: {
      aiMessagesPerDay: 400,
      simulationsPerDay: 50,
      writingFeedbackPerDay: 40,
      maxCefrLevel: "c2",
      premiumTts: true,
      advancedPronunciation: true,
      advancedAnalytics: true,
      personalizedDrills: true,
    },
  },
};

export function effectivePlan(sub: { plan: string; status: string; currentPeriodEnd: Date | null } | null | undefined, now = new Date()): PlanId {
  if (!sub) return "free";
  const active = sub.status === "active" || sub.status === "trialing" || (sub.status === "canceled" && sub.currentPeriodEnd && sub.currentPeriodEnd > now);
  if (!active) return "free";
  if (sub.currentPeriodEnd && sub.currentPeriodEnd < now) return "free";
  return sub.plan === "plus" || sub.plan === "ultimate" ? sub.plan : "free";
}

const LEVEL_ORDER = ["prea1", "a1", "a2", "b1", "b2", "c1", "c2"];
export function levelAllowed(plan: PlanId, level: string): boolean {
  const max = PLANS[plan].limits.maxCefrLevel;
  return LEVEL_ORDER.indexOf(level) <= LEVEL_ORDER.indexOf(max);
}
