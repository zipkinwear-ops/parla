import { describe, expect, it } from "vitest";
import { checkAnswer, normalize, speechMatch, tokenize } from "@/lib/learning/answer-check";

describe("normalize", () => {
  it("lowercases, strips punctuation and expands English contractions", () => {
    expect(normalize("I'm FINE, thanks!", "en")).toBe(normalize("I am fine thanks", "en"));
  });
  it("treats UK and US spellings as equal", () => {
    expect(normalize("my favourite colour", "en")).toBe(normalize("my favorite color", "en"));
  });
  it("ignores Russian ё/е and stress marks", () => {
    expect(normalize("всё", "ru")).toBe(normalize("все", "ru"));
    expect(normalize("молоко́", "ru")).toBe("молоко");
  });
  it("ignores Arabic harakat and alef variants", () => {
    expect(normalize("أَنَا طَالِب", "ar")).toBe(normalize("انا طالب", "ar"));
  });
  it("removes spaces and punctuation in Chinese", () => {
    expect(normalize("我 是 学生。", "zh")).toBe("我是学生");
  });
});

describe("checkAnswer", () => {
  it("accepts exact and alternative answers", () => {
    expect(checkAnswer("She is my friend", ["He is my friend.", "She is my friend."], "en").correct).toBe(true);
  });
  it("flags missing accents as a typo but still correct", () => {
    const r = checkAnswer("adios", ["adiós"], "es");
    expect(r).toMatchObject({ correct: true, typo: true });
  });
  it("accepts a one-letter slip in a long word as a typo", () => {
    expect(checkAnswer("restaurnt", ["restaurant"], "en")).toMatchObject({ correct: true, typo: true });
  });
  it("rejects a one-letter change in a short word (meaning matters)", () => {
    expect(checkAnswer("bed", ["bad"], "en").correct).toBe(false);
  });
  it("rejects wrong grammar", () => {
    expect(checkAnswer("She work in a bank", ["She works in a bank."], "en").correct).toBe(false);
  });
  it("accepts German ss for ß as a typo-level difference", () => {
    expect(checkAnswer("Strasse", ["Straße"], "de")).toMatchObject({ correct: true, typo: true });
  });
  it("accepts pinyin without tone marks as a typo, and hanzi exactly", () => {
    expect(checkAnswer("ni hao", ["你好", "nǐ hǎo"], "zh")).toMatchObject({ correct: true, typo: true });
    expect(checkAnswer("你好", ["你好", "nǐ hǎo"], "zh")).toMatchObject({ correct: true, typo: false });
  });
  it("rejects empty input", () => {
    expect(checkAnswer("   ", ["hello"], "en").correct).toBe(false);
  });
});

describe("tokenize", () => {
  it("drops Spanish inverted punctuation and final marks", () => {
    expect(tokenize("¿Dónde está la farmacia?", "es")).toEqual(["Dónde", "está", "la", "farmacia"]);
  });
  it("uses explicit tokens when provided", () => {
    expect(tokenize("我是学生。", "zh", ["我", "是", "学生"])).toEqual(["我", "是", "学生"]);
  });
});

describe("speechMatch", () => {
  it("scores a perfect transcript as 1", () => {
    expect(speechMatch("I think three of them are thirsty.", "i think three of them are thirsty", "en").score).toBe(1);
  });
  it("marks missing words and returns a partial score", () => {
    const r = speechMatch("I think three of them are thirsty.", "I tink tree of them are thirsty", "en");
    expect(r.score).toBeGreaterThan(0.5);
    expect(r.score).toBeLessThan(1);
    expect(r.words.find((w) => w.word === "think")?.ok).toBe(false);
  });
});

describe("inflection is grammar, not a typo", () => {
  it("rejects wrong endings in Spanish, German and Russian", () => {
    expect(checkAnswer("Ella hablo español", ["Ella habla español."], "es").correct).toBe(false);
    expect(checkAnswer("Wir lerne Deutsch", ["Wir lernen Deutsch."], "de").correct).toBe(false);
    expect(checkAnswer("Я живу в Москва", ["Я живу в Москве."], "ru").correct).toBe(false);
  });
});
