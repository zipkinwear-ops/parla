/**
 * Relational data model.
 *
 * Authored curriculum content (lessons, vocabulary, grammar, readings…) lives
 * in version-controlled, schema-validated TypeScript under `src/content` and
 * is referenced here by stable string ids (e.g. "en.a1.u03.l2"). That keeps
 * content reviewable in code review, type-safe, and free of seed drift.
 * Everything user-specific or generated at runtime lives in these tables.
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// ─── Identity ──────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("learner"), // learner | moderator | admin
  birthYear: integer("birth_year"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: createdAt(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
});

/** One-time tokens sent by email. Only sha256(token) is stored. */
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(), // verify_email | reset_password
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("auth_tokens_user_idx").on(t.userId, t.purpose)],
);

export const sessions = pgTable(
  "sessions",
  {
    // sha256(token) — the raw token only ever lives in the httpOnly cookie.
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export type Avatar = { emoji: string; color: string };

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  uiLocale: text("ui_locale").notNull().default("tr"),
  nativeLanguage: text("native_language").notNull().default("tr"),
  activeLanguage: text("active_language"),
  theme: text("theme").notNull().default("system"), // system | light | dark
  dailyGoalXp: integer("daily_goal_xp").notNull().default(30),
  correctionIntensity: text("correction_intensity").notNull().default("balanced"),
  tutorPersona: text("tutor_persona").notNull().default("friendly"),
  twinName: text("twin_name").notNull().default("Pip"),
  explanationMode: text("explanation_mode").notNull().default("native"), // native | mixed | target
  speechRate: real("speech_rate").notNull().default(1),
  soundEffects: boolean("sound_effects").notNull().default(true),
  showTranscripts: boolean("show_transcripts").notNull().default(true),
  timezone: text("timezone").notNull().default("Europe/Istanbul"),
  learningReason: text("learning_reason"),
  avatar: jsonb("avatar").$type<Avatar>().notNull().default({ emoji: "🦊", color: "turquoise" }),
  // Consents (GDPR / KVKK): explicit, revocable, logged in consent_events.
  aiConsent: boolean("ai_consent").notNull().default(false),
  voiceConsent: boolean("voice_consent").notNull().default(false),
  // Separate opt-in: send a recording to the cloud assessment provider (Azure AI Speech) for phoneme scoring.
  voiceCloudConsent: boolean("voice_cloud_consent").notNull().default(false),
  analyticsConsent: boolean("analytics_consent").notNull().default(false),
  marketingConsent: boolean("marketing_consent").notNull().default(false),
  leaderboardOptIn: boolean("leaderboard_opt_in").notNull().default(false),
  communityOptIn: boolean("community_opt_in").notNull().default(false),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
});

export const consentEvents = pgTable(
  "consent_events",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    granted: boolean("granted").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("consent_user_idx").on(t.userId)],
);

// ─── Learning state ────────────────────────────────────────────────────────

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    variant: text("variant"),
    level: text("level").notNull().default("prea1"),
    placementLevel: text("placement_level"),
    placementTakenAt: timestamp("placement_taken_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("enrollments_user_lang_uq").on(t.userId, t.language)],
);

export const placementResults = pgTable("placement_results", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  level: text("level").notNull(),
  details: jsonb("details").notNull(),
  createdAt: createdAt(),
});

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    language: text("language").notNull(),
    status: text("status").notNull(), // started | completed
    bestAccuracy: real("best_accuracy").notNull().default(0),
    attempts: integer("attempts").notNull().default(0),
    xpEarned: integer("xp_earned").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("lesson_progress_lang_idx").on(t.userId, t.language)],
);

export const exerciseAttempts = pgTable(
  "exercise_attempts",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    source: text("source").notNull(), // lesson | review | placement | practice | speaking
    lessonId: text("lesson_id"),
    exerciseType: text("exercise_type").notNull(),
    itemRef: text("item_ref").notNull(),
    skill: text("skill").notNull(),
    correct: boolean("correct").notNull(),
    responseMs: integer("response_ms"),
    answer: text("answer"),
    errorTag: text("error_tag"),
    createdAt: createdAt(),
  },
  (t) => [index("attempts_user_time_idx").on(t.userId, t.createdAt)],
);

/** FSRS memory state per learnable item. */
export const srsCards = pgTable(
  "srs_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    kind: text("kind").notNull(), // vocab | sentence | mistake | word
    refId: text("ref_id").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    state: text("state").notNull().default("new"), // new | learning | review | relearning
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(0),
    due: timestamp("due", { withTimezone: true }).notNull().defaultNow(),
    lastReview: timestamp("last_review", { withTimezone: true }),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    suspended: boolean("suspended").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("srs_user_kind_ref_uq").on(t.userId, t.language, t.kind, t.refId),
    index("srs_due_idx").on(t.userId, t.language, t.due),
  ],
);

