# Project status

_Last updated: 2026-12-16._

**Summary.** The core learning journey works end to end: sign up, placement, lessons, saved progress, review and practice. The AI tutor, writing feedback, payments, email, premium voice and phoneme-level pronunciation scoring are all implemented. None of these has been checked against a live provider: each one needs operator credentials, and without them the app shows an honest "not connected" state. Several features work without any keys: community, notifications, academies and the installable web app. The streaming voice tutor needs only the Anthropic key. By default the app is a **free personal installation**: the first account owns it and sign-up then closes; the owner has every feature with no plan and no usage limit; paid services stay hidden until their key is set (`PUBLIC_SIGNUP=true` restores the public, billed product). [docs/KURULUM.md](docs/KURULUM.md) is the Turkish guide for hosting it on Vercel + Neon and installing it on an iPhone. **This is not production-ready.** See [Operational readiness](#operational-readiness).

## Verification (latest run)

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npm run typecheck` | ✅ clean |
| Lint | `npm run lint` | ✅ clean (0 errors, 0 warnings) |
| Unit + integration tests | `npm test` | ✅ 183 tests in 20 files passed |
| Production build | `npm run build` | ✅ 31 pages, 6 API routes and the web app manifest |
| E2E, phase 1 (no keys) | `npm run test:e2e` | ✅ core journey passed (22 steps), no server rendering errors |
| E2E, phase 2 (test doubles, DB rate-limit store) | `npm run test:e2e` | ✅ AI, streaming voice, email and speech plan-gating journey passed (14 steps), no server rendering errors |
| E2E, phase 3 (default free personal installation, phone-sized screen) | `npm run test:e2e` | ✅ first account owns it, no AI step, no paid feature shown or reachable, every level open, sign-up closed afterwards, sign-out from Settings (5 steps) |
| E2E on a real PostgreSQL server | `E2E_DATABASE_URL=… npm run test:e2e` | ✅ all three phases passed on PostgreSQL 16 (local server), each on a fresh database migrated by `scripts/migrate.ts`. This run predates the free personal mode; that mode changed no database code. |
| Migrations | `npm run db:migrate` (run twice) | ✅ 6 migrations applied; re-running is a no-op; `drizzle-kit generate` reports no schema changes |

The integration tests run against a real PostgreSQL engine (PGlite, in memory). The full E2E suite has also run against a PostgreSQL 16 server through the `pg` driver that deployments use. It has **not** been run against a managed PostgreSQL service (e.g. Neon) or on Vercel.

No real request has been made to Anthropic, Stripe, an SMTP provider, ElevenLabs or Azure, because there were no credentials. Each one is tested against a local stand-in instead:

| Integration | How it is tested |
| --- | --- |
| Anthropic | The real SDK, pointed at a local double of the Messages API, including its streaming (server-sent events) format |
| Stripe | Locally signed webhook payloads |
| Email | Real SMTP to a local SMTP double |
| ElevenLabs and Azure | Local HTTP doubles that assert the exact request shape |

## What works

| Area | Status | Notes |
| --- | --- | --- |
| Accounts | ✅ | scrypt passwords. DB sessions store only a SHA-256 of the token. Rate-limited login and registration. "Sign out everywhere". |
| Email verification + password reset | ✅ once SMTP is set | Single-use, hashed, expiring tokens. A reset signs out every session. Without SMTP the UI says email isn't connected. A development-only "outbox" transport writes emails to files. |
| Onboarding + placement | ✅ | Goal, language, variant, daily goal and consents. The placement test is adaptive and skippable. Its answer key stays on the server, and the result is capped at the course's highest level. |
| Lessons | ✅ | 7 exercise types, typo tolerance and an on-screen keyboard for non-Latin scripts. The server re-grades every answer and saves progress. |
| Review (FSRS) + practice | ✅ | Due-card sessions and drills built from mistake tags. |
| Learner model | ✅ | Elo-style estimates per skill. Weak spots appear on the home screen and the progress page. |
| Gamification | ✅ | XP with daily caps per source, levels, streak and freezes, daily missions and 23 achievements. All of it comes from stored activity. |
| Notifications | ✅ in-app | A bell with an unread count. Sent for achievements, plan changes, password changes, community replies and moderation. Text is rendered in the current UI language, and links are relative only. Kept 180 days, at most 200 per user. No email or push notifications. |
| AI tutor ("Language Twin") | ✅ once a key is set | Free chat and 20 simulations. Structured corrections with Turkish explanations, 10 personas, 4 intensities, an examiner evaluation, daily plan quotas and explicit AI consent. |
| Streaming voice tutor | ✅ once a key is set | Hands-free mode in the tutor. The browser recognises the learner's speech; the reply streams from the server (`/api/tutor/stream`) and is shown and spoken sentence by sentence while it is still being generated. It uses the premium voice when available, otherwise a device voice. An "Interrupt" button cuts the tutor off and starts listening. The same checks, quota, corrections and XP apply as for typed messages. It takes turns (half-duplex): there is no full-duplex audio streaming, and recognition is the browser's own. |
| Writing academy | ✅ once a key is set | 7 English prompts with rubric feedback: 4 scores, a checklist, corrections, an improved version and next steps. |
| Speaking lab | ✅ browser; ✅ Azure once configured | By default, browser speech recognition checks whether the learner was understood. On Ultimate AI, with Azure AI Speech configured and a **separate consent**, a clip of up to 15 s is scored for accuracy, fluency and completeness, plus per-word and per-phoneme results. Audio is never stored. If Azure fails, the lab falls back to the browser check. |
| Premium voice | ✅ once configured | ElevenLabs text-to-speech through the server endpoint `/api/speech/tts`, on Ultimate AI only. Per-minute and daily limits per user, and a short-lived in-memory cache. If it fails, the device voice is used. Multi-voice library dialogues still use device voices. |
| Library | ✅ | English has 10 readings and 8 listening pieces. Spanish, German and French have 2 readings each; the other languages have 1. Every other language has 1 listening piece. Questions are graded on the server. |
| Academies | ✅ | 5 tracks: conversation, travel, business, academic (with an honest IELTS/TOEFL note) and grammar. Each is curated per language from units, simulations, writing, library items and grammar, and shows real progress and plan locks. |
| Community | ✅ | Opt-in, with its own consent and rules. Posts, questions and correction requests, per language. Replies can suggest a correction. Links and contact details are blocked, and a verified email is required when email is configured. Reporting counts each person once; an item is hidden automatically at 3 reports. Blocking, deleting, and a moderator queue to restore or remove. Rate limited. |
| Progress | ✅ | 14-day XP chart (also as a table), activity statistics, progress per CEFR level, achievements and weak spots. |
| Plans + billing | ✅ once Stripe is set | Stripe Checkout, the Billing Portal and a signature-verified webhook that is idempotent and safe when events arrive out of order. Plan limits are enforced on the server. Plan features that need operator credentials show "not connected yet" until they are configured. |
| Human tutor add-on | 🟡 waitlist only | Learners can join or leave a waitlist. The marketplace is not built. |
| Settings + privacy | ✅ | Profile and AI twin. Consents with an audit trail: AI, microphone, cloud pronunciation scoring, analytics and marketing. JSON data export. Account deletion with a password check; a paid subscription is cancelled first. |
| Security headers + PWA | ✅ | CSP (no third-party origins), HSTS, nosniff, frame denial, Referrer-Policy, and a Permissions-Policy that allows the microphone on our own origin only. An installable web app manifest and icons. No offline mode. |
| Rate limiting | ✅ | A shared PostgreSQL store (atomic upsert, keys stored as SHA-256). It is the default when `DATABASE_URL` is set. A memory store is used for single-process development, and as a fallback if the database fails. |
| i18n / themes / a11y | ✅ | Turkish (default) and English UI, light and dark mode, RTL for Arabic, keyboard operable, `aria-live` feedback and a table alternative for the chart. |

### Course content (counted from the code)

| Language | Units | Lessons | Words | Grammar topics | Lessons per level |
| --- | --- | --- | --- | --- | --- |
| English (flagship) | 33 | 201 | 396 | 36 | Pre-A1 18 · A1 48 · A2 36 · B1 32 · B2 25 · C1 25 · C2 17 |
| Spanish | 7 | 41 | 74 | 6 | A1 29 · A2 12 |
| German | 6 | 36 | 66 | 6 | A1 24 · A2 12 |
| French | 6 | 36 | 64 | 6 | A1 24 · A2 12 |
| Arabic (RTL) | 4 | 21 | 52 | 3 | Pre-A1 (script) 8 · A1 13 |
| Russian | 5 | 26 | 63 | 3 | Pre-A1 (Cyrillic) 8 · A1 18 |
| Mandarin | 3 | 17 | 38 | 3 | Pre-A1 (pinyin/tones) 4 · A1 13 |

English covers every CEFR band, but C1 and C2 are still smaller than the lower levels. They have 4 C1 units and 3 C2 units (academic style, negotiation, concise style, collocations): a solid start, not a complete C1/C2 course. Spanish, German and French now reach early A2: the past tense and talking about plans, plus the dative in German. Arabic, Russian and Mandarin are A1 starter courses. All content is original and written for this project.

## Integrations that need credentials

| Integration | Env vars | What happens without them |
| --- | --- | --- |
| Anthropic (AI tutor, simulations, writing feedback) | `ANTHROPIC_API_KEY` (optional `AI_MODEL`) | AI screens say "not connected" and their buttons are disabled. |
| Stripe (paid plans) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*` | Upgrade buttons are disabled with an explanation, and the webhook returns 503. |
| Email (SMTP) | `SMTP_URL`, `EMAIL_FROM` | No verification emails and no reset form. The UI says email isn't connected. |
| ElevenLabs (premium voice) | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Device voices are used, and the plans page marks the feature "not connected yet". |
| Azure AI Speech (phoneme scoring) | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | Only the browser check is available. The lab and the plans page say so. |
| PostgreSQL (production DB) | `DATABASE_URL` | Embedded PGlite is used, which is for development only. On Vercel the build and the server stop with a clear message instead. |
| Installation mode | `OWNER_EMAILS`, `PUBLIC_SIGNUP` | A free personal installation: the first account owns it. |

How to activate each one: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

The ElevenLabs and Azure requests and responses follow each provider's public documentation. They have **not** been checked against live accounts. Azure documents two result layouts (scores at the top level, or nested under `PronunciationAssessment`), and the parser accepts both. Run the smoke tests in DEPLOYMENT.md before offering either feature.

## Not implemented (honest list)

- **Full-duplex voice** (both sides talking at once, automatic barge-in, server-side speech recognition). The streaming voice tutor takes turns: the browser recognises speech, and the learner cuts in with a button.
- **Human tutor marketplace** (profiles, booking, video, payouts). Waitlist only.
- **Email and push notifications.** Notifications are in-app only.
- **Public profiles, friends, leaderboards.** Not built; leaderboards were deliberately left out.
- **AI-generated content library** (the `generated_content` table). Not used yet.
- **Admin and content tools.** The only operator tool is the `npm run user:role` script for moderators.
- **Offline mode and native apps.** The web app is installable, but there is no service worker or offline review queue.
- **Two-voice premium dialogues.** Library dialogues use device voices.

## Known limitations and trade-offs

- **The CSP allows inline scripts** (`'unsafe-inline'`, no nonces). Next.js streams inline bootstrap scripts, and a nonce-based policy would force every page to render per request. The policy still blocks every third-party origin, plugins and framing.
- **Lesson payloads include answers in the browser,** so feedback is instant. The server re-grades every answer, so XP and progress cannot be forged this way. The placement test and library questions never send their answer key.
- **Browser speech recognition is done by the browser vendor.** In Chrome that means Google, and the privacy notice says so. Firefox has no recognition, and the UI says so.
- **Streaming voice latency has not been measured on real devices or against the live API.** The E2E test proves the reply arrives in pieces (not buffered) through the app, using a local double. Two things can still slow down the first spoken sentence. Thinking runs before any text. And spoken turns ask for `reply` first in the schema, but key order in the generated output is not a documented guarantee: if the reply comes after the corrections, speech starts later but still works. Proxies in front of the app must not buffer `/api/tutor/stream` (see DEPLOYMENT.md).
- **The voice cache is per process.** Each server instance keeps its own in-memory cache of at most 300 clips for up to 6 hours.
- **Plan prices are placeholders.** Confirm them against your Stripe Prices. Competitor price ranges in the docs are approximate and unverified.
- **Legal texts are drafts.** The privacy notice and terms need review by a lawyer. They name Microsoft Azure and ElevenLabs as processors for when those features are turned on.

## Operational readiness

Production readiness has **not** been claimed or reached. Before a launch:

1. Managed PostgreSQL with backups, plus `npm run db:migrate` in the deploy pipeline.
2. Live keys and live smoke tests for Anthropic, Stripe (including the webhook) and SMTP. Add ElevenLabs and Azure if those plans are sold.
3. Error monitoring and log shipping. The logs are already one JSON line per event.
4. Security review: a dependency audit, a penetration test, and a decision on a nonce-based CSP.
5. Legal review of the privacy notice and terms (KVKK/GDPR), plus data-processing agreements with Anthropic, Stripe, the email provider, Microsoft and ElevenLabs.
6. A load test of the AI and speech endpoints and their quotas.
7. Moderation staffing: appoint moderators with `npm run user:role` and agree response times for the report queue.

## Next milestone (proposed)

1. **Live integration checks** with real accounts for all five providers, with the results recorded in this file.
2. **Live latency measurement** of the streaming voice tutor (time to first spoken sentence) on real devices; then decide whether server-side speech recognition is worth adding.
3. **More content:** more English C1/C2; A2 for Arabic, Russian and Mandarin; B1 for Spanish, German and French; more listening.
4. **Offline review queue** (service worker) and email digests of notifications.
5. **Human tutor marketplace**, starting with tutor profiles and booking.

## Development checklist

- [x] Next.js 16 App Router, TypeScript strict, Tailwind v4
- [x] Drizzle schema and migrations; every user table cascades on account delete
- [x] Auth: scrypt, hashed session tokens, rate limits
- [x] i18n: tr/en dictionaries with an enforced identical shape
- [x] Design system: palette, light/dark, components, mascot
- [x] Content schemas validated with Zod; content tests check ids, references, CEFR order and answer ranges
- [x] Learning engine: answer checking, FSRS, Elo learner model, gamification
- [x] Core journey: onboarding → placement → lesson → summary → saved progress
- [x] Review, practice, mistake tracking shared by every activity
- [x] AI tutor, simulations, writing feedback (structured outputs, sanitized, quota, consent)
- [x] Speaking lab (browser speech; Azure phoneme scoring behind plan and consent)
- [x] Premium voice endpoint (ElevenLabs) with a fallback to device voices
- [x] Streaming voice tutor: streamed reply spoken sentence by sentence, interrupt button
- [x] Library (readings, listening, server-graded)
- [x] Progress, achievements, in-app notifications
- [x] Academies hub
- [x] Community with reporting, blocking, auto-hide and a moderator queue
- [x] Settings, GDPR/KVKK export and deletion, consent audit
- [x] Plans, Stripe checkout/portal/webhook, tutor waitlist
- [x] Email verification and password reset (SMTP)
- [x] CSP, HSTS, shared PostgreSQL rate limiter, PWA manifest
- [x] Unit + integration + E2E tests, lint, typecheck, build
- [ ] Live checks of all external integrations
- [ ] Full-duplex voice, tutor marketplace, offline mode
- [ ] Monitoring, legal review, production deployment
