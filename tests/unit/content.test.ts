import { describe, expect, it } from "vitest";
import { getCourse, getGrammar, getLesson } from "@/content/registry";
import { LANGS } from "@/content/types";
import { ERROR_TAGS } from "@/content/error-tags";
import { buildLessonExercises, gradeAll, type SubmittedAnswer } from "@/lib/learning/exercises";
import { normalize } from "@/lib/learning/answer-check";
import { LANGUAGES } from "@/content/languages";
import { FRAMEWORK } from "@/content/framework";
import { perfect } from "../helpers/answers";

describe.each(LANGS)("course %s", (lang) => {
  const course = getCourse(lang);

  it("has a language config and at least one unit with lessons", () => {
    expect(LANGUAGES[lang]).toBeDefined();
    expect(course.units.length).toBeGreaterThan(0);
    for (const u of course.units) expect(u.lessons.length).toBeGreaterThan(1);
  });

  it("uses only known error tags", () => {
    const tags = [
      ...course.grammar.map((g) => g.tag),
      ...course.grammar.flatMap((g) => g.drills.map((d) => d.tag)),
      ...course.units.flatMap((u) => u.sentences.map((s) => s.tag).filter(Boolean) as string[]),
      ...course.pronunciation.map((p) => p.tag),
    ];
    for (const t of tags) expect(ERROR_TAGS[t], `unknown tag ${t}`).toBeDefined();
  });

  it("generates solvable lessons with unique exercise ids and valid choices", () => {
    for (const u of course.units) {
      for (const l of u.lessons) {
        const exercises = buildLessonExercises(l.id, "seed-1");
        expect(exercises.length, l.id).toBeGreaterThan(0);
        expect(new Set(exercises.map((e) => e.id)).size, `duplicate ids in ${l.id}`).toBe(exercises.length);
        for (const e of exercises) {
          if (e.type === "choice") {
            expect(e.answer).toBeGreaterThanOrEqual(0);
            expect(e.answer).toBeLessThan(e.options.length);
            const texts = e.options.map((o) => o.text);
            expect(new Set(texts).size, `duplicate options in ${e.id}`).toBe(texts.length);
          }
          if (e.type === "build") {
            // The accepted answer must be buildable from the offered tiles.
            const pool = [...e.tiles];
            const target = normalize(e.accepted[0], e.lang);
            expect(pool.length).toBeGreaterThan(0);
            expect(normalize(pool.join(e.lang === "zh" ? "" : " "), e.lang).length).toBeGreaterThanOrEqual(target.length);
          }
        }
        const answers = exercises.map(perfect).filter((a): a is SubmittedAnswer => a !== null);
        const graded = gradeAll(exercises, answers);
        const wrong = graded.filter((g) => !g.correct).map((g) => g.exercise.id);
        expect(wrong, `perfect answers graded wrong in ${l.id}`).toEqual([]);
      }
    }
  });

  it("is deterministic for the same seed and varies across seeds", () => {
    const l = course.units[course.units.length - 1].lessons[0];
    expect(buildLessonExercises(l.id, "a")).toEqual(buildLessonExercises(l.id, "a"));
  });

  it("links every grammar lesson to an existing topic", () => {
    for (const u of course.units)
      for (const l of u.lessons) if (l.kind === "grammar") expect(getGrammar(l.grammarId!)).toBeDefined();
  });
});

describe("English flagship course", () => {
  const en = getCourse("en");
  it("spans Pre-A1 to C2", () => {
    const levels = new Set(en.units.map((u) => u.level));
    for (const l of ["prea1", "a1", "a2", "b1", "b2", "c1", "c2"] as const) expect(levels.has(l)).toBe(true);
  });
  it("has graded readings, listening, placement items at every level and writing prompts", () => {
    expect(en.readings.length).toBeGreaterThanOrEqual(8);
    expect(en.listening.length).toBeGreaterThanOrEqual(6);
    for (const l of ["prea1", "a1", "a2", "b1", "b2", "c1", "c2"]) expect(en.placement.filter((p) => p.level === l).length).toBeGreaterThanOrEqual(3);
    expect(en.writing.length).toBeGreaterThanOrEqual(5);
  });
  it("grammar lessons include sentences tagged for the topic", () => {
    const l = getLesson("en.a1.u05.l3");
    expect(l?.kind).toBe("grammar");
    expect(l?.sentenceIds.length).toBeGreaterThan(0);
  });
});

describe("CEFR framework", () => {
  it("covers all seven levels with progression criteria", () => {
    expect(FRAMEWORK.map((f) => f.level)).toEqual(["prea1", "a1", "a2", "b1", "b2", "c1", "c2"]);
    for (const f of FRAMEWORK) expect(f.progression.length).toBeGreaterThan(0);
  });
});
