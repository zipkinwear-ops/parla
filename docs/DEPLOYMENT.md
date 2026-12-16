# Deployment and operations

This guide turns the prototype into a running service. Following it does **not** by itself make the app production-ready: work through the checklist at the end and the open items in [STATUS.md](../STATUS.md).

All integrations are optional. Each one stays in an honest "not connected" state until its variables are set; `.env.example` lists every variable.

## 1. Runtime

- Use Node.js 22 or newer. Build with `npm ci && npm run build`, then run with `npm start`, which starts the Next.js server on port 3000 by default.
- Put a TLS-terminating proxy or platform in front. Session cookies are `Secure` when `NODE_ENV=production`.
- Set `APP_URL` to the public origin, e.g. `https://app.example.com`. Stripe return URLs and the links in emails use it.

### 1a. Personal use on Vercel + Neon

- `vercel.json` runs `npm run db:migrate && npm run build` and pins functions to Frankfurt (`fra1`). Create the Neon database in the same region.
- Connect Neon from the project's Storage tab. The integration sets `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`, which the migration script prefers). Without a database, the build stops with "DATABASE_URL is not set" instead of falling back to the embedded database, which cannot persist on Vercel.
- `APP_URL` falls back to `https://$VERCEL_PROJECT_PRODUCTION_URL`.
- By default the installation is personal and free: the first account owns it and sign-up closes (`OWNER_EMAILS` names the owners instead); owners have no plan and no usage limit; AI, cloud pronunciation and plans stay hidden until configured. `PUBLIC_SIGNUP=true` is the public, billed product.
- The streaming tutor route uses `after()` so the platform keeps the function alive until a turn whose browser disconnected has been stored.
- Step-by-step guide in Turkish, including installing the app on a phone: [KURULUM.md](KURULUM.md). None of this has been run on a live Vercel or Neon account yet.

## 2. Database

- Use a managed PostgreSQL (15 or newer) and set `DATABASE_URL`.
- Run `npm run db:migrate` before every release. It is idempotent and skips migrations that are already applied. There are six migrations (`drizzle/0000`–`0005`).
- `AUTO_MIGRATE=true` migrates on first connection instead. With several instances, the explicit step is safer.
- To change the schema, edit `src/db/schema.ts`, run `npm run db:generate`, review the SQL in `drizzle/` and commit it.
- **Backups:** enable point-in-time recovery. Every user-owned table cascades on account deletion. Backups still hold deleted users' data until they expire, so state that retention period in the privacy notice.
- `DB_POOL_MAX` (default 10) sets connections per instance.

Without `DATABASE_URL`, the app falls back to embedded PGlite in `PGLITE_DIR`. PGlite is single-process and **not for production**.

## 3. AI (Anthropic)

1. Create an API key in the Anthropic Console and set `ANTHROPIC_API_KEY`. Only server code reads it (`src/lib/ai/client.ts`, which is `server-only`).
2. Optional settings:
   - `AI_MODEL` (default `claude-opus-5-5`)
   - `AI_FREE_DAILY_MESSAGES`: the free plan's daily tutor messages
3. Requests use:
   - structured outputs validated with Zod
   - prompt caching
   - an opaque per-user hash as `metadata.user_id`
   - a server-side fallback model on safety refusals (`AI_REFUSAL_FALLBACK=off` disables it)
4. Learners must give AI consent in the app before any message is sent. Names and emails are never included in prompts.
5. Before launch, put a data-processing agreement in place and check the provider's data-retention terms. Then run a live smoke test: one free chat, one simulation with its evaluation, one writing submission, and one voice-mode exchange in the tutor (see 3a).

### 3a. Streaming voice tutor

