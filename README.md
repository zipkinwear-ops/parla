# Parla — AI-assisted language learning

Parla is a mobile-first web app for learning languages, built for Turkish speakers first. English is the flagship course, running from Pre-A1 to C2. Spanish, German and French run up to early A2. Arabic, Russian and Mandarin have A1 starter courses.

> **Status: working prototype, not production-ready.** See [STATUS.md](STATUS.md) for what works, what is unfinished, and which integrations need credentials.

## What is in it

| Area | What it does |
| --- | --- |
| **Core loop** | Sign-up and onboarding, then a skippable placement test. The CEFR path runs from Pre-A1 to C2. The lesson player has 7 exercise types, 5 of them graded (choice, build, type, match, speak), and the server re-grades every answer. Each lesson ends with a session summary, and progress is saved. |
| **Memory** | FSRS spaced repetition for vocabulary. Every mistake is tracked with an error tag and becomes a drill card and a targeted practice session. |
| **Learner model** | Elo-style skill estimates per skill and tag. Weak spots appear on the home screen. |
| **AI Language Twin** | Free conversation and 20 role-play simulations, using Claude on the server. Structured corrections with Turkish explanations, a translation toggle and an examiner evaluation at the end of each session. 10 personas and 4 correction intensities. |
| **Streaming voice tutor** | Hands-free conversation with the tutor. Your speech is recognised by the browser. The reply streams from the server and is spoken sentence by sentence while it is still being written, with the premium voice or a device voice. An "Interrupt" button cuts the tutor off. It takes turns; it is not full-duplex. |
| **Writing academy** | Prompts with rubric-based AI feedback: 4 scores, a checklist, corrections and an improved version. |
| **Speaking lab** | Minimal pairs and sentences. By default, the browser's speech recognition checks how intelligible you are. On Ultimate AI, with Azure AI Speech configured and a separate consent, a short clip gets accuracy, fluency and completeness scores, down to individual words and sounds. The clip is not stored. |
| **Premium voice** | ElevenLabs text-to-speech through a server endpoint (Ultimate AI). If it is unavailable, the device voice is used. |
| **Library** | Graded readings (read-aloud and a glossary) and listening dialogues (with an optional transcript). Comprehension questions are graded on the server and update the reading and listening skill estimates. |
| **Academies** | Conversation, travel, business, academic and grammar tracks. Each is curated per language from units, simulations, writing prompts and library items, and shows your real progress. |
| **Community** | Opt-in posts, questions and correction requests per language. Replies can suggest a correction. Reporting, blocking and automatic hiding after enough reports, plus a moderator queue. Links and contact details are blocked. |
| **Notifications** | In-app notifications for achievements, plan changes, password changes, community replies and moderation. |
| **Gamification** | XP with a daily cap per source, levels, streaks with freezes, missions and 23 achievements. All of it comes from real activity. |
| **Progress** | 14-day XP chart (also as a table), activity statistics, progress per CEFR level, achievements and weak spots. |
| **Plans** | Free, Plus and Ultimate AI. Payment uses Stripe Checkout, the Billing Portal and a signed webhook. There is a waitlist for a human-tutor add-on. |
| **Accounts and privacy (GDPR/KVKK)** | Email verification and password reset. Granular consents with an audit trail, a JSON export of your data, and account deletion (a paid subscription is cancelled first). "Sign out everywhere". |
| **UI** | Turkish (default) and English interface, light and dark mode, RTL for Arabic, an on-screen keyboard for non-Latin scripts, and an installable web app manifest. |

## Quick start

```bash
npm install
cp .env.example .env.local     # optional — the app runs without any keys
npm run dev                    # http://localhost:3000
```

Without `DATABASE_URL`, the app uses an embedded PostgreSQL (PGlite) stored in `./.data/pglite`. It migrates itself automatically, so development needs no database server.

Without keys, each external feature says plainly that it is not connected. Its buttons are disabled with an explanation, and nothing is faked. This covers:

