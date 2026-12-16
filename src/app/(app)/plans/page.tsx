import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock, Gem, Sparkles, UserRound } from "lucide-react";
import { getDb } from "@/db";
import { requireUser } from "@/server/current-user";
import { getSubscription, isLiveSubscription, waitlistEntry } from "@/server/services/billing";
import { getStripe, purchasable, type BillingInterval, type PaidPlan } from "@/lib/billing/stripe";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { features, isOwner, show } from "@/lib/env";
import { LANGUAGES } from "@/content/languages";
import { LANGS, isLang } from "@/content/types";
import { getDict } from "@/i18n";
import { cn, fmt } from "@/lib/utils";
import { startCheckoutAction, openBillingPortalAction, joinTutorWaitlistAction, leaveTutorWaitlistAction } from "@/server/actions/billing";
import { Card, PageHeader, SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/form";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Planlar · Plans" };

const PLAN_ORDER: PlanId[] = ["free", "plus", "ultimate"];
const ERROR_KEYS = ["invalid", "not_configured", "rate_limited", "already_subscribed", "provider", "price_missing", "no_customer"] as const;
type ErrorKey = (typeof ERROR_KEYS)[number];

function money(amount: number, locale: "tr" | "en") {
  return locale === "tr"
    ? new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(amount)
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}