export const reviewLogs = pgTable(
  "review_logs",
  {
    id: serial("id").primaryKey(),
    cardId: uuid("card_id").notNull().references(() => srsCards.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    elapsedDays: real("elapsed_days").notNull(),
    scheduledDays: real("scheduled_days").notNull(),
    retrievability: real("retrievability"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("review_logs_user_idx").on(t.userId, t.reviewedAt)],
);

/** Elo-style ability estimate per skill (see src/lib/learning/learner-model.ts). */
export const skillEstimates = pgTable(
  "skill_estimates",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    skill: text("skill").notNull(),
    rating: real("rating").notNull(),
    attempts: integer("attempts").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.language, t.skill] })],
);

/** Recurring error patterns, fed by lessons, the AI tutor, simulations and writing. */
export const mistakes = pgTable(
  "mistakes",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    tag: text("tag").notNull(),
    source: text("source").notNull(),
    original: text("original").notNull(),
    corrected: text("corrected").notNull(),
    explanation: text("explanation"),
    occurrences: integer("occurrences").notNull().default(1),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("mistakes_user_tag_idx").on(t.userId, t.language, t.tag)],
);

// ─── Gamification ──────────────────────────────────────────────────────────

export const xpEvents = pgTable(
  "xp_events",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    amount: integer("amount").notNull(),
    source: text("source").notNull(),
    refId: text("ref_id"),
    day: text("day").notNull(), // YYYY-MM-DD in the learner's timezone
    createdAt: createdAt(),
  },
  (t) => [index("xp_user_day_idx").on(t.userId, t.day)],
);

export const userStats = pgTable("user_stats", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  totalXp: integer("total_xp").notNull().default(0),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastActiveDay: text("last_active_day"),
  streakFreezes: integer("streak_freezes").notNull().default(1),
  sparks: integer("sparks").notNull().default(0),
  speakingSeconds: integer("speaking_seconds").notNull().default(0),
});

export const dailyMissions = pgTable(
  "daily_missions",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    kind: text("kind").notNull(),
    target: integer("target").notNull(),
    progress: integer("progress").notNull().default(0),
    rewardSparks: integer("reward_sparks").notNull().default(5),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("missions_user_day_kind_uq").on(t.userId, t.day, t.kind)],
);

export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

// ─── AI conversations & assessments ───────────────────────────────────────

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    mode: text("mode").notNull(), // tutor | scenario
    persona: text("persona").notNull(),
    scenarioId: text("scenario_id"),
    title: text("title").notNull(),
    evaluation: jsonb("evaluation"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("conversations_user_idx").on(t.userId, t.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    analysis: jsonb("analysis"),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conv_idx").on(t.conversationId, t.createdAt)],
);

export const pronunciationAttempts = pgTable("pronunciation_attempts", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  targetText: text("target_text").notNull(),
  recognizedText: text("recognized_text").notNull(),
  score: real("score").notNull(),
  method: text("method").notNull(), // browser-asr | azure-pa
  details: jsonb("details"),
  createdAt: createdAt(),
});

export const writingSubmissions = pgTable("writing_submissions", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  promptId: text("prompt_id").notNull(),
  text: text("text").notNull(),
  feedback: jsonb("feedback"),
  score: real("score"),
  createdAt: createdAt(),
});

/** AI-generated practice content, stored only after passing validation. */
export const generatedContent = pgTable("generated_content", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  kind: text("kind").notNull(),
  level: text("level").notNull(),
  tag: text("tag"),
  payload: jsonb("payload").notNull(),
  validation: jsonb("validation").notNull(),
  status: text("status").notNull(), // validated | rejected
  createdAt: createdAt(),
});

// ─── Notifications, billing, usage ────────────────────────────────────────

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href"),
    // Parameters for re-rendering in the reader's current UI language.
    data: jsonb("data").$type<Record<string, string | number>>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const subscriptions = pgTable("subscriptions", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"), // free | plus | ultimate
  status: text("status").notNull().default("none"), // none | active | trialing | past_due | canceled
  interval: text("interval"), // month | year
  provider: text("provider"),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const usageCounters = pgTable(
  "usage_counters",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    kind: text("kind").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day, t.kind] })],
);

// ─── Community ─────────────────────────────────────────────────────────────

export const communityPosts = pgTable(
  "community_posts",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    kind: text("kind").notNull(), // post | correction | question
    body: text("body").notNull(),
    reportCount: integer("report_count").notNull().default(0),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("posts_lang_idx").on(t.language, t.createdAt)],
);

export const communityComments = pgTable(
  "community_comments",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id").notNull().references(() => communityPosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    correction: text("correction"),
    reportCount: integer("report_count").notNull().default(0),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("comments_post_idx").on(t.postId, t.createdAt)],
);

export const reports = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    targetType: text("target_type").notNull(), // post | comment
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull(), // spam | harassment | inappropriate | personal_info | other
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolution: text("resolution"), // restored | removed
    createdAt: createdAt(),
  },
  // One report per person per item, so a single account cannot push content over the auto-hide threshold.
  (t) => [uniqueIndex("reports_once_idx").on(t.reporterId, t.targetType, t.targetId), index("reports_open_idx").on(t.resolvedAt, t.targetType, t.targetId)],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerId: uuid("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })],
);

/** Shared fixed-window rate-limit counters (all app instances). Keys are sha256 hashes, never raw emails or IPs. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

export const tutorWaitlist = pgTable("tutor_waitlist", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull(),
  goal: text("goal"),
  createdAt: createdAt(),
});
