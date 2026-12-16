import { describe, expect, it } from "vitest";
import { isMastered, newCard, ratingFromAttempt, retrievability, review } from "@/lib/learning/fsrs";
import { bandProgress, confidence, initialRating, ratingToLevel, updateRating } from "@/lib/learning/learner-model";
import { ACHIEVEMENTS, applyActivity, displayStreak, lessonXp, levelFromXp, pickMissions, xpForLevel } from "@/lib/learning/gamification";
import { addDays, dayKey, diffDays, weekStart } from "@/lib/time";
import { memoryRateLimit, resetRateLimits } from "@/lib/rate-limit";
import { effectivePlan, levelAllowed } from "@/lib/billing/plans";
import { hashPassword, passwordProblems, verifyPassword } from "@/lib/auth/password";
import { fmt, seededRandom } from "@/lib/utils";

const DAY = 86_400_000;

describe("FSRS scheduler", () => {
  it("schedules a new card by rating: again < hard < good < easy", () => {
    const now = new Date("2026-01-01T10:00:00Z");
    const c = newCard(now);
    const again = review(c, 1, now);
    const hard = review(c, 2, now);
    const good = review(c, 3, now);
    const easy = review(c, 4, now);
    expect(again.state).toBe("learning");
    expect(again.due.getTime() - now.getTime()).toBe(10 * 60 * 1000);
    expect(hard.scheduledDays).toBeLessThanOrEqual(good.scheduledDays);
    expect(good.scheduledDays).toBeLessThan(easy.scheduledDays);
  });

  it("grows intervals with successful reviews and counts lapses", () => {
    let now = new Date("2026-01-01T10:00:00Z");
    let card = review(newCard(now), 3, now);
    const intervals: number[] = [card.scheduledDays];
    for (let i = 0; i < 4; i++) {
      now = card.due;
      card = review(card, 3, now);
      intervals.push(card.scheduledDays);
    }
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
    const lapsed = review(card, 1, new Date(card.due.getTime()));
    expect(lapsed.state).toBe("relearning");
    expect(lapsed.lapses).toBe(card.lapses + 1);
    expect(lapsed.stability).toBeLessThan(card.stability);
  });

  it("retrievability decays from 1 and is ~0.9 at the stability horizon", () => {
    expect(retrievability(0, 10)).toBeCloseTo(1, 5);
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 2);
  });

  it("derives ratings from objective performance, not self-assessment", () => {
    expect(ratingFromAttempt({ correct: false, productive: true })).toBe(1);
    expect(ratingFromAttempt({ correct: true, typo: true, productive: true })).toBe(2);
    expect(ratingFromAttempt({ correct: true, responseMs: 9000, productive: true })).toBe(3);
    expect(ratingFromAttempt({ correct: true, responseMs: 1500, productive: false })).toBe(4);
  });

  it("only treats long-stability review cards as mastered", () => {
    expect(isMastered({ state: "review", stability: 30 })).toBe(true);
    expect(isMastered({ state: "review", stability: 5 })).toBe(false);
    expect(isMastered({ state: "learning", stability: 40 })).toBe(false);
  });
});

describe("learner model", () => {
  it("raises the rating on success and lowers it on failure", () => {
    const r = initialRating("a1");
    expect(updateRating(r, 0, "a1", true)).toBeGreaterThan(r);
    expect(updateRating(r, 0, "a1", false)).toBeLessThan(r);
  });
  it("moves less as evidence accumulates", () => {
    const r = 40;
    const early = updateRating(r, 0, "a2", true) - r;
    const late = updateRating(r, 500, "a2", true) - r;
    expect(late).toBeLessThan(early);
  });
  it("maps ratings to CEFR bands and reports honest confidence", () => {
    expect(ratingToLevel(initialRating("b1"))).toBe("b1");
    expect(ratingToLevel(0)).toBe("prea1");
    expect(bandProgress(initialRating("a1"))).toBeGreaterThanOrEqual(0);
    expect(confidence(3)).toBe("low");
    expect(confidence(30)).toBe("medium");
    expect(confidence(200)).toBe("high");
  });
});

