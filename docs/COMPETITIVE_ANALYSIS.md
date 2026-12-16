# Competitive analysis

> **Caveat.** Competitor descriptions are a general, high-level summary of each product's publicly known positioning. They were **not** re-verified for this document. Features, plans and prices change often, so check them before using this for pricing or marketing. No competitor materials, content, audio, branding or code were copied. Parla uses only *patterns* (e.g. spaced repetition, role-play), implemented from scratch with original content.

## Positioning

Parla aims to be **the most effective way for Turkish speakers to learn English**, then other languages. It combines:

- a structured CEFR curriculum
- spaced repetition, with mistakes feeding future work
- an AI conversation partner that explains in Turkish
- honest, non-manipulative motivation

## Matrix: what each product is known for → what Parla does with that idea

Legend: ✅ built in this repo · 🟡 partial · ⬜ not built (see STATUS.md)

| Product | Known strength (public positioning) | Parla's take | Status |
| --- | --- | --- | --- |
| Duolingo | Habit loop: short lessons, streaks, XP | Short lessons, streak with freezes, XP with **daily caps per source**, missions. No hearts or energy limits, no streak shaming. | ✅ |
| Busuu | CEFR-aligned courses, feedback from community | CEFR path Pre-A1→C2. AI writing feedback, plus community correction requests where other learners suggest corrections. | ✅ |
| Babbel | Practical dialogues, grammar explained in the learner's language | Grammar cards with Turkish explanations and "common Turkish-speaker mistakes". | ✅ |
| Cambly | Conversation with native-speaker tutors | Human-tutor add-on (waitlist only); AI tutor for daily practice. | 🟡 |
| Mondly | Many languages, AR/VR-style scenarios | 20 role-play simulations (café, airport, interview, IELTS Part 2…). | ✅ |
| Open English | Live classes for Spanish speakers, business focus | Business and interview scenarios; live classes not offered. | 🟡 |
| HelloTalk | Language exchange with native speakers | Opt-in community per language: posts, questions and correction requests, with reporting, blocking, automatic hiding and a moderator queue. No direct messages, voice rooms or partner matching. | 🟡 |
| Memrise | Vocabulary through native-speaker video | Vocabulary with spaced repetition; no video content. | 🟡 |
| Rosetta Stone | Immersion, picture-based learning | Target-language-first exercises, Turkish support on demand (translation toggle). | 🟡 |
| ELSA Speak | Phoneme-level pronunciation scoring | Speaking lab with minimal pairs. Free and Plus use a browser intelligibility check. Ultimate AI adds accuracy, fluency and completeness scores and weak sounds, through Azure AI Speech with a separate consent. Azure needs credentials and has **not been checked against a live account**. | 🟡 |
| Speak | AI speaking practice, voice-first | Streaming voice tutor. Replies stream and are spoken sentence by sentence while they are generated, with a premium ElevenLabs voice when configured. An interrupt button cuts the tutor off. Recognition is the browser's, and turns alternate; there is no full-duplex audio. | 🟡 |
| Praktika | AI avatar tutors | 10 AI personas with distinct teaching styles; no avatars. | ✅ |
| Pimsleur | Audio-first, graduated-interval recall | Listening pieces, listen-and-choose exercises, FSRS scheduling. | ✅ |
| LingQ | Learning from reading lots of real text | Graded reading library with a glossary and comprehension questions. | ✅ (small library) |
| italki | Tutor marketplace | Tutor add-on waitlist; marketplace not built. | ⬜ |
| Preply | Tutor marketplace with matching | As above. | ⬜ |
| Tandem | Language exchange | As HelloTalk. | 🟡 |
| Drops | Fast, visual vocabulary sessions | Quick review sessions, match exercises. | ✅ |
| LingoDeer | Grammar-focused courses for Asian languages | Mandarin starter course with tones and pinyin; Arabic script module. | ✅ (A1 starter) |
| Anki | User-controlled spaced repetition | FSRS scheduler built in; no user-made decks. | 🟡 |
| Talkpal | AI chat across many languages | AI tutor works for all 7 course languages. | ✅ |
| Mango Languages | Culture notes, library partnerships | Cultural context in scenario briefs; no institutional sales. | 🟡 |
| Speakly | Most frequent words first | Early units focus on everyday words; there is no corpus-based frequency ordering. | 🟡 |
| Lingopie | Learning from TV shows with interactive subtitles | Not built: it needs licensed video. | ⬜ |

## Where Parla differs

1. **Turkish-first explanations and mistake taxonomy.** Error tags model typical Turkish-speaker errors (articles, third-person -s, prepositions…). The AI explains corrections in Turkish.
2. **One mistake model across all activities.** Lessons, the AI tutor, simulations, writing and pronunciation all feed the same weak-spot list and drill cards.
3. **Honesty as a feature.** The app never shows fake numbers, timers or features. If something is not connected, the screen says so.
4. **Privacy by design.** No names or emails go to the AI provider, audio is never stored, and data export and deletion are built in.

## Pricing stance

List prices in `src/lib/billing/plans.ts` are **placeholders**: Plus ₺249 / $9.99 a month, Ultimate AI ₺449 / $17.99 a month, with yearly plans about 40% cheaper. The intent is to sit at the structured-course price tier for Plus, and below the premium AI-conversation apps for Ultimate. Competitor prices were not verified for this document. Do current market research before setting final prices.