- Spoken turns go to `POST /api/tutor/stream`. Every check runs before the stream opens: sign-in, same origin, AI configuration, consent, conversation ownership, the daily message quota, and the per-learner rate limit it shares with typed messages.
- The response is newline-delimited JSON (`application/x-ndjson`): reply text as it is generated, then the stored turn. It is sent with `Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`, so neither Next.js compression nor nginx buffers it. **Any other proxy or CDN in front of the app must not buffer this route either**, or replies arrive all at once and the voice mode loses its head start.
- If the browser disconnects mid-reply, the server still finishes and stores the turn (registered with `after()`, so serverless hosts keep the function alive for it).
- If the model refuses or the output is invalid, nothing is stored; the client removes the partial reply and shows the error.
- Logs: `ai.call` with `stream: true` records `firstFieldMs` (time until the first reply text) and `totalMs`. Watch these to see the latency learners get. `tutor.stream_failed` records unexpected errors.
- Smoke test: in Chrome, start voice mode in a free chat and say a sentence. Check that the reply starts being read before the bubble is complete, and that "Interrupt" stops the voice and starts listening.

## 4. Payments (Stripe)

1. In Stripe, create two Products, Plus and Ultimate AI, each with a monthly and a yearly recurring Price.
2. Set these variables. An option whose Price is missing shows as unavailable.
   - `STRIPE_SECRET_KEY`
   - `STRIPE_PRICE_PLUS_MONTHLY` and `STRIPE_PRICE_PLUS_YEARLY`
   - `STRIPE_PRICE_ULTIMATE_MONTHLY` and `STRIPE_PRICE_ULTIMATE_YEARLY`
3. Add a webhook endpoint at `https://<APP_URL>/api/billing/webhook`, with these events:
   - `checkout.session.completed`
   - `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`
   - `customer.subscription.paused` and `customer.subscription.resumed`

   Put its signing secret in `STRIPE_WEBHOOK_SECRET`. Unsigned or tampered requests get a 400. Processing errors get a 500, so Stripe retries them.
4. Set up the **Customer Portal** in the Stripe dashboard (plan switching, cancellation, payment methods). The "Manage subscription" button opens it.
5. Test with test-mode keys:
   1. Run `stripe listen --forward-to localhost:3000/api/billing/webhook`.
   2. Check out with a test card.
   3. Confirm that the plan on `/plans` changes after the webhook arrives. The learner also gets an in-app notification.
6. Account deletion first cancels a live subscription through the API. If that call fails, the deletion is refused, so a deleted user is never charged again.
7. The `/plans` page shows the list prices in `src/lib/billing/plans.ts`. Make sure they match your Stripe Prices.

## 5. Email (verification and password reset)

1. Choose a transactional email provider with SMTP access. Set:
   - `SMTP_URL`, e.g. `smtps://user:password@smtp.example.com:465`
   - `EMAIL_FROM`, e.g. `"Parla <no-reply@example.com>"`
2. Set up SPF, DKIM and DMARC for the sending domain, or the emails will land in spam.
3. What the app sends:
   - **Verification link:** valid 24 hours, sent at sign-up and on request.
   - **Password reset link:** valid 1 hour. A reset signs out every session.

   Tokens are single-use, and only their SHA-256 hash is stored. The reset request never reveals whether an address has an account.
4. When email is configured, the community requires a verified email before posting.
5. `EMAIL_TRANSPORT=outbox` writes emails as JSON files to `EMAIL_OUTBOX_DIR` instead of sending them. It is for development only and is refused when `NODE_ENV=production`.
6. Without SMTP, the UI says email isn't connected. The reset form is hidden, and the community does not require a verified email.
7. Smoke test: register with a real inbox, click the link, then request a reset and use it. Watch the logs for `email.send_failed`.

## 6. Speech providers (Ultimate AI)

Both speech integrations call the provider **from the server only**, through `/api/speech/tts` and `/api/speech/assess`. Before any provider call, each request is checked in this order:

1. sign-in
2. configuration
3. plan
4. consent (pronunciation only)
5. size
6. per-user quota

> **Verification status:** the request and response shapes follow the providers' public documentation, and they are tested against local HTTP doubles (`tests/integration/speech-providers.test.ts`). They have **not** been run against live accounts. Do the smoke tests below before selling these features.

### 6a. Premium voice: ElevenLabs text-to-speech

