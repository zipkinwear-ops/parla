import type { Bilingual, LangCode } from "./types";

export type LanguageConfig = {
  code: LangCode;
  name: Bilingual;
  native: string;
  flag: string;
  script: "latin" | "arabic" | "cyrillic" | "han";
  dir: "ltr" | "rtl";
  variants: { id: string; name: Bilingual; tts: string }[];
  defaultVariant: string;
  /** How mature the course is — shown to learners honestly. */
  status: "flagship" | "growing" | "early";
  framework: Bilingual;
  highlights: Bilingual[];
};

export const LANGUAGES: Record<LangCode, LanguageConfig> = {
  en: {
    code: "en",
    name: { tr: "İngilizce", en: "English" },
    native: "English",
    flag: "🇬🇧",
    script: "latin",
    dir: "ltr",
    variants: [
      { id: "us", name: { tr: "Amerikan İngilizcesi", en: "American English" }, tts: "en-US" },
      { id: "uk", name: { tr: "İngiliz İngilizcesi", en: "British English" }, tts: "en-GB" },
    ],
    defaultVariant: "us",
    status: "flagship",
    framework: { tr: "CEFR Pre-A1 → C2 · IELTS/TOEFL hazırlığı", en: "CEFR Pre-A1 → C2 · IELTS/TOEFL prep" },
    highlights: [
      { tr: "Türkçe konuşanlara özel hata analizi", en: "Mistake analysis tailored to Turkish speakers" },
      { tr: "Amerikan ve İngiliz aksanı", en: "American and British accents" },
      { tr: "İş İngilizcesi, seyahat, mülakat", en: "Business, travel and interview English" },
    ],
  },
  es: {
    code: "es",
    name: { tr: "İspanyolca", en: "Spanish" },
    native: "Español",
    flag: "🇪🇸",
    script: "latin",
    dir: "ltr",
    variants: [
      { id: "es", name: { tr: "Avrupa İspanyolcası", en: "European Spanish" }, tts: "es-ES" },
      { id: "latam", name: { tr: "Latin Amerika İspanyolcası", en: "Latin American Spanish" }, tts: "es-MX" },
    ],
    defaultVariant: "es",
    status: "early",
    framework: { tr: "CEFR A1 → C2 (DELE uyumlu hedefler)", en: "CEFR A1 → C2 (DELE-aligned goals)" },
    highlights: [
      { tr: "Fiil çekimleri ve ser/estar", en: "Verb conjugation and ser/estar" },
      { tr: "İspanya ve Latin Amerika varyantları", en: "Spain and Latin America variants" },
    ],
  },
  ar: {
    code: "ar",
    name: { tr: "Arapça", en: "Arabic" },
    native: "العربية",
    flag: "🇸🇦",
    script: "arabic",
    dir: "rtl",
    variants: [{ id: "msa", name: { tr: "Modern Standart Arapça", en: "Modern Standard Arabic" }, tts: "ar-SA" }],
    defaultVariant: "msa",
    status: "early",
    framework: { tr: "CEFR A1 → C2 · Fusha (MSA); lehçe yolları planlandı", en: "CEFR A1 → C2 · MSA; dialect paths planned" },
    highlights: [
      { tr: "Arap alfabesi ve sağdan sola yazım", en: "Arabic script, right-to-left" },
      { tr: "Kök temelli kelime öğrenimi", en: "Root-based vocabulary" },
    ],
  },
  de: {
    code: "de",
    name: { tr: "Almanca", en: "German" },
    native: "Deutsch",
    flag: "🇩🇪",
    script: "latin",
    dir: "ltr",
    variants: [{ id: "de", name: { tr: "Standart Almanca", en: "Standard German" }, tts: "de-DE" }],
    defaultVariant: "de",
    status: "early",
    framework: { tr: "CEFR A1 → C2 (Goethe-Zertifikat uyumlu)", en: "CEFR A1 → C2 (Goethe-aligned)" },
    highlights: [
      { tr: "der/die/das ve dört hâl", en: "der/die/das and the four cases" },
      { tr: "Cümlede fiil yeri ve birleşik kelimeler", en: "Verb position and compound words" },
    ],
  },
  fr: {
    code: "fr",
    name: { tr: "Fransızca", en: "French" },
    native: "Français",
    flag: "🇫🇷",
    script: "latin",
    dir: "ltr",
    variants: [{ id: "fr", name: { tr: "Standart Fransızca", en: "Standard French" }, tts: "fr-FR" }],
    defaultVariant: "fr",
    status: "early",
    framework: { tr: "CEFR A1 → C2 (DELF/DALF uyumlu)", en: "CEFR A1 → C2 (DELF/DALF-aligned)" },
    highlights: [
      { tr: "Genizden gelen ünlüler ve liaison", en: "Nasal vowels and liaison" },
      { tr: "Fiil çekimleri ve günlük konuşma", en: "Verb conjugation and everyday talk" },
    ],
  },
  ru: {
    code: "ru",
    name: { tr: "Rusça", en: "Russian" },
    native: "Русский",
    flag: "🇷🇺",
    script: "cyrillic",
    dir: "ltr",
    variants: [{ id: "ru", name: { tr: "Standart Rusça", en: "Standard Russian" }, tts: "ru-RU" }],
    defaultVariant: "ru",
    status: "early",
    framework: { tr: "CEFR A1 → C2 (TORFL/ТРКИ uyumlu)", en: "CEFR A1 → C2 (TORFL-aligned)" },
    highlights: [
      { tr: "Kiril alfabesi ve vurgu", en: "Cyrillic alphabet and stress" },
      { tr: "Altı hâl ve fiil görünüşü", en: "Six cases and verb aspect" },
    ],
  },
  zh: {
    code: "zh",
    name: { tr: "Çince (Mandarin)", en: "Mandarin Chinese" },
    native: "中文",
    flag: "🇨🇳",
    script: "han",
    dir: "ltr",
    variants: [
      { id: "hans", name: { tr: "Basitleştirilmiş Çince", en: "Simplified Chinese" }, tts: "zh-CN" },
      { id: "hant", name: { tr: "Geleneksel Çince", en: "Traditional Chinese" }, tts: "zh-TW" },
    ],
    defaultVariant: "hans",
    status: "early",
    framework: { tr: "HSK 3.0 (1→9) ↔ CEFR eşlemesi", en: "HSK 3.0 (1→9) ↔ CEFR mapping" },
    highlights: [
      { tr: "Pinyin ve dört ton + hafif ton", en: "Pinyin, four tones + neutral tone" },
      { tr: "Karakter tanıma ve vuruş sırası", en: "Character recognition and stroke order" },
    ],
  },
};

export function ttsLocale(lang: LangCode, variant?: string | null): string {
  const cfg = LANGUAGES[lang];
  return (cfg.variants.find((v) => v.id === variant) ?? cfg.variants[0]).tts;
}
