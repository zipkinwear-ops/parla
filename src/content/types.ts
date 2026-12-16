import { z } from "zod";

export const LANGS = ["en", "es", "ar", "de", "fr", "ru", "zh"] as const;
export type LangCode = (typeof LANGS)[number];
export const isLang = (v: unknown): v is LangCode => typeof v === "string" && (LANGS as readonly string[]).includes(v);

export const LEVELS = ["prea1", "a1", "a2", "b1", "b2", "c1", "c2"] as const;
export type Level = (typeof LEVELS)[number];
export const levelIndex = (l: Level) => LEVELS.indexOf(l);
export const isLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as readonly string[]).includes(v);
export const LEVEL_LABEL: Record<Level, string> = { prea1: "Pre-A1", a1: "A1", a2: "A2", b1: "B1", b2: "B2", c1: "C1", c2: "C2" };

export type Bilingual = { tr: string; en: string };
const bi = z.object({ tr: z.string().min(1), en: z.string().min(1) });

export const POS = ["noun", "verb", "adj", "adv", "phrase", "pron", "prep", "conj", "num", "det", "interj", "letter"] as const;

export const vocabSchema = z.object({
  id: z.string().regex(/^[a-z]{2}\.v\.[a-z0-9-]+$/),
  term: z.string().min(1),
  romanization: z.string().optional(),
  ipa: z.string().optional(),
  pos: z.enum(POS),
  gender: z.enum(["m", "f", "n"]).optional(),
  tr: z.string().min(1),
  def: z.string().optional(),
  example: z.string().min(1),
  exampleTr: z.string().min(1),
  collocations: z.array(z.string()).optional(),
  related: z.array(z.string()).optional(),
  alt: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
});
export type VocabItem = z.infer<typeof vocabSchema> & { level: Level; unitId: string; lang: LangCode };

export const sentenceSchema = z.object({
  id: z.string().regex(/^[a-z]{2}\.s\.[a-z0-9.-]+$/),
  text: z.string().min(1),
  tr: z.string().min(1),
  alt: z.array(z.string()).optional(),
  tokens: z.array(z.string()).optional(),
  romanization: z.string().optional(),
  tag: z.string().optional(),
});
export type SentencePair = z.infer<typeof sentenceSchema> & { level: Level; unitId: string; lang: LangCode };

export const drillSchema = z
  .object({
    id: z.string(),
    prompt: z.string().includes("___"),
    options: z.array(z.string().min(1)).min(2).max(5),
    answer: z.string().min(1),
    tr: z.string().optional(),
    why: z.string().min(1), // Turkish explanation of the rule behind the answer
    tag: z.string(),
  })
  .refine((d) => d.options.includes(d.answer), { message: "drill answer must be one of the options" })
  .refine((d) => new Set(d.options).size === d.options.length, { message: "drill options must be unique" });
export type GrammarDrill = z.infer<typeof drillSchema>;

export const grammarSchema = z.object({
  id: z.string().regex(/^[a-z]{2}\.g\.[a-z0-9-]+$/),
  level: z.enum(LEVELS),
  title: bi,
  summary: bi,
  explanation: bi,
  table: z.array(z.tuple([z.string(), z.string()])).optional(),
  examples: z.array(z.object({ text: z.string(), tr: z.string() })).min(2),
  turkishMistakes: z.array(z.object({ wrong: z.string(), right: z.string(), why: z.string() })),
  drills: z.array(drillSchema).min(3),
  tag: z.string(),
});
export type GrammarTopic = z.infer<typeof grammarSchema> & { lang: LangCode };

export const LESSON_KINDS = ["words", "grammar", "sentences", "listening", "speaking", "checkpoint", "script"] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];

export const unitSchema = z.object({
  id: z.string().regex(/^[a-z]{2}\.[a-z0-9]+\.u\d{2}$/),
  level: z.enum(LEVELS),
  title: bi,
  goal: bi,
  icon: z.string(),
  canDo: z.array(bi).min(1),
  script: z.boolean().optional(),
  grammar: z.array(z.string()).default([]),
  vocab: z.array(vocabSchema).min(4),
  sentences: z.array(sentenceSchema).default([]),
});
export type UnitInput = z.input<typeof unitSchema>;

export type Lesson = {
  id: string;
  unitId: string;
  lang: LangCode;
  level: Level;
  index: number;
  kind: LessonKind;
  title: Bilingual;
  objective: Bilingual;
  vocabIds: string[];
  sentenceIds: string[];
  grammarId?: string;
};

export type Unit = Omit<z.infer<typeof unitSchema>, "vocab" | "sentences"> & {
  lang: LangCode;
  index: number;
  vocab: VocabItem[];
  sentences: SentencePair[];
  lessons: Lesson[];
};

export const readingSchema = z.object({
  id: z.string(),
  level: z.enum(LEVELS),
  genre: z.enum(["story", "dialogue", "article", "news", "fiction", "nonfiction", "professional", "email"]),
  title: z.string(),
  titleTr: z.string(),
  paragraphs: z.array(z.string()).min(1),
  glossary: z.array(z.object({ term: z.string(), tr: z.string(), def: z.string().optional() })),
  questions: z
    .array(
      z
        .object({ q: z.string(), options: z.array(z.string()).min(2), answer: z.number().int().min(0) })
        .refine((x) => x.answer < x.options.length, { message: "answer index out of range" }),
    )
    .min(1),
});
export type ReadingText = z.infer<typeof readingSchema> & { lang: LangCode };

export const listeningSchema = z.object({
  id: z.string(),
  level: z.enum(LEVELS),
  kind: z.enum(["dialogue", "story", "interview", "podcast", "news", "announcement", "dictation"]),
  title: z.string(),
  titleTr: z.string(),
  accent: z.string(),
  lines: z.array(z.object({ speaker: z.string(), text: z.string(), voice: z.enum(["a", "b"]).default("a") })).min(1),
  questions: z
    .array(
      z
        .object({ q: z.string(), options: z.array(z.string()).min(2), answer: z.number().int().min(0) })
        .refine((x) => x.answer < x.options.length, { message: "answer index out of range" }),
    )
    .min(1),
});
export type ListeningItem = z.infer<typeof listeningSchema> & { lang: LangCode };

export const writingPromptSchema = z.object({
  id: z.string(),
  level: z.enum(LEVELS),
  kind: z.enum(["sentences", "paragraph", "email", "essay", "story", "formal_letter", "report", "review"]),
  title: bi,
  prompt: bi,
  minWords: z.number().int().positive(),
  maxWords: z.number().int().positive(),
  checklist: z.array(z.string()).min(1),
});
export type WritingPrompt = z.infer<typeof writingPromptSchema>;

export const placementItemSchema = z
  .object({
    id: z.string(),
    level: z.enum(LEVELS),
    skill: z.enum(["vocabulary", "grammar", "reading", "listening"]),
    stem: z.string(),
    passage: z.string().optional(),
    audio: z.string().optional(),
    options: z.array(z.string()).min(3),
    answer: z.number().int().min(0),
  })
  .refine((x) => x.answer < x.options.length, { message: "answer index out of range" });
export type PlacementItem = z.infer<typeof placementItemSchema>;
