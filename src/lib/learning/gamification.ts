/**
 * Gamification rules. Design principles:
 *  - XP rewards demonstrated learning (correct recall, completed tasks), never
 *    raw time-on-app, and per-source daily caps prevent farming.
 *  - Streaks are forgiving: streak freezes are earned through the weekly
 *    challenge and applied automatically; copy never shames a missed day.
 */
import { diffDays } from "@/lib/time";
import { seededRandom, shuffle } from "@/lib/utils";
import type { Bilingual } from "@/content/types";

export function lessonXp(accuracy: number, graded: number, firstCompletion: boolean): number {
  const base = 10 + Math.round(graded * accuracy);
  const perfect = accuracy >= 0.999 && graded >= 5 ? 5 : 0;
  const total = base + perfect;
  return firstCompletion ? total : Math.max(5, Math.round(total / 2));
}

export const DAILY_XP_CAPS: Record<string, number> = {
  review: 60,
  tutor: 40,
  speaking: 30,
  simulation: 60,
  writing: 60,
  reading: 40,
  listening: 40,
  practice: 40,
};

// ── Levels ──
export function xpForLevel(level: number): number {
  return 30 * (level - 1) * level;
}

export function levelFromXp(totalXp: number): { level: number; current: number; needed: number; progress: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= totalXp) level++;
  const lo = xpForLevel(level);
  const hi = xpForLevel(level + 1);
  return { level, current: totalXp - lo, needed: hi - lo, progress: (totalXp - lo) / (hi - lo) };
}

// ── Streaks ──
export type StreakState = { currentStreak: number; longestStreak: number; lastActiveDay: string | null; streakFreezes: number };

export function applyActivity(s: StreakState, today: string): StreakState & { freezesUsed: number; extended: boolean } {
  if (s.lastActiveDay === today) return { ...s, freezesUsed: 0, extended: false };
  let current = 1;
  let freezesUsed = 0;
  if (s.lastActiveDay) {
    const gap = diffDays(today, s.lastActiveDay);
    if (gap === 1) current = s.currentStreak + 1;
    else if (gap > 1 && s.streakFreezes >= gap - 1) {
      freezesUsed = gap - 1;
      current = s.currentStreak + 1;
    } else if (gap <= 0) current = Math.max(1, s.currentStreak);
  }
  return {
    currentStreak: current,
    longestStreak: Math.max(s.longestStreak, current),
    lastActiveDay: today,
    streakFreezes: s.streakFreezes - freezesUsed,
    freezesUsed,
    extended: true,
  };
}

