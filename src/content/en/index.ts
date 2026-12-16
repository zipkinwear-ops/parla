import type { CourseInput } from "../registry";
import { levelIndex } from "../types";
import { basicUnits } from "./units-basic";
import { advancedUnits } from "./units-advanced";
import { masteryUnits } from "./units-mastery";
import { grammarA } from "./grammar-a";
import { grammarB } from "./grammar-b";
import { grammarC } from "./grammar-c";
import { readings } from "./readings";
import { listening } from "./listening";
import { placement } from "./placement";
import { pronunciation } from "./pronunciation";
import { writingPrompts } from "./writing";

export const enCourse: CourseInput = {
  lang: "en",
  // Stable sort keeps authoring order within a level (mastery C1 units precede the C2 ones).
  units: [...basicUnits, ...advancedUnits, ...masteryUnits].sort((a, b) => levelIndex(a.level) - levelIndex(b.level)),
  grammar: [...grammarA, ...grammarB, ...grammarC] as CourseInput["grammar"],
  readings: readings as CourseInput["readings"],
  listening: listening as CourseInput["listening"],
  placement: placement as CourseInput["placement"],
  pronunciation,
  writing: writingPrompts as CourseInput["writing"],
};
