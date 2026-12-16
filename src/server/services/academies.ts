import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { schema as s, type DB } from "@/db";
import { ACADEMIES, type Academy } from "@/content/academies";
import { getCourse } from "@/content/registry";
import { scenariosFor, type Scenario } from "@/content/scenarios";
import type { GrammarTopic, LangCode, ListeningItem, ReadingText, Unit, WritingPrompt } from "@/content/types";
import { levelAllowed, type PlanId } from "@/lib/billing/plans";
import { completedLessonIds } from "@/server/services/learning";
import { libraryProgress } from "@/server/services/library";

/** What the learner has actually done in one language, fetched once per page. */
export type DoneSets = { lessons: Set<string>; scenarios: Set<string>; writing: Set<string>; library: Set<string> };

export async function doneSets(q: DB, userId: string, lang: LangCode): Promise<DoneSets> {
  const [lessons, convs, writings, library] = await Promise.all([
    completedLessonIds(q, userId, lang),
    q
      .selectDistinct({ id: s.conversations.scenarioId })
      .from(s.conversations)
      .where(and(eq(s.conversations.userId, userId), eq(s.conversations.language, lang), isNotNull(s.conversations.scenarioId), isNotNull(s.conversations.endedAt))),
    q.selectDistinct({ id: s.writingSubmissions.promptId }).from(s.writingSubmissions).where(and(eq(s.writingSubmissions.userId, userId), eq(s.writingSubmissions.language, lang))),
    libraryProgress(q, userId, lang),
  ]);
  return {
    lessons: new Set(lessons.keys()),
    scenarios: new Set(convs.map((c) => c.id).filter((x): x is string => !!x)),
    writing: new Set(writings.map((w) => w.id)),
    library: new Set(Object.keys(library)),
  };
}

export type AcademyView = {
  academy: Academy;
  units: { unit: Unit; allowed: boolean; done: number; nextLessonId: string }[];
  scenarios: { scenario: Scenario; done: boolean }[];
  writing: { prompt: WritingPrompt; done: boolean }[];
  readings: { item: ReadingText; allowed: boolean; done: boolean }[];
  listening: { item: ListeningItem; allowed: boolean; done: boolean }[];
  grammar: { topic: GrammarTopic; lessonId: string | null; allowed: boolean; done: boolean }[];
  progress: { done: number; total: number };
};

/** Resolves an academy against one language's course and the learner's real activity. */
/** `withAi: false` leaves out the AI-only parts (role-play simulations, writing feedback), as a free personal installation does. */
export function buildAcademyView(academy: Academy, lang: LangCode, plan: PlanId, done: DoneSets, withAi = true): AcademyView {
  const course = getCourse(lang);
  const items = academy.items[lang] ?? {};
  const pick = <T extends { id: string }>(all: T[], ids: string[] | undefined) => (ids ?? []).map((id) => all.find((x) => x.id === id)).filter((x): x is T => !!x);

  const units = pick(course.units, items.units).map((unit) => ({
    unit,
    allowed: levelAllowed(plan, unit.level),
    done: unit.lessons.filter((l) => done.lessons.has(l.id)).length,
    // First lesson not completed yet; a finished unit opens at its first lesson for revision.
    nextLessonId: (unit.lessons.find((l) => !done.lessons.has(l.id)) ?? unit.lessons[0]).id,
  }));
  const scenarios = withAi
    ? scenariosFor(lang)
        .filter((sc) => academy.scenarioCategories.includes(sc.category))
        .map((scenario) => ({ scenario, done: done.scenarios.has(scenario.id) }))
    : [];
  const writing = withAi ? pick(course.writing, items.writing).map((prompt) => ({ prompt, done: done.writing.has(prompt.id) })) : [];
  const readings = pick(course.readings, items.readings).map((item) => ({ item, allowed: levelAllowed(plan, item.level), done: done.library.has(item.id) }));
  const listening = pick(course.listening, items.listening).map((item) => ({ item, allowed: levelAllowed(plan, item.level), done: done.library.has(item.id) }));

  const grammarLesson = new Map<string, string>();
  for (const u of course.units) for (const l of u.lessons) if (l.grammarId && !grammarLesson.has(l.grammarId)) grammarLesson.set(l.grammarId, l.id);
  const grammar = academy.allGrammar
    ? course.grammar.map((topic) => {
        const lessonId = grammarLesson.get(topic.id) ?? null;
        return { topic, lessonId, allowed: levelAllowed(plan, topic.level), done: !!lessonId && done.lessons.has(lessonId) };
      })
    : [];

  const parts = [
    ...units.map((u) => [u.done, u.unit.lessons.length] as const),
    ...scenarios.map((x) => [x.done ? 1 : 0, 1] as const),
    ...writing.map((x) => [x.done ? 1 : 0, 1] as const),
    ...readings.map((x) => [x.done ? 1 : 0, 1] as const),
    ...listening.map((x) => [x.done ? 1 : 0, 1] as const),
    ...grammar.map((x) => [x.done ? 1 : 0, 1] as const),
  ];
  const progress = parts.reduce((acc, [d, t]) => ({ done: acc.done + d, total: acc.total + t }), { done: 0, total: 0 });
  return { academy, units, scenarios, writing, readings, listening, grammar, progress };
}

export async function academiesFor(q: DB, userId: string, lang: LangCode, plan: PlanId, withAi = true): Promise<AcademyView[]> {
  const done = await doneSets(q, userId, lang);
  // An academy with nothing left to do here (e.g. only AI role-plays) is not listed.
  return ACADEMIES.map((a) => buildAcademyView(a, lang, plan, done, withAi)).filter((v) => v.progress.total > 0);
}