1. Create an API key in ElevenLabs and pick a voice from your voice library.
2. Set:
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID`
3. Optional settings:
   - `ELEVENLABS_VOICE_ID_<LANG>`: a voice per course language (`EN`, `ES`, `AR`, `DE`, `FR`, `RU`, `ZH`)
   - `ELEVENLABS_MODEL_ID` (default `eleven_multilingual_v2`)
   - `ELEVENLABS_DAILY_REQUESTS`: the per-user daily cap (default 300)
4. The request sent is `POST /v1/text-to-speech/{voice_id}?output_format=mp3_44100_128`, with an `xi-api-key` header and a `{ text, model_id }` body.
5. Limits:
   - each request is at most 300 characters;
   - 40 requests per minute and the daily cap above, per user;
   - identical clips are served from an in-memory cache (300 clips, 6 hours, per process).
6. Only text is sent to ElevenLabs; no learner data is. Any failure falls back to the device voice, and `tts.upstream_failed` is logged.
7. Smoke test, signed in as an Ultimate AI user:
   - play a lesson sentence and check that `/api/speech/tts` returns `audio/mpeg`;
   - repeat it and check that the response has `x-tts-cache: hit`;
   - as a Free user, check that the request returns 403.
8. Keep an eye on character usage in the ElevenLabs dashboard. Lower the daily cap if needed.

### 6b. Pronunciation scoring: Azure AI Speech pronunciation assessment

1. Create a Speech resource in Azure. Choose a region whose data residency fits your privacy notice; for the EU, for example, `westeurope`.
2. Set:
   - `AZURE_SPEECH_KEY`
   - `AZURE_SPEECH_REGION` (lowercase, e.g. `westeurope`), or `AZURE_SPEECH_ENDPOINT` for a custom endpoint
3. Optional: `AZURE_SPEECH_DAILY_REQUESTS`, the per-user daily cap (default 200).
4. The request sent is the short-audio REST call: `POST https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=xx-XX&format=detailed`.
   - It carries an `Ocp-Apim-Subscription-Key` header and a `Pronunciation-Assessment` header: base64 JSON for `HundredMark`, `Phoneme` granularity, `Comprehensive` and miscue detection.
   - The body is a 16 kHz mono 16-bit WAV.
   - The parser accepts both documented result layouts: flat scores, or scores nested under `PronunciationAssessment`.
5. Limits: each clip is 0.3–15 seconds. Each user gets 20 requests per minute plus the daily cap above.
6. Privacy:
   - Learners need the microphone consent **and** a separate cloud-scoring consent. The settings toggle appears only when Azure is configured.
   - One clip is sent per attempt and never stored. Only the scores and per-word results are saved, and they appear in the data export.
7. If Azure fails or recognizes nothing, the lab says so and falls back to the browser check. `assess.upstream_failed` is logged.
8. Smoke test, as an Ultimate AI user with both consents:
   - record a minimal-pair word and a sentence, and check that the sub-scores and weak sounds appear;
   - check that a deliberately mispronounced word creates a mistake in `/practice`.

## 7. Rate limiting and scaling

- `src/lib/rate-limit.ts` is a fixed-window limiter. Choose its store with `RATE_LIMIT_STORE`:
  - `db`: a shared PostgreSQL table (`rate_limits`), updated with one atomic upsert per call. Keys are stored as SHA-256. This is the default when `DATABASE_URL` is set, and it is correct across instances.
  - `memory`: per-process counters, for single-process development.
- If the database store fails, the limiter falls back to memory (some protection instead of none) and logs `rate_limit.db_failed`.
- Expired windows are pruned now and then.
- AI and speech quotas live in PostgreSQL (`usage_counters` plus the daily rate-limit windows), so they hold across instances.
- The TTS cache is per process. With many instances, put a shared cache or a CDN in front if cost matters.

## 8. Security headers

`next.config.ts` sets:

- `Content-Security-Policy`. Without nonces, it allows only the app's own origin for scripts, styles, images, fonts, media (`blob:` for recorded and synthesized audio), `connect-src`, workers and the manifest. It also sets `object-src 'none'` and `frame-ancestors 'none'`, and allows forms only to this site and Stripe's hosted Checkout and Portal.
- `Strict-Transport-Security` (2 years, `includeSubDomains`). Browsers ignore it over plain HTTP. Add `preload` only once every subdomain serves HTTPS.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy`, which allows the microphone on the app's own origin only and turns off camera and geolocation.