describe("gamification", () => {
  it("rewards accuracy, gives a perfect bonus and halves repeats", () => {
    expect(lessonXp(1, 10, true)).toBe(25);
    expect(lessonXp(0.5, 10, true)).toBe(15);
    expect(lessonXp(1, 10, false)).toBe(13);
    expect(lessonXp(0, 0, false)).toBe(5);
  });
  it("computes levels from XP thresholds", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(xpForLevel(4)).level).toBe(4);
    expect(levelFromXp(xpForLevel(4) - 1).level).toBe(3);
  });
  it("extends streaks day by day and uses freezes for gaps without guilt", () => {
    let s = { currentStreak: 0, longestStreak: 0, lastActiveDay: null as string | null, streakFreezes: 1 };
    s = applyActivity(s, "2026-03-01");
    s = applyActivity(s, "2026-03-02");
    expect(s.currentStreak).toBe(2);
    const sameDay = applyActivity(s, "2026-03-02");
    expect(sameDay.extended).toBe(false);
    const withFreeze = applyActivity(s, "2026-03-04");
    expect(withFreeze).toMatchObject({ currentStreak: 3, freezesUsed: 1, streakFreezes: 0 });
    const broken = applyActivity({ ...s, streakFreezes: 0 }, "2026-03-06");
    expect(broken.currentStreak).toBe(1);
    expect(broken.longestStreak).toBe(2);
    expect(displayStreak({ ...s, streakFreezes: 0 }, "2026-03-06").streak).toBe(0);
  });
  it("picks three distinct, personalised missions deterministically", () => {
    const a = pickMissions({ seed: "u1|2026-03-01", dailyGoalXp: 30, dueCards: 12, hasMistakes: true, aiAvailable: false });
    const b = pickMissions({ seed: "u1|2026-03-01", dailyGoalXp: 30, dueCards: 12, hasMistakes: true, aiAvailable: false });
    expect(a).toHaveLength(3);
    expect(a).toEqual(b);
    expect(new Set(a.map((m) => m.kind)).size).toBe(3);
    expect(a.some((m) => m.kind.startsWith("tutor") || m.kind.startsWith("simulation"))).toBe(false);
  });
  it("has unique achievement ids", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe("time helpers", () => {
  it("computes calendar days in the learner's time zone", () => {
    const d = new Date("2026-03-01T22:30:00Z");
    expect(dayKey(d, "Europe/Istanbul")).toBe("2026-03-02");
    expect(dayKey(d, "UTC")).toBe("2026-03-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(diffDays("2026-03-02", "2026-02-27")).toBe(3);
    expect(weekStart("2026-03-05")).toBe("2026-03-02");
  });
});

describe("rate limiter", () => {
  it("blocks after the limit within a window and resets after it", () => {
    resetRateLimits();
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(memoryRateLimit("k", 3, 1000, t).ok).toBe(true);
    expect(memoryRateLimit("k", 3, 1000, t + 10).ok).toBe(false);
    expect(memoryRateLimit("k", 3, 1000, t + 1001).ok).toBe(true);
  });
});

describe("plans", () => {
  it("falls back to free for missing, expired or inactive subscriptions", () => {
    const now = new Date("2026-05-01");
    expect(effectivePlan(null, now)).toBe("free");
    expect(effectivePlan({ plan: "plus", status: "active", currentPeriodEnd: new Date(now.getTime() + DAY) }, now)).toBe("plus");
    expect(effectivePlan({ plan: "plus", status: "active", currentPeriodEnd: new Date(now.getTime() - DAY) }, now)).toBe("free");
    expect(effectivePlan({ plan: "ultimate", status: "canceled", currentPeriodEnd: null }, now)).toBe("free");
  });
  it("gates levels by plan", () => {
    expect(levelAllowed("free", "a1")).toBe(true);
    expect(levelAllowed("plus", "c2")).toBe(true);
  });
});

describe("passwords", () => {
  it("hashes with a salt and verifies", async () => {
    const h1 = await hashPassword("correct horse battery");
    const h2 = await hashPassword("correct horse battery");
    expect(h1).not.toBe(h2);
    expect(await verifyPassword("correct horse battery", h1)).toBe(true);
    expect(await verifyPassword("wrong password!!", h1)).toBe(false);
  });
  it("rejects weak passwords", () => {
    expect(passwordProblems("short")).not.toBeNull();
    expect(passwordProblems("a sensible passphrase")).toBeNull();
  });
});

describe("utils", () => {
  it("seeded random is deterministic", () => {
    const a = seededRandom("x");
    const b = seededRandom("x");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("formats templates", () => {
    expect(fmt("{n} XP", { n: 30 })).toBe("30 XP");
  });
});
