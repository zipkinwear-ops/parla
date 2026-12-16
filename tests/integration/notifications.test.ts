/**
 * In-app notifications against a real embedded PostgreSQL: created only by
 * real events, rendered in the reader's language, scoped to their owner,
 * marked read, and pruned.
 */
import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getCourse } from "@/content/registry";
import { buildLessonExercises } from "@/lib/learning/exercises";
import { renderNotification, safeHref } from "@/lib/notifications";
import { createAccount } from "@/server/services/accounts";
import { billingNotification } from "@/server/services/billing";
import { completeLesson, enroll, type LearnerCtx } from "@/server/services/learning";
import { listNotifications, markAllRead, markRead, notify, unreadCount } from "@/server/services/notifications";
import { perfect } from "../helpers/answers";

async function learner(email: string): Promise<LearnerCtx> {
  const r = await createAccount({ email, password: "correct horse battery staple", displayName: "Bell", locale: "tr" });
  if (!r.ok) throw new Error(r.error);
  await enroll(await getDb(), r.userId, "en", "us");
  return { userId: r.userId, timezone: "Europe/Istanbul", dailyGoalXp: 20, plan: "free" };
}

describe("rendering", () => {
  it("renders in either language from kind + data", () => {
    expect(renderNotification("tr", "achievement", { id: "first-steps" })?.title).toBe("Yeni rozet: 🌱 İlk Adım");
    expect(renderNotification("en", "achievement", { id: "first-steps" })?.title).toBe("New badge: 🌱 First Steps");
    expect(renderNotification("en", "billing_active", { plan: "ultimate" })?.title).toBe("Your Ultimate AI plan is active");
    expect(renderNotification("tr", "billing_cancel_scheduled", { until: "2027-01-31T00:00:00Z" })?.body).toContain("2027");
    expect(renderNotification("en", "achievement", { id: "no-such-badge" })).toBeNull();
    expect(renderNotification("en", "made-up", {})).toBeNull();
  });

  it("only keeps same-origin relative links", () => {
    expect(safeHref("/plans")).toBe("/plans");
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("https://evil.example")).toBeNull();
    expect(safeHref("/\\evil.example")).toBeNull();
    expect(safeHref(null)).toBeNull();
  });
});

describe("billing transitions", () => {
  const base = { plan: "plus", status: "active", cancelAtPeriodEnd: false, currentPeriodEnd: new Date("2027-01-31T00:00:00Z") };
  it("announces only changes a learner cares about", () => {
    expect(billingNotification(null, base)).toEqual({ kind: "billing_active", data: { plan: "plus" } });
    expect(billingNotification(base, base)).toBeNull(); // webhook replay
    expect(billingNotification(base, { ...base, plan: "ultimate" })).toEqual({ kind: "billing_active", data: { plan: "ultimate" } });
    expect(billingNotification(base, { ...base, status: "past_due" })?.kind).toBe("billing_past_due");
    expect(billingNotification({ ...base, status: "past_due" }, { ...base, status: "past_due" })).toBeNull();
    expect(billingNotification({ ...base, status: "past_due" }, base)?.kind).toBe("billing_active"); // payment recovered
    expect(billingNotification(base, { ...base, cancelAtPeriodEnd: true })).toEqual({ kind: "billing_cancel_scheduled", data: { until: "2027-01-31T00:00:00.000Z" } });
    expect(billingNotification({ ...base, cancelAtPeriodEnd: true }, { ...base, cancelAtPeriodEnd: true })).toBeNull();
    expect(billingNotification(base, { ...base, status: "canceled" })?.kind).toBe("billing_canceled");
    expect(billingNotification({ ...base, status: "canceled" }, { ...base, status: "canceled" })).toBeNull();
  });
});

describe("notifications", () => {
  it("are created by a real achievement and point at it", async () => {
    const ctx = await learner("bell@example.com");
    const db = await getDb();
    expect(await unreadCount(db, ctx.userId)).toBe(0);

    const lesson = getCourse("en").units[0].lessons[0];
    const answers = buildLessonExercises(lesson.id, "n1").map(perfect).filter((a) => a !== null);
    await completeLesson(ctx, { lessonId: lesson.id, seed: "n1", answers, durationMs: 90_000 });

    const list = await listNotifications(db, ctx.userId, "tr");
    expect(list.map((n) => n.title)).toContain("Yeni rozet: 🌱 İlk Adım");
    expect(list.every((n) => n.kind === "achievement" && n.href === "/progress#achievements" && !n.read)).toBe(true);
    expect(await unreadCount(db, ctx.userId)).toBe(list.length);

    // Re-rendered in the reader's current language.
    const en = await listNotifications(db, ctx.userId, "en");
    expect(en.map((n) => n.title)).toContain("New badge: 🌱 First Steps");

    // Repeating the lesson unlocks nothing new and announces nothing.
    await completeLesson(ctx, { lessonId: lesson.id, seed: "n2", answers: buildLessonExercises(lesson.id, "n2").map(perfect).filter((a) => a !== null), durationMs: 90_000 });
    expect((await listNotifications(db, ctx.userId, "tr")).length).toBe(list.length);
  });

  it("can only be read by their owner", async () => {
    const owner = await learner("owner-n@example.com");
    const other = await learner("other-n@example.com");
    const db = await getDb();
    await notify(db, owner.userId, { kind: "password_changed" });
    const [n] = await listNotifications(db, owner.userId, "en");
    expect(n.title).toBe("Your password was changed");

    expect(await markRead(db, other.userId, n.id)).toBeNull();
    expect(await unreadCount(db, owner.userId)).toBe(1);
    expect(await listNotifications(db, other.userId, "en")).toEqual([]);

    expect(await markRead(db, owner.userId, n.id)).toBe("/settings");
    expect(await unreadCount(db, owner.userId)).toBe(0);

    await notify(db, owner.userId, { kind: "billing_past_due" });
    await notify(db, owner.userId, { kind: "billing_canceled" });
    expect(await unreadCount(db, owner.userId)).toBe(2);
    await markAllRead(db, owner.userId);
    expect(await unreadCount(db, owner.userId)).toBe(0);
  });

  it("are pruned by age and count", async () => {
    const ctx = await learner("prune@example.com");
    const db = await getDb();
    const now = new Date("2026-12-16T12:00:00Z");
    await notify(db, ctx.userId, { kind: "billing_canceled" }, new Date("2026-05-01T12:00:00Z"));
    for (let i = 0; i < 205; i++) await notify(db, ctx.userId, { kind: "billing_past_due" }, now);
    const rows = await db.select().from(s.notifications).where(eq(s.notifications.userId, ctx.userId));
    expect(rows.length).toBe(200);
    expect(rows.some((r) => r.kind === "billing_canceled")).toBe(false);
  });
});
