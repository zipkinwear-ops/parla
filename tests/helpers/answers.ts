import type { Exercise, SubmittedAnswer } from "@/lib/learning/exercises";

/** Produce a perfect answer for any exercise (used to prove every exercise is solvable). */
export function perfect(ex: Exercise): SubmittedAnswer | null {
  switch (ex.type) {
    case "choice":
      return { id: ex.id, value: ex.answer, ms: 4000 };
    case "build":
    case "type":
      return { id: ex.id, value: ex.accepted[0], ms: 8000 };
    case "match":
      return { id: ex.id, mistakes: 0, ms: 9000 };
    case "speak":
      return { id: ex.id, transcript: ex.text, ms: 5000 };
    default:
      return null;
  }
}

/** A deliberately wrong answer for any gradable exercise. */
export function wrong(ex: Exercise): SubmittedAnswer | null {
  switch (ex.type) {
    case "choice":
      return { id: ex.id, value: (ex.answer + 1) % ex.options.length, ms: 4000 };
    case "build":
    case "type":
      return { id: ex.id, value: "zzz qqq", ms: 8000 };
    case "match":
      return { id: ex.id, mistakes: 4, ms: 9000 };
    case "speak":
      return { id: ex.id, transcript: "", skipped: true, ms: 100 };
    default:
      return null;
  }
}
