/**
 * Review sessions. Each due card becomes one exercise. The exercise "variant"
 * depends on how well the item is known: fresh items are tested with
 * recognition, consolidated items with productive recall. Exercises are
 * rebuilt deterministically from (card, variant, seed) so the server can
 * re-grade without trusting the client.
 */
import { getGrammar, getSentence, getUnit, getVocab } from "@/content/registry";
import { seededRandom } from "@/lib/utils";
import {
  drillChoice,
  sentenceBuild,
  sentenceDictation,
  sentenceTranslate,
  vocabListen,
  vocabMeaning,
  vocabRecall,
  vocabReverse,
  type Exercise,
} from "./exercises";

export type CardKind = "vocab" | "sentence" | "drill";
export type ReviewCard = { id: string; kind: string; refId: string; state: string };

export const VARIANTS: Record<CardKind, readonly string[]> = {
  vocab: ["meaning", "listen", "reverse", "recall"],
  sentence: ["build", "translate", "dictation"],
  drill: ["fill"],
};

export function isCardKind(k: string): k is CardKind {
  return k === "vocab" || k === "sentence" || k === "drill";
}

export function chooseVariant(card: ReviewCard, seed: string): string | null {
  if (!isCardKind(card.kind)) return null;
  const rand = seededRandom(`${seed}|v|${card.id}`);
  const fresh = card.state === "new" || card.state === "learning" || card.state === "relearning";
  switch (card.kind) {
    case "vocab": {
      const v = getVocab(card.refId);
      if (!v) return null;
      if (v.pos === "letter") return fresh ? "meaning" : rand() < 0.5 ? "meaning" : "listen";
      const pool = fresh ? ["meaning", "listen"] : ["recall", "reverse", "listen", "recall"];
      return pool[Math.floor(rand() * pool.length)];
    }
    case "sentence": {
      const pool = fresh ? ["build"] : ["translate", "dictation", "build"];
      return pool[Math.floor(rand() * pool.length)];
    }
    case "drill":
      return "fill";
  }
}

export function buildReviewExercise(card: ReviewCard, variant: string, seed: string): Exercise | null {
  if (!isCardKind(card.kind) || !VARIANTS[card.kind].includes(variant)) return null;
  const rand = seededRandom(`${seed}|x|${card.id}|${variant}`);
  let ex: Exercise | null = null;
  if (card.kind === "vocab") {
    const v = getVocab(card.refId);
    if (!v) return null;
    ex =
      variant === "meaning"
        ? vocabMeaning(v, rand)
        : variant === "listen"
          ? vocabListen(v, rand)
          : variant === "reverse"
            ? vocabReverse(v, rand)
            : vocabRecall(v);
  } else if (card.kind === "sentence") {
    const s = getSentence(card.refId);
    if (!s) return null;
    const unit = getUnit(s.unitId);
    ex = variant === "build" ? sentenceBuild(s, rand, unit?.sentences ?? [s]) : variant === "translate" ? sentenceTranslate(s) : sentenceDictation(s);
  } else {
    const [grammarId, drillId] = card.refId.split("#");
    const g = getGrammar(grammarId);
    const d = g?.drills.find((x) => x.id === drillId);
    if (!g || !d) return null;
    ex = drillChoice(d, g.id, g.level, g.lang, rand);
  }
  return { ...ex, id: card.id };
}

/** Map an exercise ref (v:/s:/d:) to the SRS card it trains. */
export function cardForRef(ref: string): { kind: CardKind; refId: string } | null {
  if (ref.startsWith("v:")) return { kind: "vocab", refId: ref.slice(2) };
  if (ref.startsWith("s:")) return { kind: "sentence", refId: ref.slice(2) };
  if (ref.startsWith("d:")) return { kind: "drill", refId: ref.slice(2) };
  return null;
}