- Anthropic (AI tutor, simulations, writing feedback)
- Stripe (payments)
- SMTP (email)
- ElevenLabs (premium voice)
- Azure AI Speech (pronunciation scoring)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (flat config, `eslint-config-next`) |
| `npm test` | Vitest: unit tests and integration tests against a real in-memory PostgreSQL (PGlite) |
| `npm run test:e2e` | Two Playwright journeys against `next start` (see below). Needs an existing build (`npm run build`) |
| `npm run db:generate` | Generate a SQL migration from `src/db/schema.ts` (drizzle-kit) |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` (or the local PGlite) |
| `npm run user:role -- <email> <learner\|moderator\|admin>` | Give a user a role, for example a community moderator |
| `npm run check` | typecheck + lint + unit/integration tests |

### End-to-end tests

`e2e/run.mjs` starts the production server three times, each on a fresh database. With `E2E_DATABASE_URL` set to a PostgreSQL server, each phase gets its own new database there, migrated by `scripts/migrate.ts`, instead of embedded PGlite.

**Phase 1: core journey, no keys.** It covers:

- registration and onboarding;
- a full lesson, the progress it saves, and the notification it creates;
- the honest "not connected" states for the tutor, payments, email and the speech providers (the speech endpoints refuse requests);
- a library reading;
- academies;
- the community: joining, posting, the rules, a correction reply, deleting;
- dark mode and mobile;
- sign-out and sign-in;
- settings, data export and account deletion.

**Phase 2: providers replaced by local test doubles.** Requests go to:

- a double of the Anthropic Messages API (`e2e/mock-anthropic.mjs`, via `ANTHROPIC_BASE_URL`);
- an SMTP double (`e2e/mock-smtp.mjs`);
- dummy ElevenLabs and Azure endpoints that must never be reached.

The rate limiter uses the database store in this phase. The phase checks:

- email verification and password reset by email;
- the consent gate, chat corrections, and simulation objectives and evaluation;
- writing feedback and the speaking lab;
- the streaming voice tutor, with browser speech replaced by a scripted double: replies are spoken sentence by sentence, interrupting stops the speech, and the stream delivers text before the turn completes (it is not buffered);
- that the free plan is refused before any speech-provider call;
- the exact requests sent to Anthropic: model, structured-output format, prompt caching, refusal fallback, an opaque user id, and **no name or email in any request**.

**Phase 3: the default free personal installation** (phone-sized screen): the first account owns it, no paid feature is shown or reachable, every level is open, and sign-up closes after the first account. Phases 1 and 2 run as a public installation (`PUBLIC_SIGNUP=true`).

The doubles exist only in the test harness; the app never imports them. Screenshots are written to `e2e/artifacts/`.

The ElevenLabs and Azure clients are also tested in `tests/integration/speech-providers.test.ts`, against local HTTP doubles that check the exact request (URL, headers, body, the decoded assessment parameters) and both documented Azure result shapes.

## Architecture

```
src/
  app/                 Next.js App Router (route groups: marketing, auth, app shell, focus mode)
    api/account/export   GDPR/KVKK data export (JSON download)
    api/auth/verify      email verification link
    api/billing/webhook  Stripe webhook (signature-verified)
    api/speech/tts       premium voice endpoint (ElevenLabs; plan, quota and cache on the server)
    api/speech/assess    pronunciation scoring (Azure; plan, two consents, size and quota limits)
    api/tutor/stream     spoken tutor turn, streamed as newline-delimited JSON (all checks before the stream opens)
    manifest.ts          web app manifest
  components/          UI (design system in components/ui, feature components per area)
  content/             Course content as typed data: 7 courses, grammar, readings, scenarios, academies, error tags
  db/                  Drizzle schema + client (PostgreSQL or embedded PGlite)
  i18n/                tr/en dictionaries (en.ts defines the shape; tr.ts must match)
  lib/
    ai/                Claude client (server-only), prompts, Zod output schemas, sanitizers
    auth/              scrypt passwords, DB-backed sessions (only a SHA-256 of the token is stored)
    billing/           plan limits, Stripe helpers
    email/             SMTP transport (nodemailer), dev-only outbox transport, templates
    learning/          answer checking, FSRS, learner model, gamification, exercises, placement
    speech/            ElevenLabs and Azure clients (server-only), WAV encoding/validation (shared)
    notifications.ts   notification kinds and rendering
    rate-limit.ts      PostgreSQL or memory store
  server/
    actions/           Server Actions (zod-validated, rate-limited)
    services/          domain logic, used by actions and tested directly
drizzle/               SQL migrations (0000–0005)
scripts/               migrate, set-role
e2e/                   Playwright journeys + Anthropic and SMTP test doubles
tests/                 Vitest unit + integration tests (incl. HTTP doubles for speech providers)
```

### Key decisions

- **Secrets stay on the server.** API keys are read only in server-only modules (`import "server-only"`). The client only ever receives booleans such as `aiConfigured` or `premiumVoice`. AI calls run in Server Actions, and speech calls go through our own API routes.
- **The plan is checked before any provider call.** Speech endpoints check configuration, then plan, then consent, then size, then quota, and only then call the provider. The E2E suite points the provider URLs at a closed port to prove that refused requests never leave the server.
- **AI output is structured and validated.** Every model call uses structured outputs with a Zod schema. Results are then sanitized: scores are clamped, error tags are normalized to the language's list, and list lengths are capped. Refusals, truncation and rate limits each map to a distinct, user-visible error.
- **The model is injected.** The tutor and writing services take a model interface, so tests drive them with scripted models. Production always uses Claude.
- **Data minimisation.** Prompts never include the learner's name or email, and the provider `user_id` is an opaque hash. Voice audio is never stored. Cloud pronunciation scoring needs its own consent and sends one short clip per attempt; only the scores are saved.
- **Streamed replies are spoken before they are complete.** A spoken turn uses a schema with `reply` first. The server pulls the growing reply out of the partial JSON (`lib/ai/stream-json.ts`), and the browser splits it into sentences (`lib/speech/sentences.ts`) and speaks each one as soon as it ends. If the model refuses or fails mid-stream, nothing is stored and the partial reply is removed.
- **One `noteMistake` path.** Mistakes from lessons, the tutor, simulations, writing and pronunciation (including phoneme-level results) all feed one mistake and drill-card model, which drives review and practice.
- **Daily XP caps per source**, so farming one activity cannot dominate progress.
- **Honest degradation.** Every external feature has a visible "not connected" state, and failures fall back to the device or browser feature (device voice, browser speech recognition) with a message.

## Further documentation

- [STATUS.md](STATUS.md): implementation status, test results, known gaps, next milestone, development checklist
- [docs/KURULUM.md](docs/KURULUM.md): personal use, in Turkish: hosting on Vercel + Neon and installing the app on a phone
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): production setup, integration activation and operational checklist
- [docs/COMPETITIVE_ANALYSIS.md](docs/COMPETITIVE_ANALYSIS.md): competitor comparison matrix and product positioning
