import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, Brain, HeartHandshake, Languages, Mic, Sparkles, Wrench } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { getCurrentUser } from "@/server/current-user";
import { hasAnyAccount } from "@/server/services/accounts";
import { features as config } from "@/lib/env";
import { LANGUAGES } from "@/content/languages";
import { allCoverage } from "@/content/coverage";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/ui/logo";
import { Mascot } from "@/components/ui/mascot";
import { IconTile } from "@/components/ui/skill";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { LocaleSwitch } from "@/components/app/locale-switch";
import { fmt } from "@/lib/utils";
import type { Tone } from "@/components/ui/tone";

export default async function Landing({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const user = await getCurrentUser();
  if (user?.settings.onboardedAt) redirect("/home");
  // A personal installation has no shop window: straight to the app.
  if (config.personal()) redirect(user ? "/onboarding" : (await hasAnyAccount()) ? "/login" : "/register");
  const { locale, t } = await getI18n();
  const L = t.landing;
  const coverage = allCoverage();
  const features: { key: keyof typeof L.features; icon: typeof Brain; tone: Tone }[] = [
    { key: "adaptive", icon: Brain, tone: "turquoise" },
    { key: "mistakes", icon: Wrench, tone: "coral" },
    { key: "speaking", icon: Mic, tone: "sky" },
    { key: "tutor", icon: Sparkles, tone: "lavender" },
    { key: "turkish", icon: Languages, tone: "sun" },
    { key: "honest", icon: HeartHandshake, tone: "mint" },
  ];

  return (
    <div className="hero-mesh min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <LocaleSwitch locale={locale} />
          <ThemeToggle />
          <ButtonLink href={user ? "/onboarding" : "/login"} variant="ghost" size="sm" className="hidden sm:inline-flex">
            {user ? t.common.continue : t.common.signIn}
          </ButtonLink>
        </div>
      </header>

      <main id="main">
        {deleted === "1" && (
          <p role="status" className="mx-auto mb-2 max-w-6xl px-5">
            <span className="block rounded-xl bg-leaf-100 px-4 py-3 font-semibold text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200">{t.landing.accountDeleted}</span>
          </p>
        )}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 md:grid-cols-[1.15fr_0.85fr] md:pt-16">
          <div className="animate-fade-up">
            <Badge tone="turquoise" className="mb-5 px-3 py-1 text-sm">
              <Sparkles size={14} aria-hidden /> {L.eyebrow}
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              <span className="text-gradient">{L.title}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">{L.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={user ? "/onboarding" : "/register"} size="lg">
                {L.ctaStart}
              </ButtonLink>
              {!user && (
                <ButtonLink href="/login" variant="secondary" size="lg">
                  {L.ctaLogin}
                </ButtonLink>
              )}
            </div>
          </div>
          <div className="relative mx-auto hidden md:block" aria-hidden>
            <div className="surface-card relative rotate-2 p-6 shadow-lift">
              <div className="flex items-center gap-3">
                <Mascot mood="happy" size={64} />
                <div>
                  <p className="font-display text-lg font-bold">She works in a bank.</p>
                  <p className="text-sm text-ink-soft">O bir bankada çalışıyor.</p>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-leaf-50 p-3 text-sm text-leaf-700 dark:bg-leaf-400/12 dark:text-leaf-300">
                ✓ he/she/it → works (-s)
              </div>
            </div>
            <div className="surface-card absolute -bottom-10 -left-10 -rotate-3 p-4 shadow-lift">
              <p className="text-sm font-semibold">🔥 7 · ⚡ 30 XP</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12" aria-labelledby="langs">
          <h2 id="langs" className="text-2xl font-extrabold sm:text-3xl">{L.languagesTitle}</h2>
          <p className="mt-2 max-w-3xl text-ink-soft">{L.languagesNote}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {coverage.map((c) => {
              const cfg = LANGUAGES[c.lang];
              return (
                <li key={c.lang} className="surface-card flex items-center gap-3 p-4">
                  <span className="text-3xl" aria-hidden>
                    {cfg.flag}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold">
                      {cfg.name[locale]} <span className="font-normal text-ink-soft" lang={c.lang} dir={cfg.dir}>· {cfg.native}</span>
                    </p>
                    <p className="text-sm text-ink-soft">
                      {c.label} · {fmt(t.learn.lessons, { n: c.lessons })}
                    </p>
                    <Badge tone={cfg.status === "flagship" ? "turquoise" : "sun"} className="mt-1">
                      {cfg.status === "flagship" ? L.statusFlagship : L.statusEarly}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12" aria-labelledby="features">
          <h2 id="features" className="text-2xl font-extrabold sm:text-3xl">{L.featuresTitle}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.key} className="surface-card p-5">
                <IconTile icon={f.icon} tone={f.tone} />
                <h3 className="mt-3 text-lg font-bold">{L.features[f.key].title}</h3>
                <p className="mt-1 text-ink-soft">{L.features[f.key].body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12">
          <div className="surface-card flex flex-col gap-4 p-6 sm:flex-row sm:items-start">
            <IconTile icon={BadgeCheck} tone="leaf" size="lg" />
            <div>
              <h2 className="text-xl font-extrabold">{L.honestyTitle}</h2>
              <p className="mt-2 text-ink-soft">{L.honestyBody}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-10 text-sm text-ink-soft">
        <span>© {new Date().getFullYear()} Parla · {L.footer}</span>
        <Link href="/privacy" className="font-semibold hover:text-ink">
          {L.privacy}
        </Link>
      </footer>
    </div>
  );
}