function Flash({ tone, children }: { tone: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <p
      role="status"
      className={cn(
        "mb-4 rounded-xl px-4 py-3 font-semibold",
        tone === "ok" ? "bg-leaf-100 text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200" : "bg-sun-100 text-sun-700 dark:bg-sun-400/15 dark:text-sun-200",
      )}
    >
      {children}
    </p>
  );
}

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ interval?: string; checkout?: string; error?: string; waitlist?: string }>;
}) {
  const user = await requireUser();
  // A personal installation hides paid services that are not configured.
  if (!show.plans()) redirect("/home");
  const sp = await searchParams;
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const t = getDict(locale);
  const P = t.plans;
  const interval: BillingInterval = sp.interval === "year" ? "year" : "month";
  const db = await getDb();
  const [sub, waitlist] = await Promise.all([getSubscription(db, user.id), waitlistEntry(db, user.id)]);
  const billingOn = !!getStripe();
  const canBuy = purchasable();
  const live = isLiveSubscription(sub);
  const dateFmt = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", { dateStyle: "long", timeZone: user.settings.timezone || "UTC" });
  const error = ERROR_KEYS.includes(sp.error as ErrorKey) ? (sp.error as ErrorKey) : null;
  const activeLang = isLang(user.settings.activeLanguage) ? user.settings.activeLanguage : "en";

  let statusLine: string | null = null;
  if (sub && live && sub.status === "past_due") statusLine = P.status.pastDue;
  else if (sub && live && sub.status === "incomplete") statusLine = P.status.incomplete;
  else if (sub?.currentPeriodEnd && user.plan !== "free") {
    statusLine = fmt(sub.cancelAtPeriodEnd ? P.status.endsOn : P.status.renews, { date: dateFmt.format(sub.currentPeriodEnd) });
  }

  return (
    <div className="mx-auto max-w-5xl pb-10">
      <PageHeader title={P.title} subtitle={P.subtitle} />

      {sp.checkout === "success" && <Flash tone="ok">{P.checkout.success}</Flash>}
      {sp.checkout === "cancel" && <Flash tone="warn">{P.checkout.cancel}</Flash>}
      {error && <Flash tone="warn">{P.errors[error]}</Flash>}
      {sp.waitlist === "joined" && <Flash tone="ok">{P.tutors.joinedFlash}</Flash>}
      {sp.waitlist === "left" && <Flash tone="ok">{P.tutors.leftFlash}</Flash>}

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5" data-testid="current-plan">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden>
            <Gem size={22} />
          </span>
          <div>
            <p className="text-sm text-ink-soft">{P.currentPlan}</p>
            <p className="text-lg font-extrabold">{P.names[user.plan]}</p>
            {statusLine && <p className="text-sm text-ink-soft">{statusLine}</p>}
          </div>
        </div>
        {billingOn && sub?.providerCustomerId && (
          <form action={openBillingPortalAction}>
            <Button type="submit" variant="secondary">
              {P.manage}
            </Button>
          </form>
        )}
      </Card>

      {isOwner(user.email) && (
        <p id="billing-note" className="mb-4 rounded-xl bg-leaf-100 px-4 py-3 text-sm font-semibold text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200" data-testid="personal-mode">
          {P.personalMode}
        </p>
      )}
      {!billingOn && !isOwner(user.email) && (
        <p id="billing-note" className="mb-4 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink-soft" data-testid="billing-off">
          {P.billingOff}
        </p>
      )}
      {!features.ai() && <p className="mb-4 text-sm text-ink-soft">{P.aiOff}</p>}

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{P.intervalLabel}</h2>
        <nav aria-label={P.intervalLabel} className="inline-flex rounded-xl border border-line bg-surface p-1">
          {(["month", "year"] as const).map((iv) => (
            <Link
              key={iv}
              href={iv === "year" ? "/plans?interval=year" : "/plans"}
              aria-current={interval === iv ? "page" : undefined}
              className={cn("rounded-lg px-4 py-1.5 text-sm font-semibold transition", interval === iv ? "bg-brand text-brand-ink" : "text-ink-soft hover:text-ink")}
              scroll={false}
            >
              {iv === "month" ? P.monthly : P.yearly}
            </Link>
          ))}
        </nav>
      </div>

      <ul className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          const L = plan.limits;
          const current = user.plan === id;
          const price = interval === "year" ? plan.priceYearly : plan.priceMonthly;
          const amount = locale === "tr" ? price.try : price.usd;
          const saving = id !== "free" ? Math.round((1 - plan.priceYearly.try / (plan.priceMonthly.try * 12)) * 100) : 0;
          const feats: { text: string; soon?: boolean }[] = [
            { text: L.maxCefrLevel === "a1" ? P.features.levelsA1 : P.features.levelsAll },
            { text: P.features.review },
            { text: fmt(P.features.ai, { n: L.aiMessagesPerDay }) },
            { text: fmt(P.features.sims, { n: L.simulationsPerDay }) },
            { text: fmt(P.features.writing, { n: L.writingFeedbackPerDay }) },
            ...(L.advancedAnalytics ? [{ text: P.features.analytics }] : []),
            // Needs operator credentials (ElevenLabs / Azure Speech): marked until configured.
            ...(L.premiumTts ? [{ text: P.features.premiumTts, soon: !features.premiumTts() }] : []),
            ...(L.advancedPronunciation ? [{ text: P.features.phoneme, soon: !features.pronunciationAssessment() }] : []),
          ];
          const paid = id !== "free";
          const buyable = paid && canBuy[id as PaidPlan][interval];
          return (
            <li key={id}>
              <Card
                className={cn("flex h-full flex-col p-5", id === "plus" && "ring-2 ring-turquoise-300", id === "ultimate" && "ring-2 ring-lavender-300")}
                data-testid={`plan-${id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xl font-extrabold">
                    {id === "ultimate" && <Sparkles size={18} className="text-lavender-500" aria-hidden />}
                    {P.names[id]}
                  </h3>
                  {current && <Badge tone="leaf">{P.currentBadge}</Badge>}
                </div>
                <p className="mt-1 text-sm text-ink-soft">{P.taglines[id]}</p>
                <p className="mt-4">
                  {paid ? (
                    <>
                      <span className="text-3xl font-extrabold">{money(amount, locale)}</span>
                      <span className="text-ink-soft"> {interval === "year" ? P.perYear : P.perMonth}</span>
                    </>
                  ) : (
                    <span className="text-3xl font-extrabold">{P.freePrice}</span>
                  )}
                </p>
                {paid && interval === "year" && saving > 0 && <p className="text-sm font-semibold text-leaf-700 dark:text-leaf-300">{fmt(P.yearlySave, { pct: saving })}</p>}
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {feats.map((f) => (
                    <li key={f.text} className={cn("flex gap-2", f.soon && "text-ink-soft")}>
                      {f.soon ? <Clock size={16} className="mt-0.5 shrink-0" aria-hidden /> : <Check size={16} className="mt-0.5 shrink-0 text-leaf-600" aria-hidden />}
                      <span>
                        {f.text}
                        {f.soon && <span className="ml-1 text-xs font-semibold uppercase tracking-wide">({P.features.soon})</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {paid && !current && (
                  <div className="mt-5">
                    {live ? (
                      billingOn && sub?.providerCustomerId ? (
                        <form action={openBillingPortalAction}>
                          <Button type="submit" variant="secondary" className="w-full">
                            {P.manage}
                          </Button>
                        </form>
                      ) : null
                    ) : (
                      <form action={startCheckoutAction}>
                        <input type="hidden" name="plan" value={id} />
                        <input type="hidden" name="interval" value={interval} />
                        <Button type="submit" variant={id === "ultimate" ? "dark" : "primary"} className="w-full" disabled={!buyable} aria-describedby={!buyable ? "billing-note" : undefined}>
                          {buyable ? fmt(P.upgrade, { plan: P.names[id] }) : P.unavailable}
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      {billingOn && <p className="mt-3 text-sm text-ink-soft">{P.note}</p>}

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title={P.promiseTitle} />
          <ul className="space-y-2 text-sm">
            {P.promise.map((line) => (
              <li key={line} className="flex gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-leaf-600" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="scroll-mt-24 p-5" id="tutors" data-testid="tutor-addon">
          <div className="mb-2 flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <UserRound size={18} aria-hidden /> {P.tutors.title}
            </h2>
            <Badge tone="peach">{P.tutors.badge}</Badge>
          </div>
          <p className="text-sm text-ink-soft">{P.tutors.body}</p>
          {waitlist ? (
            <div className="mt-4 space-y-3">
              <p className="font-semibold" data-testid="waitlist-joined">
                {fmt(P.tutors.joined, { lang: isLang(waitlist.language) ? LANGUAGES[waitlist.language].name[locale] : waitlist.language })}
              </p>
              <form action={leaveTutorWaitlistAction}>
                <Button type="submit" variant="ghost" size="sm">
                  {P.tutors.leave}
                </Button>
              </form>
            </div>
          ) : (
            <form action={joinTutorWaitlistAction} className="mt-4 space-y-3">
              <div>
                <Label htmlFor="wl-language">{P.tutors.language}</Label>
                <Select id="wl-language" name="language" defaultValue={activeLang}>
                  {LANGS.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGES[l].name[locale]}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="wl-goal">{P.tutors.goal}</Label>
                <Textarea id="wl-goal" name="goal" rows={2} maxLength={300} />
              </div>
              <Button type="submit" variant="soft">
                {P.tutors.join}
              </Button>
            </form>
          )}
        </Card>
      </section>
    </div>
  );
}