**The trade-off:** `script-src` allows `'unsafe-inline'`, because Next.js streams inline bootstrap scripts and the theme script runs before paint. A nonce-based policy would force every page to render per request. Decide during the security review whether to switch to nonces (see the Next.js CSP guide in `node_modules/next/dist/docs/`).

## 9. Community moderation

- Make a user a moderator with `npm run user:role -- <email> moderator`. Use `learner` to undo it.
- Moderators see the queue at `/community/moderation`, where they can restore or remove reported items.
- An item is hidden automatically once 3 different people report it, and its author gets a notification. Each person's report counts once.
- Posting is rate limited. Links and contact details are blocked. Learners can block each other.
- Before launch, staff the queue and agree response times. The community rules page and the terms should name a contact for appeals.

## 10. Notifications

- Notifications are in-app only: a bell with an unread count, and the `/notifications` page.
- They are created for achievements, plan changes, password changes, community replies and moderation. They are stored as a kind plus data, and the text is rendered in the reader's UI language. Links are relative only.
- Retention: notifications older than 180 days are deleted, and each user keeps at most 200 (`src/server/services/notifications.ts`). Mention this in the privacy notice.
- There are no email or push notifications.

## 11. Installable web app (PWA)

`src/app/manifest.ts` serves `/manifest.webmanifest`, with the icons in `public/`, so browsers can install the app. There is no service worker, so the app does not work offline.

## 12. Logging and monitoring

Logs are one JSON line per event on stdout and stderr. Set the level with `LOG_LEVEL` (default `info` in production). Logs never contain passwords, tokens, message content or audio.

Ship them to your aggregator and alert on these events:

- `billing.webhook_failed`, and spikes in `billing.webhook_rejected`
- `session.submit_failed`
- `email.send_failed`
- `tts.upstream_failed` and `assess.upstream_failed`
- `rate_limit.db_failed`
- `ai.upstream_error`, spikes in `ai.refusal` and `ai.invalid_output`, and unexpected errors (`tutor.action_failed`, `writing.action_failed`, `tutor.stream_failed`)

## 13. Privacy operations (GDPR / KVKK)

- **Data export:** Settings → Privacy → Download, served by `/api/account/export`. It includes speaking attempts, with their scores and details, and notifications.
- **Deletion:** Settings → Delete account. Cascades remove every row. Stripe keeps its own billing records under its legal duties.
- **Consents:** AI, voice (microphone), cloud pronunciation scoring (`voice_cloud`), analytics and marketing. Each has an audit trail in `consent_events`. Joining the community is a separate opt-in (`community_opt_in`) that requires accepting the rules.
- **Voice:**
  - Audio is never stored.
  - Browser speech recognition may be processed by the browser vendor.
  - With Azure enabled, consenting Ultimate AI learners send one short clip to Microsoft per attempt.
  - With ElevenLabs enabled, lesson text (not learner data) is sent for synthesis.

  The privacy notice describes all of this.
- **Processors:** Anthropic, Stripe, your email provider, and Microsoft and ElevenLabs if enabled. Sign data-processing agreements with each one, and check their retention settings.
- Before launch, have the privacy notice and terms reviewed by a lawyer, and register with VERBİS if applicable.

## 14. Launch checklist

- [ ] Managed PostgreSQL, backups, and migrations in the pipeline
- [ ] `APP_URL`, `NODE_ENV=production`, TLS
- [ ] Anthropic key and a live smoke test
- [ ] Stripe products and prices, webhook and portal; test-mode checkout verified, then live keys
- [ ] SMTP with SPF, DKIM and DMARC, and live verification and reset emails tested
- [ ] If sold: ElevenLabs and Azure keys, live smoke tests (section 6), cost caps reviewed
- [ ] `RATE_LIMIT_STORE=db` (the default with `DATABASE_URL`) on every instance
- [ ] Decision on a nonce-based CSP; dependency audit; penetration test
- [ ] Moderators appointed and moderation response times agreed
- [ ] Error monitoring, log shipping and alerts (section 12)
- [ ] Legal review, processor agreements and retention periods in the privacy notice
- [ ] `npm run check && npm run build && npm run test:e2e` green on the release commit