/** Streak as it should be displayed today (it silently lapses if freezes can't cover the gap). */
export function displayStreak(s: StreakState, today: string): { streak: number; activeToday: boolean; atRisk: boolean } {
  if (!s.lastActiveDay) return { streak: 0, activeToday: false, atRisk: false };
  const gap = diffDays(today, s.lastActiveDay);
  if (gap <= 0) return { streak: s.currentStreak, activeToday: true, atRisk: false };
  if (gap === 1) return { streak: s.currentStreak, activeToday: false, atRisk: true };
  if (s.streakFreezes >= gap - 1) return { streak: s.currentStreak, activeToday: false, atRisk: true };
  return { streak: 0, activeToday: false, atRisk: false };
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

// ── Daily missions ──
export type MissionEvent =
  | "xp"
  | "lesson"
  | "review"
  | "new_word"
  | "speak"
  | "tutor"
  | "listening"
  | "reading"
  | "mistake_practice"
  | "writing"
  | "simulation";

export type MissionTemplate = { kind: MissionEvent; target: number; reward: number; title: Bilingual };

export function missionTemplates(dailyGoalXp: number): Record<MissionEvent, MissionTemplate> {
  return {
    xp: { kind: "xp", target: dailyGoalXp, reward: 5, title: { tr: "Günlük hedefin: {n} XP kazan", en: "Daily goal: earn {n} XP" } },
    lesson: { kind: "lesson", target: 1, reward: 5, title: { tr: "{n} ders tamamla", en: "Complete {n} lesson" } },
    review: { kind: "review", target: 10, reward: 5, title: { tr: "{n} kartı tekrar et", en: "Review {n} cards" } },
    new_word: { kind: "new_word", target: 8, reward: 5, title: { tr: "{n} yeni kelime öğren", en: "Learn {n} new words" } },
    speak: { kind: "speak", target: 5, reward: 8, title: { tr: "{n} kez sesli pratik yap", en: "Speak out loud {n} times" } },
    tutor: { kind: "tutor", target: 5, reward: 8, title: { tr: "Yapay zekâ öğretmenine {n} mesaj yaz", en: "Send {n} messages to your AI tutor" } },
    listening: { kind: "listening", target: 1, reward: 5, title: { tr: "{n} dinleme etkinliği bitir", en: "Finish {n} listening activity" } },
    reading: { kind: "reading", target: 1, reward: 5, title: { tr: "{n} okuma metni bitir", en: "Finish {n} reading" } },
    mistake_practice: { kind: "mistake_practice", target: 1, reward: 8, title: { tr: "Zayıf noktanı {n} kez çalış", en: "Practice a weak spot {n} time" } },
    writing: { kind: "writing", target: 1, reward: 8, title: { tr: "{n} yazı görevi gönder", en: "Submit {n} writing task" } },
    simulation: { kind: "simulation", target: 1, reward: 10, title: { tr: "{n} gerçek hayat simülasyonu bitir", en: "Finish {n} real-life simulation" } },
  };
}

/** Pick today's three missions, personalised by what the learner actually needs. */
export function pickMissions(opts: { seed: string; dailyGoalXp: number; dueCards: number; hasMistakes: boolean; aiAvailable: boolean }): MissionTemplate[] {
  const t = missionTemplates(opts.dailyGoalXp);
  const rand = seededRandom(opts.seed);
  const second = opts.dueCards >= 5 ? t.review : t.new_word;
  const pool: MissionTemplate[] = [t.speak, t.listening, t.reading, t.lesson];
  if (opts.hasMistakes) pool.push(t.mistake_practice, t.mistake_practice);
  if (opts.aiAvailable) pool.push(t.tutor);
  const third = shuffle(pool, rand)[0];
  return [t.xp, second, third.kind === second.kind ? t.lesson : third];
}

// ── Achievements ──
export type AchievementSnapshot = {
  totalXp: number;
  longestStreak: number;
  lessonsCompleted: number;
  perfectLessons: number;
  wordsLearned: number;
  wordsMastered: number;
  reviewsDone: number;
  tutorMessages: number;
  speakingAttempts: number;
  simulationsDone: number;
  writingsDone: number;
  readingsDone: number;
  listeningsDone: number;
  languagesStarted: number;
  placementDone: boolean;
  mistakesResolved: number;
};

export type Achievement = {
  id: string;
  emoji: string;
  title: Bilingual;
  desc: Bilingual;
  goal: number;
  value: (s: AchievementSnapshot) => number;
};

const a = (id: string, emoji: string, title: Bilingual, desc: Bilingual, goal: number, value: (s: AchievementSnapshot) => number): Achievement => ({ id, emoji, title, desc, goal, value });

export const ACHIEVEMENTS: Achievement[] = [
  a("first-steps", "🌱", { tr: "İlk Adım", en: "First Steps" }, { tr: "İlk dersini tamamla", en: "Complete your first lesson" }, 1, (s) => s.lessonsCompleted),
  a("placement", "🧭", { tr: "Pusula", en: "Compass" }, { tr: "Seviye tespit sınavını bitir", en: "Finish the placement test" }, 1, (s) => (s.placementDone ? 1 : 0)),
  a("flawless", "💎", { tr: "Kusursuz", en: "Flawless" }, { tr: "Bir dersi hatasız bitir", en: "Finish a lesson with no mistakes" }, 1, (s) => s.perfectLessons),
  a("lessons-10", "📚", { tr: "Çalışkan", en: "Dedicated" }, { tr: "10 ders tamamla", en: "Complete 10 lessons" }, 10, (s) => s.lessonsCompleted),
  a("lessons-50", "🎓", { tr: "Akademisyen", en: "Scholar" }, { tr: "50 ders tamamla", en: "Complete 50 lessons" }, 50, (s) => s.lessonsCompleted),
  a("streak-3", "🔥", { tr: "Isınıyoruz", en: "Warming Up" }, { tr: "3 günlük seri", en: "3-day streak" }, 3, (s) => s.longestStreak),
  a("streak-7", "🔥", { tr: "Bir Hafta", en: "One Week" }, { tr: "7 günlük seri", en: "7-day streak" }, 7, (s) => s.longestStreak),
  a("streak-30", "🌋", { tr: "Alışkanlık", en: "Habit Formed" }, { tr: "30 günlük seri", en: "30-day streak" }, 30, (s) => s.longestStreak),
  a("streak-100", "☄️", { tr: "Efsane", en: "Legend" }, { tr: "100 günlük seri", en: "100-day streak" }, 100, (s) => s.longestStreak),
  a("words-50", "🔤", { tr: "Kelime Avcısı", en: "Word Hunter" }, { tr: "50 kelime öğren", en: "Learn 50 words" }, 50, (s) => s.wordsLearned),
  a("words-250", "📖", { tr: "Sözlük", en: "Lexicon" }, { tr: "250 kelime öğren", en: "Learn 250 words" }, 250, (s) => s.wordsLearned),
  a("mastered-25", "🧠", { tr: "Kalıcı Hafıza", en: "Long-Term Memory" }, { tr: "25 kelimeyi kalıcı hale getir", en: "Master 25 words for the long term" }, 25, (s) => s.wordsMastered),
  a("reviews-100", "🔁", { tr: "Tekrar Ustası", en: "Review Master" }, { tr: "100 tekrar yap", en: "Do 100 reviews" }, 100, (s) => s.reviewsDone),
  a("chatterbox", "💬", { tr: "Sohbet Kuşu", en: "Chatterbox" }, { tr: "Yapay zekâ öğretmenine 25 mesaj", en: "25 messages with your AI tutor" }, 25, (s) => s.tutorMessages),
  a("brave-voice", "🎙️", { tr: "Cesur Ses", en: "Brave Voice" }, { tr: "10 sesli pratik yap", en: "Do 10 speaking attempts" }, 10, (s) => s.speakingAttempts),
  a("traveler", "✈️", { tr: "Gezgin", en: "Traveler" }, { tr: "3 simülasyon bitir", en: "Finish 3 simulations" }, 3, (s) => s.simulationsDone),
  a("storyteller", "✍️", { tr: "Hikâyeci", en: "Storyteller" }, { tr: "3 yazı gönder", en: "Submit 3 pieces of writing" }, 3, (s) => s.writingsDone),
  a("bookworm", "🐛", { tr: "Kitap Kurdu", en: "Bookworm" }, { tr: "5 okuma metni bitir", en: "Finish 5 readings" }, 5, (s) => s.readingsDone),
  a("sharp-ears", "👂", { tr: "Keskin Kulak", en: "Sharp Ears" }, { tr: "5 dinleme bitir", en: "Finish 5 listening activities" }, 5, (s) => s.listeningsDone),
  a("mistake-crusher", "🛠️", { tr: "Hata Avcısı", en: "Mistake Crusher" }, { tr: "3 hata kalıbını çöz", en: "Resolve 3 mistake patterns" }, 3, (s) => s.mistakesResolved),
  a("polyglot", "🌍", { tr: "Çok Dilli", en: "Polyglot" }, { tr: "İki dilde öğrenmeye başla", en: "Start learning two languages" }, 2, (s) => s.languagesStarted),
  a("xp-1000", "⚡", { tr: "Bin Kıvılcım", en: "Thousand Sparks" }, { tr: "1.000 XP kazan", en: "Earn 1,000 XP" }, 1000, (s) => s.totalXp),
  a("xp-5000", "🌟", { tr: "Yıldız", en: "Star" }, { tr: "5.000 XP kazan", en: "Earn 5,000 XP" }, 5000, (s) => s.totalXp),
];

export function newlyUnlocked(snapshot: AchievementSnapshot, unlocked: Set<string>): Achievement[] {
  return ACHIEVEMENTS.filter((x) => !unlocked.has(x.id) && x.value(snapshot) >= x.goal);
}
