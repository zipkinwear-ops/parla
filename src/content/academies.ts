import type { Bilingual, LangCode } from "./types";
import type { ScenarioCategory } from "./scenarios";

/**
 * Academies are goal-based collections of content that already exists in the
 * course: units, simulations, writing prompts, readings, listening and
 * grammar. They add no new material and claim none: an academy with little
 * content in a language shows exactly what is there.
 */
export type AcademyId = "conversation" | "travel" | "business" | "academic" | "grammar";

export type AcademyItems = { units?: string[]; writing?: string[]; readings?: string[]; listening?: string[] };

export type Academy = {
  id: AcademyId;
  icon: string;
  tone: "turquoise" | "sky" | "lavender" | "coral" | "sun";
  title: Bilingual;
  summary: Bilingual;
  outcomes: Bilingual[];
  /** Simulations are language-neutral, so categories apply to every language. */
  scenarioCategories: ScenarioCategory[];
  items: Partial<Record<LangCode, AcademyItems>>;
  /** Include every grammar topic of the language, each linked to the lesson that teaches it. */
  allGrammar?: boolean;
  note?: Bilingual;
};

export const ACADEMIES: Academy[] = [
  {
    id: "conversation",
    icon: "💬",
    tone: "turquoise",
    title: { tr: "Günlük Konuşma", en: "Everyday Conversation" },
    summary: { tr: "Kendini tanıt, sipariş ver, yol sor, sohbeti sürdür.", en: "Introduce yourself, order, ask the way and keep a conversation going." },
    outcomes: [
      { tr: "Kendin ve çevren hakkında rahatça konuşursun", en: "Talk about yourself and your surroundings with ease" },
      { tr: "Günlük durumlarda doğal kalıpları kullanırsın", en: "Use natural phrases in everyday situations" },
      { tr: "Sorulara anında cevap verme refleksi kazanırsın", en: "Build the reflex to answer questions on the spot" },
    ],
    scenarioCategories: ["daily", "social"],
    items: {
      en: {
        units: ["en.prea1.u01", "en.a1.u04", "en.a1.u05", "en.a1.u06", "en.a1.u09", "en.a1.u10", "en.a2.u12", "en.a2.u15", "en.a2.u16", "en.a2.u17"],
        readings: ["en.r.my-morning", "en.r.new-neighbour"],
        listening: ["en.l.cafe-order", "en.l.weekend-plans"],
        writing: ["en.w.intro", "en.w.weekend"],
      },
      es: { units: ["es.a1.u01", "es.a1.u02", "es.a1.u03", "es.a1.u05", "es.a2.u06"], readings: ["es.r.lucia"], listening: ["es.l.cafeteria"] },
      de: { units: ["de.a1.u01", "de.a1.u02", "de.a1.u03", "de.a1.u04", "de.a2.u05"], readings: ["de.r.jonas", "de.r.umzug"], listening: ["de.l.baeckerei"] },
      fr: { units: ["fr.a1.u01", "fr.a1.u02", "fr.a1.u03", "fr.a1.u04", "fr.a2.u05"], readings: ["fr.r.camille"], listening: ["fr.l.boulangerie"] },
      ru: { units: ["ru.a1.u03", "ru.a1.u04"], readings: ["ru.r.anna"], listening: ["ru.l.cafe"] },
      ar: { units: ["ar.a1.u03", "ar.a1.u04"], readings: ["ar.r.ahmad"], listening: ["ar.l.greeting"] },
      zh: { units: ["zh.a1.u02", "zh.a1.u03"], readings: ["zh.r.liming"], listening: ["zh.l.cafe"] },
    },
  },
  {
    id: "travel",
    icon: "✈️",
    tone: "sky",
    title: { tr: "Seyahat", en: "Travel" },
    summary: { tr: "Havalimanı, otel, ulaşım ve beklenmedik durumlar.", en: "Airports, hotels, transport and the unexpected." },
    outcomes: [
      { tr: "Bilet alır, rezervasyon yapar, yol bulursun", en: "Buy tickets, book rooms and find your way" },
      { tr: "Anonsları ve tabelaları anlarsın", en: "Understand announcements and signs" },
      { tr: "Bir sorun çıktığında derdini anlatırsın", en: "Explain a problem when something goes wrong" },
    ],
    scenarioCategories: ["travel"],
    items: {
      en: {
        units: ["en.a1.u07", "en.a1.u08", "en.a2.u13", "en.a2.u14"],
        readings: ["en.r.weekend-trip"],
        listening: ["en.l.directions", "en.l.train-announcement"],
      },
      es: { units: ["es.a1.u04", "es.a2.u07"], readings: ["es.r.sevilla"] },
      de: { units: ["de.a2.u06"] },
      fr: { units: ["fr.a2.u06"], readings: ["fr.r.bretagne"] },
      ru: { units: ["ru.a1.u05"] },
      zh: { units: ["zh.a1.u03"] },
    },
  },
  {
    id: "business",
    icon: "💼",
    tone: "lavender",
    title: { tr: "İş Dünyası", en: "Business" },
    summary: { tr: "Mülakat, toplantı, e-posta, pazarlık ve profesyonel üslup.", en: "Interviews, meetings, emails, negotiation and professional style." },
    outcomes: [
      { tr: "Mülakatta kendini net ve güvenle anlatırsın", en: "Present yourself clearly and confidently in interviews" },
      { tr: "Toplantıda fikir bildirir, itiraz eder, özetlersin", en: "Give opinions, disagree and summarise in meetings" },
      { tr: "Resmî e-posta ve öneri metni yazarsın", en: "Write formal emails and proposals" },
    ],
    scenarioCategories: ["work"],
    items: {
      en: {
        units: ["en.b1.u19", "en.b2.u25", "en.c1.u27", "en.c1.u31"],
        writing: ["en.w.complaint", "en.w.proposal"],
        readings: ["en.r.email-landlord", "en.r.remote-work", "en.r.cover-letter"],
        listening: ["en.l.job-interview"],
      },
    },
  },
  {
    id: "academic",
    icon: "🎓",
    tone: "coral",
    title: { tr: "Akademik ve Sınav", en: "Academic & Exams" },
    summary: { tr: "Görüş yazısı, grafik yorumu, seminer tartışması ve uzun metinler.", en: "Opinion essays, describing charts, seminar discussion and long texts." },
    outcomes: [
      { tr: "Bir görüşü gerekçeleriyle savunursun", en: "Argue a position with reasons" },
      { tr: "Akademik metinleri ve dersleri takip edersin", en: "Follow academic texts and lectures" },
      { tr: "Sınav tipi yazma ve konuşma görevlerine hazırlanırsın", en: "Prepare for exam-style writing and speaking tasks" },
    ],
    scenarioCategories: ["academic", "exam"],
    items: {
      en: {
        units: ["en.b2.u24", "en.b2.u26", "en.c1.u27", "en.c1.u28", "en.c1.u30", "en.c2.u29", "en.c2.u32", "en.c2.u33"],
        writing: ["en.w.opinion", "en.w.ielts-task1", "en.w.review"],
        readings: ["en.r.sleep-science", "en.r.language-myth", "en.r.city-of-memory"],
        listening: ["en.l.podcast-habits", "en.l.news-report", "en.l.lecture-ai"],
      },
    },
    note: {
      tr: "Sınav tipi görevler, IELTS/TOEFL formatlarına benzeyen özgün alıştırmalardır; resmî sınav materyali ya da puan garantisi değildir.",
      en: "Exam-style tasks are original practice modelled on IELTS/TOEFL formats; they are not official exam material and do not guarantee a score.",
    },
  },
  {
    id: "grammar",
    icon: "🧩",
    tone: "sun",
    title: { tr: "Dilbilgisi", en: "Grammar" },
    summary: { tr: "Her konu Türkçe açıklama, Türklerin sık hataları ve alıştırmalarla.", en: "Every topic with a Turkish explanation, typical Turkish-speaker mistakes and drills." },
    outcomes: [
      { tr: "Kuralı Türkçe ile karşılaştırarak anlarsın", en: "Understand each rule by comparing it with Turkish" },
      { tr: "Türk öğrencilerin tipik hatalarından kaçınırsın", en: "Avoid the typical mistakes of Turkish speakers" },
      { tr: "Hataların sonraki tekrarlarına geri gelir", en: "Your mistakes come back in later reviews" },
    ],
    scenarioCategories: [],
    items: {},
    allGrammar: true,
  },
];

export function academyById(id: string): Academy | undefined {
  return ACADEMIES.find((a) => a.id === id);
}
